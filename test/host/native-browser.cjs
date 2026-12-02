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

  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const extension = vscode.extensions.getExtension('tamlwit.tamlwit');
    assert.ok(extension);
    await extension.activate();
    const run = vscode.commands.executeCommand;
    const uri = vscode.Uri.joinPath(vscode.workspace.workspaceFolders[0].uri, 'example.ts');
    await vscode.window.showTextDocument(uri);
    assert.equal(await run('tamlwit.workbench.revealEditor', 'browser'), false);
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
    await run('tamlwit.browser');
    assert.equal(tabCount(), before, 'Browser reuses its existing tab');
    assert.equal((await run('tamlwit.workbench.projects')).page, 'browser');
    await run('tamlwit.code');
    const deadline = Date.now() + 5000;
    while (vscode.window.activeTextEditor?.document.uri.toString() !== uri.toString() && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 40));
    }
    assert.equal(vscode.window.activeTextEditor?.document.uri.toString(), uri.toString());
    await fs.writeFile(result, 'Chromium loaded localhost, reused its tab and returned to the code editor.\n');
  } catch (error) {
    await fs.writeFile(result + '.error', error.stack + '\n');
    throw error;
  } finally {
    server.close();
  }
};
