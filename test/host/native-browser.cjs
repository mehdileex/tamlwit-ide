'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const { once } = require('node:events');
const vscode = require('vscode');

exports.run = async () => {
  const result = process.env.TAMLWIT_NATIVE_TEST_OUTPUT;
  let resolvePage;
  let requested = false;
  const pageRequest = new Promise(resolve => { resolvePage = resolve; });
  const server = http.createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end('<title>Tamlwit browser fixture</title><h1>Real browser fixture</h1>');
    if (request.url === '/') {
      requested = true;
      resolvePage();
    }
  });

  let stage = 'start the loopback fixture';
  const failSafe = setTimeout(async () => {
    await fs.writeFile(result + '.error', 'Timed out while trying to ' + stage + '.\n');
    vscode.commands.executeCommand('workbench.action.quit');
  }, 80000);
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const extension = vscode.extensions.getExtension('tamlwit.tamlwit');
    assert.ok(extension);
    await extension.activate();
    const run = vscode.commands.executeCommand;
    const uri = vscode.Uri.joinPath(vscode.workspace.workspaceFolders[0].uri, 'example.ts');
    stage = 'open the sample editor';
    await vscode.window.showTextDocument(uri);
    assert.equal(await run('tamlwit.workbench.revealEditor', 'browser'), false);
    stage = 'navigate Chromium to the loopback fixture';
    const timer = setTimeout(resolvePage, 10000);
    try {
      await run('workbench.action.browser.open', 'http://127.0.0.1:' + server.address().port + '/');
      await pageRequest;
      assert.equal(requested, true, 'Chromium requested the loopback page');
    } finally {
      clearTimeout(timer);
    }
    assert.equal(await run('tamlwit.workbench.revealEditor', 'browser'), true);
    const tabCount = () => vscode.window.tabGroups.all.reduce((count, group) => count + group.tabs.length, 0);
    const before = tabCount();
    stage = 'return to the Chromium tab';
    await run('tamlwit.browser');
    assert.equal(tabCount(), before, 'Browser reuses its existing tab');
    assert.equal((await run('tamlwit.workbench.projects')).page, 'browser');
    const browserGroup = vscode.window.tabGroups.activeTabGroup;
    stage = 'switch between the Agents and Browser tab strips';
    if (process.env.TAMLWIT_T3_BINARY) {
      await run('tamlwit.workbench.focusToolTabs', 'ai');
      assert.equal(await run('tamlwit.workbench.openAgents'), true);
    } else {
      await run('tamlwit.ai');
    }
    const agentsDeadline = Date.now() + 5000;
    while (!vscode.window.tabGroups.activeTabGroup.tabs.some(tab => tab.label === 'Agents') && Date.now() < agentsDeadline) {
      await new Promise(resolve => setTimeout(resolve, 40));
    }
    const agentsGroup = vscode.window.tabGroups.activeTabGroup;
    assert.notEqual(agentsGroup.viewColumn, browserGroup.viewColumn);
    assert.deepEqual(agentsGroup.tabs.map(tab => tab.label), ['Agents']);
    await run('tamlwit.browser');
    assert.equal(vscode.window.tabGroups.activeTabGroup.viewColumn, browserGroup.viewColumn);
    assert.ok(vscode.window.tabGroups.activeTabGroup.tabs.every(tab => tab.label !== 'Agents'));
    stage = 'restore the sample editor from Browser';
    await run('tamlwit.code');
    const deadline = Date.now() + 5000;
    while (vscode.window.activeTextEditor?.document.uri.toString() !== uri.toString() && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 40));
    }
    assert.equal(vscode.window.activeTextEditor?.document.uri.toString(), uri.toString());
    await fs.writeFile(result, 'Chromium loaded localhost, kept separate tabs from Agents and returned to the code editor.\n');
  } catch (error) {
    await fs.writeFile(result + '.error', error.stack + '\n');
    throw error;
  } finally {
    clearTimeout(failSafe);
    server.close();
  }
};
