'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const vscode = require('vscode');

exports.run = async () => {
  const output = process.env.TAMLWIT_SMOKE_RESULT;
  const baseline = process.env.TAMLWIT_SMOKE_BASELINE === '1';
  const root = await fs.realpath(vscode.workspace.workspaceFolders[0].uri.fsPath);
  if (!baseline) {
    const registry = path.join(process.env.TAMLWIT_HOME, 'user-data/User/globalStorage/tamlwit.tamlwit');
    await fs.mkdir(registry, { recursive: true });
    await fs.writeFile(path.join(registry, 'projects.json'), JSON.stringify([
      { id: 'smoke', name: 'Smoke Project', root, group: '', pinned: false, urls: ['http://127.0.0.1:9/'], tasks: [] }
    ]));
  }
  const extension = vscode.extensions.getExtension('tamlwit.tamlwit');
  if (baseline) {
    assert.equal(extension, undefined);
  } else {
    assert.ok(extension, 'Tamlwit is discoverable in the isolated extensions directory');
    await extension.activate();
    const commands = await vscode.commands.getCommands();
    assert.ok(commands.includes('tamlwit.switch'));
    const state = await vscode.commands.executeCommand('tamlwit.workbench.projects');
    assert.deepEqual(state.projects.map(project => project.id), ['smoke']);
    assert.equal(state.active, 'smoke');
    for (const command of ['code', 'ai', 'dock', 'git', 'browser']) {
      assert.ok(commands.includes('tamlwit.' + command), command + ' is registered');
    }
    assert.equal(vscode.workspace.getConfiguration('terminal.integrated').get('scrollback'), 3000);
    assert.equal(vscode.workspace.getConfiguration('workbench').get('reduceMotion'), 'on');
  }

  const uri = vscode.Uri.joinPath(vscode.workspace.workspaceFolders[0].uri, 'example.ts');
  const start = performance.now();
  const editor = await vscode.window.showTextDocument(uri);
  const elapsed = performance.now() - start;
  const hostReadyMs = Date.now() - Number(process.env.TAMLWIT_SMOKE_START);
  assert.equal(editor.document.languageId, 'typescript');
  assert.match(editor.document.getText(), /export const value/);
  if (!baseline) {
    await vscode.commands.executeCommand('tamlwit.ai');
    const tab = vscode.window.tabGroups.activeTabGroup.activeTab;
    assert.ok(tab?.input instanceof vscode.TabInputWebview, 'Agents opens an editor page');
    assert.equal(tab.label, 'Agents');
    await vscode.commands.executeCommand('tamlwit.browser');
    const browser = vscode.window.tabGroups.activeTabGroup.activeTab;
    assert.ok(browser?.input instanceof vscode.TabInputWebview, 'Browser opens an editor page');
    assert.match(browser.input.viewType, /simpleBrowser[.]view$/);
    await vscode.commands.executeCommand('tamlwit.code');
    assert.equal(vscode.window.activeTextEditor?.document.uri.toString(), uri.toString());
  }

  await fs.writeFile(output, JSON.stringify({
    vscode: vscode.version,
    variant: baseline ? 'vscode' : 'tamlwit',
    renderer: process.env.TAMLWIT_RENDERER || 'default',
    host_ready_ms: hostReadyMs,
    editor_open_ms: Number(elapsed.toFixed(2))
  }) + '\n');
  const hold = Number(process.env.TAMLWIT_SMOKE_HOLD_SECONDS ?? 0);
  if (hold > 0) await new Promise(resolve => setTimeout(resolve, hold * 1000));
};
