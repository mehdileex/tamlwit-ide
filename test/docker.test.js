'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, mkdir, realpath, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { containers, shell } = require('../extension/docker');

test('Docker discovery is workspace-scoped and falls back to sh', async () => {
  const fixture = await realpath(await mkdtemp(join(tmpdir(), 'tamlwit-docker-')));
  try {
    const root = join(fixture, 'one');
    const other = join(fixture, 'two');
    await Promise.all([mkdir(root), mkdir(other)]);
    const executable = join(fixture, 'docker');
    const containerId = '123456abcdef';
    const rows = [
      { ID: containerId, Names: 'one-web-1', Status: 'Up', Labels: 'com.docker.compose.service=web,com.docker.compose.project.working_dir=' + root },
      { ID: '000000ffffff', Names: 'two-web-1', Status: 'Up', Labels: 'com.docker.compose.service=web,com.docker.compose.project.working_dir=' + other }
    ];
    await writeFile(executable, '#!/bin/sh\ncase "$1" in\nps) cat <<\'ROWS\'\n' +
      rows.map(row => JSON.stringify(row)).join('\n') +
      '\nROWS\n;;\nexec) [ "$2" = ' + containerId + ' ] && [ "$3" = sh ] ;;\nesac\n', { mode: 0o700 });
    assert.deepEqual(await containers(executable, root), [
      { id: containerId, name: 'one-web-1', service: 'web', status: 'Up' }
    ]);
    assert.equal(await shell(executable, containerId, root), 'sh');
    await assert.rejects(shell(executable, '000000000000', root), /stopped or has neither/);
    await assert.rejects(containers(join(fixture, 'missing'), root), /daemon/);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
