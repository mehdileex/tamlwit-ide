'use strict';

const vscode = require('vscode');
const { realpath } = require('node:fs/promises');
const { basename } = require('node:path');
const { randomUUID } = require('node:crypto');
const { Projects, ordered, browserUrl } = require('./projects');

function activate(context) {
  const store = new Projects(context.globalStorageUri.fsPath);
  const events = new vscode.EventEmitter();
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 90);
  status.command = 'tamlwit.switch';
  status.text = '$(project) Projects';
  status.tooltip = 'Switch Tamlwit project';
  status.show();

  async function workspacePath() {
    const root = vscode.workspace.workspaceFolders?.[0]?.uri;
    if (vscode.workspace.workspaceFolders?.length !== 1 || root?.scheme !== 'file') return;
    return realpath(root.fsPath).catch(() => undefined);
  }

  async function activeProject(projects) {
    const root = await workspacePath();
    const matching = projects.filter(project => project.root === root);
    return matching.find(project => project.selected) ?? matching[0];
  }

  async function refresh() {
    const active = await activeProject(await store.read());
    status.text = active ? '$(project) ' + active.name.replaceAll('$', '＄') : '$(project) Projects';
    events.fire();
  }

  async function report(action) {
    try {
      await action();
    } catch (error) {
      await vscode.window.showErrorMessage('Tamlwit IDE: ' + error.message);
    }
  }

  const run = vscode.commands.executeCommand;
  const register = (name, action) => context.subscriptions.push(
    vscode.commands.registerCommand('tamlwit.' + name, (...args) => report(() => action(...args)))
  );
  const pick = async (projects, placeHolder) => (await vscode.window.showQuickPick(
    ordered(projects).map(project => ({ label: project.name, description: project.group, detail: project.root, project })),
    { placeHolder, matchOnDescription: true, matchOnDetail: true }
  ))?.project;

  async function open(project) {
    if (!project) return;
    const matching = (await store.read()).filter(entry => entry.root === project.root);
    if (!matching.some(entry => entry.id === project.id)) return;
    if (matching.length > 1) {
      await store.change(projects => {
        for (const entry of projects.filter(entry => entry.root === project.root)) {
          entry.selected = entry.id === project.id;
        }
      });
    }
    if (project.root === await workspacePath()) return refresh();
    const newWindow = vscode.workspace.getConfiguration('tamlwit').get('openInNewWindow');
    await run('vscode.openFolder', vscode.Uri.file(project.root), {
      forceNewWindow: newWindow, forceReuseWindow: !newWindow
    });
  }

  async function edit(item, prepare) {
    const project = item?.project ?? await pick(await store.read(), 'Choose a project');
    if (!project) return;
    const update = await prepare(project);
    if (!update) return;
    await store.change(projects => {
      const index = projects.findIndex(entry => entry.id === project.id);
      if (index >= 0) update(projects[index], projects, index);
    });
    await refresh();
  }

  context.subscriptions.push(events, status, vscode.window.registerTreeDataProvider('tamlwit.projects', {
    onDidChangeTreeData: events.event,
    async getChildren() {
      const projects = await store.read();
      const active = await activeProject(projects);
      return ordered(projects).map(project => {
        const item = new vscode.TreeItem(project.name);
        item.id = project.id;
        item.project = project;
        item.contextValue = 'tamlwitProject';
        item.description = [project.id === active?.id ? 'Active' : '', project.group].filter(Boolean).join(' · ');
        item.iconPath = new vscode.ThemeIcon(project.pinned ? 'pinned' : 'repo');
        item.tooltip = project.root;
        item.command = { command: 'tamlwit.open', title: 'Open Project', arguments: [item] };
        return item;
      });
    },
    getTreeItem: item => item
  }), vscode.window.onDidChangeWindowState(state => {
    if (state.focused) void report(refresh);
  }));

  register('add', async () => {
    const [folder] = await vscode.window.showOpenDialog({
      canSelectFolders: true, canSelectFiles: false, openLabel: 'Add Project'
    }) ?? [];
    if (!folder || folder.scheme !== 'file') return;
    const root = await realpath(folder.fsPath);
    await store.change(projects => {
      if (!projects.some(project => project.root === root)) {
        projects.push({ id: randomUUID(), root, name: basename(root) || root, group: '', pinned: false, urls: [], tasks: [] });
      }
    });
    await refresh();
  });
  register('open', item => open(item?.project));
  register('switch', async () => open(await pick(await store.read(), 'Switch project')));
  for (const [name, direction] of [['next', 1], ['previous', -1]]) {
    register(name, async () => {
      const projects = ordered(await store.read());
      if (!projects.length) return;
      const active = await activeProject(projects);
      const index = projects.findIndex(project => project.id === active?.id);
      const next = index < 0 ? (direction > 0 ? 0 : projects.length - 1) : (index + direction + projects.length) % projects.length;
      await open(projects[next]);
    });
  }

  register('rename', item => edit(item, async project => {
    const name = (await vscode.window.showInputBox({ prompt: 'Project name', value: project.name }))?.trim();
    if (name) return entry => { entry.name = name; };
  }));
  register('group', item => edit(item, async project => {
    const group = await vscode.window.showInputBox({ prompt: 'Project group (empty clears it)', value: project.group });
    if (group !== undefined) return entry => { entry.group = group.trim(); };
  }));
  register('pin', item => edit(item, () => entry => { entry.pinned = !entry.pinned; }));
  register('remove', item => edit(item, async project => {
    const choice = await vscode.window.showWarningMessage('Remove ' + project.name + ' from Projects?', { modal: true }, 'Remove');
    if (choice === 'Remove') return (_, projects, index) => { projects.splice(index, 1); };
  }));
  register('duplicate', item => edit(item, () => (entry, projects) => {
    projects.push({ ...entry, id: randomUUID(), name: entry.name + ' (copy)', pinned: false, selected: false });
  }));
  for (const [name, direction] of [['up', -1], ['down', 1]]) {
    register(name, item => edit(item, () => (entry, projects, index) => {
      let target = index + direction;
      while (projects[target] && projects[target].pinned !== entry.pinned) target += direction;
      if (projects[target]) [projects[index], projects[target]] = [projects[target], entry];
    }));
  }

  async function current() {
    const project = await activeProject(await store.read());
    if (!project) await vscode.window.showInformationMessage('Open a registered Tamlwit project first.');
    return project;
  }

  async function save(project, key, value) {
    await store.change(projects => {
      const entry = projects.find(candidate => candidate.id === project.id);
      if (entry && !entry[key].includes(value)) entry[key].push(value);
    });
  }

  register('code', () => run('workbench.view.explorer'));
  register('git', () => run('workbench.view.scm'));
  register('terminal', () => run('workbench.action.terminal.focus'));
  register('ai', async () => {
    if (vscode.extensions.getExtension('hungtienhuang.t3-vscode')) {
      await run('t3-vscode.showThreads');
    } else {
      await vscode.window.showInformationMessage('Install the T3 VSCode client and pair it with an approved T3 server. See the Tamlwit setup guide.');
    }
  });
  register('addUrl', async () => {
    const project = await current();
    if (!project) return;
    const input = await vscode.window.showInputBox({
      prompt: 'Project HTTP or HTTPS URL',
      validateInput: value => browserUrl(value) ? undefined : 'Enter an HTTP or HTTPS URL without credentials.'
    });
    if (input) await save(project, 'urls', browserUrl(input));
  });
  register('browser', async () => {
    const project = await current();
    if (!project) return;
    const url = browserUrl(await vscode.window.showQuickPick(project.urls, { placeHolder: 'Open a saved project URL' }));
    if (url) await run('simpleBrowser.show', url);
  });

  const workspaceTasks = async () => (await vscode.tasks.fetchTasks()).filter(task =>
    task.scope === vscode.TaskScope.Workspace || (typeof task.scope === 'object' && task.scope.uri.scheme === 'file')
  );
  const taskLabel = task => task.source + ': ' + task.name;
  register('addTask', async () => {
    const project = await current();
    if (!project || !vscode.workspace.isTrusted) return;
    const label = await vscode.window.showQuickPick((await workspaceTasks()).map(taskLabel), { placeHolder: 'Save a workspace task' });
    if (label) await save(project, 'tasks', label);
  });
  register('task', async () => {
    const project = await current();
    if (!project || !vscode.workspace.isTrusted) return;
    const available = (await workspaceTasks()).filter(task => project.tasks.includes(taskLabel(task)));
    const picked = await vscode.window.showQuickPick(available.map(task => ({ label: taskLabel(task), task })), { placeHolder: 'Run a saved workspace task' });
    if (picked) await vscode.tasks.executeTask(picked.task);
  });
  void report(refresh);
}

module.exports = { activate };
