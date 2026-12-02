'use strict';

const vscode = require('vscode');
const docker = require('./docker');
const { realpath } = require('node:fs/promises');
const { basename } = require('node:path');
const { randomUUID } = require('node:crypto');
const { Projects, ordered, browserUrl } = require('./projects');

function activate(context) {
  const store = new Projects(context.globalStorageUri.fsPath);
  const events = new vscode.EventEmitter();
  const workbenchRefresh = 'tamlwit.workbench.refresh';
  let toolPage = 'code';
  const lastPageKey = 'lastProjectPage';
  const initialCommands = vscode.commands.getCommands();
  const hasProjectStrip = initialCommands.then(commands => commands.includes(workbenchRefresh));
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
    if (await hasProjectStrip) await vscode.commands.executeCommand(workbenchRefresh);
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
    const folder = vscode.Uri.file(project.root);
    if (newWindow && (await initialCommands).includes('tamlwit.workbench.focusProject')
        && await run('tamlwit.workbench.focusProject', folder)) return;
    await run('vscode.openFolder', folder, {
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

  function projectItem(project, active) {
    const isActive = project.id === active?.id;
    const item = new vscode.TreeItem(project.name, isActive
      ? vscode.TreeItemCollapsibleState.Expanded
      : vscode.TreeItemCollapsibleState.None);
    item.id = 'project:' + project.id;
    item.project = project;
    item.active = isActive;
    item.contextValue = 'tamlwitProject';
    item.description = isActive ? 'Active' : undefined;
    item.iconPath = new vscode.ThemeIcon(project.pinned ? 'pinned' : 'repo');
    item.tooltip = project.root;
    item.command = { command: 'tamlwit.open', title: 'Open Project', arguments: [item] };
    return item;
  }

  const projectTools = [
    ['code', 'Code', 'files'],
    ['ai', 'Agents', 'comment-discussion'],
    ['dock', 'Dock', 'terminal'],
    ['git', 'Git', 'source-control'],
    ['browser', 'Browser', 'globe']
  ];

  context.subscriptions.push(events, status, vscode.window.registerTreeDataProvider('tamlwit.projects', {
    onDidChangeTreeData: events.event,
    async getChildren(parent) {
      if (parent?.active) {
        return projectTools.map(([command, label, icon]) => {
          const item = new vscode.TreeItem(label);
          item.id = parent.id + ':' + command;
          item.iconPath = new vscode.ThemeIcon(icon);
          item.command = { command: 'tamlwit.' + command, title: label };
          return item;
        });
      }
      const projects = ordered(await store.read());
      const active = await activeProject(projects);
      if (parent?.group !== undefined) {
        return projects.filter(project => project.group === parent.group).map(project => projectItem(project, active));
      }
      if (parent) return [];

      const groups = new Set();
      const items = [];
      for (const project of projects) {
        if (!project.group) {
          items.push(projectItem(project, active));
        } else if (!groups.has(project.group)) {
          groups.add(project.group);
          const item = new vscode.TreeItem(project.group, vscode.TreeItemCollapsibleState.Expanded);
          item.id = 'group:' + project.group;
          item.group = project.group;
          item.iconPath = new vscode.ThemeIcon('folder');
          items.push(item);
        }
      }
      return items;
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
  context.subscriptions.push(vscode.commands.registerCommand('tamlwit.workbench.projects', async () => {
    const projects = await store.read();
    const active = await activeProject(projects);
    return {
      active: active?.id,
      page: toolPage,
      projects: ordered(projects).map(({ id, name, group }) => ({ id, name, group }))
    };
  }), vscode.commands.registerCommand('tamlwit.workbench.open', async id => {
    await report(async () => open((await store.read()).find(project => project.id === id)));
  }));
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
      while (projects[target] && (
        projects[target].pinned !== entry.pinned || projects[target].group !== entry.group
      )) target += direction;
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
      if (entry && value && !entry[key].includes(value)) entry[key].push(value);
    });
  }

  let codeEditor;
  let agentsSetup;
  context.subscriptions.push({ dispose: () => agentsSetup?.dispose() });

  async function selectPage(page) {
    toolPage = page;
    if (!await hasProjectStrip) return false;
    await run('tamlwit.workbench.layout', page);
    if (!['dock', 'terminal'].includes(page) && (await initialCommands).includes('tamlwit.workbench.focusToolTabs')) {
      await run('tamlwit.workbench.focusToolTabs', page === 'git' ? 'code' : page);
    }
    const project = await activeProject(await store.read());
    if (project) await context.workspaceState.update(lastPageKey + ':' + project.id, page);
    await run(workbenchRefresh);
    return true;
  }

  async function enterToolPage(page) {
    const editor = vscode.window.activeTextEditor;
    if (editor) codeEditor = editor;
    if (await selectPage(page)) return;
    await run('workbench.action.closeSidebar');
    await run('workbench.action.closeAuxiliaryBar');
    await run('workbench.action.closePanel');
  }

  async function restoreCodeEditor(restoreFromHistory) {
    if (codeEditor) {
      const { document, selection, viewColumn } = codeEditor;
      codeEditor = undefined;
      if (!document.isClosed) {
        await vscode.window.showTextDocument(document, { viewColumn, selection, preserveFocus: true });
        return;
      }
    }
    if (restoreFromHistory && (await initialCommands).includes('tamlwit.workbench.revealEditor')) {
      await run('tamlwit.workbench.revealEditor', 'code');
    }
  }
  register('code', async () => {
    const returning = toolPage !== 'code';
    await selectPage('code');
    await run('workbench.view.explorer');
    await restoreCodeEditor(returning);
  });
  register('git', async () => {
    const returning = toolPage !== 'code' && toolPage !== 'git';
    await selectPage('git');
    await restoreCodeEditor(returning);
    await run('workbench.view.scm');
  });
  register('terminal', async () => {
    const editor = vscode.window.activeTextEditor;
    if (editor) codeEditor = editor;
    await selectPage('terminal');
    await run('workbench.action.terminal.focus');
  });
  register('docker', async () => {
    const root = await workspacePath();
    if (!root || !vscode.workspace.isTrusted) {
      void vscode.window.showWarningMessage('Open a trusted local folder to use Docker.');
      return;
    }
    const client = await docker.executable();
    const running = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Window, title: 'Finding project containers' },
      () => docker.containers(client, root)
    );
    if (!running.length) {
      void vscode.window.showInformationMessage('No running Compose containers match this workspace.');
      return;
    }
    const selected = await vscode.window.showQuickPick(running.map(container => ({
      label: container.name,
      description: container.service,
      detail: container.status,
      container
    })), { placeHolder: 'Open a shell in a project container' });
    if (!selected || await workspacePath() !== root) return;
    const shell = await docker.shell(client, selected.container.id, root);
    await selectPage('terminal');
    vscode.window.createTerminal({
      name: 'Docker: ' + selected.container.name,
      shellPath: client,
      shellArgs: ['exec', '-it', selected.container.id, shell],
      cwd: root
    }).show();
  });
  register('ai', async () => {
    if (!vscode.workspace.isTrusted) {
      await vscode.window.showWarningMessage('Trust this workspace before starting Agents.');
      return;
    }
    await enterToolPage('ai');
    if ((await initialCommands).includes('tamlwit.workbench.openAgents')) {
      const opened = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Window, title: 'Opening Agents' },
        () => run('tamlwit.workbench.openAgents')
      );
      if (opened) return;
    }
    if (vscode.extensions.getExtension('hungtienhuang.t3-vscode')) {
      if ((await initialCommands).includes('tamlwit.workbench.revealEditor')
          && await run('tamlwit.workbench.revealEditor', 'ai')) return;
      // Open the client's session picker. The preview defaults to opening sessions in editors.
      await run('t3-vscode.showThreads');
      return;
    }
    if (agentsSetup) {
      agentsSetup.reveal();
      return;
    }
    agentsSetup = vscode.window.createWebviewPanel('tamlwit.agentsSetup', 'Agents', vscode.ViewColumn.Active, {
      enableScripts: false, localResourceRoots: []
    });
    agentsSetup.onDidDispose(() => { agentsSetup = undefined; });
    agentsSetup.webview.html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Agents</title>
<style>
body { background: var(--vscode-editor-background); color: var(--vscode-editor-foreground); font: var(--vscode-font-size) var(--vscode-font-family); }
main { max-width: 38rem; margin: 4rem auto; padding: 0 1.5rem; }
h1 { font-size: 1.5rem; } p { line-height: 1.55; }
</style></head><body><main>
<h1>Agents</h1>
<p>Install the T3 VSCode client in this Tamlwit profile, then run <strong>T3 VSCode: Pair with T3 Server</strong> from the Command Palette.</p>
</main></body></html>`;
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
    const browserCommand = 'workbench.action.browser.open';
    if ((await initialCommands).includes(browserCommand)) {
      await enterToolPage('browser');
      const canRestore = (await initialCommands).includes('tamlwit.workbench.revealEditor');
      const reused = canRestore && await run('tamlwit.workbench.revealEditor', 'browser');
      if (!reused) {
        await run(browserCommand, project.urls[0] ?? 'https://www.google.com/');
        await run('workbench.action.keepEditor');
      }
      return;
    }
    if (await hasProjectStrip) {
      await vscode.window.showInformationMessage('This preview needs a newer Code OSS host for the integrated browser.');
      return;
    }
    const items = [
      ...project.urls.map(url => ({ label: url, url })),
      { label: '$(add) Save a URL', command: 'tamlwit.addUrl' }
    ];
    const selected = project.urls.length === 1
      ? items[0]
      : await vscode.window.showQuickPick(items, { title: project.name + ' · Browser' });
    const url = browserUrl(selected?.url);
    if (url) {
      await enterToolPage('browser');
      await run('simpleBrowser.api.open', vscode.Uri.parse(url), { viewColumn: vscode.ViewColumn.Active });
    } else if (selected?.command) {
      await run(selected.command);
    }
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
  async function pickDock(showControls) {
    const project = await current();
    if (!project) return;
    // Task providers can start discovery work. Read saved labels until a task is selected.
    const trusted = vscode.workspace.isTrusted;
    const items = trusted ? project.tasks.map(label => ({ label, taskLabel: label })) : [];
    if (showControls) {
      items.push({ label: '$(terminal) Focus Terminal', command: 'tamlwit.terminal' });
      if (trusted) items.push({ label: '$(add) Save a Workspace Task', command: 'tamlwit.addTask' });
    }
    if (!items.length) {
      await vscode.window.showInformationMessage(trusted ? 'Save a workspace task first.' : 'Workspace trust is required to run tasks.');
      return;
    }
    const selected = await vscode.window.showQuickPick(items, { title: project.name + ' · Dock' });
    if (selected?.command) {
      await run(selected.command);
    } else if (selected?.taskLabel && vscode.workspace.isTrusted) {
      const matches = (await workspaceTasks()).filter(task => taskLabel(task) === selected.taskLabel);
      if (matches.length === 1) await vscode.tasks.executeTask(matches[0]);
      else if (matches.length > 1) {
        const picked = await vscode.window.showQuickPick(
          matches.map(task => ({ label: taskLabel(task), description: task.detail, task })),
          { placeHolder: 'Choose a matching workspace task' }
        );
        if (picked) await vscode.tasks.executeTask(picked.task);
      } else await vscode.window.showWarningMessage('This saved task is unavailable in the active workspace.');
    }
  }
  register('task', () => pickDock(false));
  register('dock', async () => {
    if (!await hasProjectStrip) return pickDock(true);
    const editor = vscode.window.activeTextEditor;
    if (editor) codeEditor = editor;
    await run('workbench.action.terminal.focus');
    await selectPage('dock');
  });
  void report(async () => {
    await refresh();
    if (!await hasProjectStrip || toolPage !== 'code') return;
    const project = await activeProject(await store.read());
    if (!project || toolPage !== 'code') return;
    // Restore existing content without starting a task or creating a browser tab.
    const page = context.workspaceState.get(lastPageKey + ':' + project.id);
    if (page === 'git') {
      await run('tamlwit.git');
    } else if (page === 'ai' || page === 'dock' || page === 'terminal') {
      await run('tamlwit.' + page);
    } else if (page === 'browser' && (await initialCommands).includes('tamlwit.workbench.revealEditor')) {
      if (toolPage === 'code') await run('tamlwit.browser');
    }
  });
}

module.exports = { activate };
