'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { createRequire } = require('node:module');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { setImmediate: nextTurn } = require('node:timers/promises');
const vm = require('node:vm');

async function activateFixture(t, lastPage) {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(tmpdir(), 'tamlwit-switch-')));
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  const projects = ['one', 'two'].map(id => ({
    id, name: id, root: path.join(temp, id), urls: ['https://example.test/']
  }));
  await Promise.all(projects.map(project => fs.mkdir(project.root)));
  await fs.writeFile(path.join(temp, 'projects.json'), JSON.stringify(projects));

  const calls = [];
  const errors = [];
  const commands = new Map();
  const available = [
    'tamlwit.workbench.refresh', 'tamlwit.workbench.focusProject',
    'tamlwit.workbench.revealEditor', 'workbench.action.browser.open',
    'tamlwit.workbench.openAgents'
  ];
  const asUri = fsPath => ({ scheme: 'file', fsPath });
  const vscode = {
    EventEmitter: class { fire() {} },
    StatusBarAlignment: { Left: 1 },
    Uri: { file: asUri },
    commands: {
      getCommands: async () => available,
      registerCommand: (name, fn) => commands.set(name, fn),
      executeCommand: async (name, ...args) => {
        calls.push([name, ...args]);
        return commands.get(name)?.(...args);
      }
    },
    workspace: {
      workspaceFolders: [{ uri: asUri(projects[0].root) }],
      isTrusted: true,
      getConfiguration: () => ({ get: () => true })
    },
    window: {
      createStatusBarItem: () => ({ show() {} }),
      registerTreeDataProvider() {},
      onDidChangeWindowState() {},
      showQuickPick: async items => items.find(item => item.project.id === 'two'),
      showErrorMessage: error => errors.push(error)
    }
  };
  const file = require.resolve('../extension/main.js');
  const localRequire = createRequire(file);
  const module = { exports: {} };
  let markStateRead;
  const stateRead = new Promise(resolve => { markStateRead = resolve; });
  vm.runInNewContext(await fs.readFile(file, 'utf8'), {
    module, require: name => name === 'vscode' ? vscode : localRequire(name)
  }, { filename: file });
  module.exports.activate({
    subscriptions: [], globalStorageUri: asUri(temp),
    workspaceState: { get: () => { markStateRead(); return lastPage; }, update: async () => {} }
  });
  return { calls, commands, errors, projects, stateRead };
}

test('every project navigation command reuses the current window even with legacy warm-window settings', async t => {
  const { calls, commands, errors, projects } = await activateFixture(t);
  const other = projects[1];
  for (const [name, args] of [
    ['tamlwit.open', [{ project: other }]],
    ['tamlwit.workbench.open', [other.id]],
    ['tamlwit.switch', []],
    ['tamlwit.next', []],
    ['tamlwit.previous', []]
  ]) {
    const start = calls.length;
    await commands.get(name)(...args);
    const navigation = calls.slice(start).filter(([command]) =>
      command === 'vscode.openFolder' || command === 'tamlwit.workbench.focusProject');
    assert.deepEqual(JSON.parse(JSON.stringify(navigation)),
      [['vscode.openFolder', { scheme: 'file', fsPath: other.root },
        { forceNewWindow: false, forceReuseWindow: true }]], name);
  }
  const start = calls.length;
  await commands.get('tamlwit.workbench.open')(projects[0].id);
  assert.ok(!calls.slice(start).some(([command]) => command === 'vscode.openFolder'));
  assert.deepEqual(errors, []);
});

for (const page of ['browser', 'ai']) {
  test('workspace load does not relaunch the saved ' + page + ' page', async t => {
    const { calls, errors, stateRead } = await activateFixture(t, page);
    await stateRead;
    await nextTurn();
    assert.deepEqual(calls, [['tamlwit.workbench.refresh']]);
    assert.deepEqual(errors, []);
  });
}
