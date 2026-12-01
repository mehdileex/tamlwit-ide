'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { Projects, ordered, browserUrl } = require('../extension/projects');

test('concurrent windows preserve all registry writes', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'tamlwit-registry-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const store = new Projects(directory);
  assert.deepEqual(await store.read(), []);
  await Promise.all(Array.from({ length: 10 }, (_, id) =>
    new Projects(directory).change(projects => projects.push({ id, pinned: false }))
  ));
  assert.deepEqual((await store.read()).map(project => project.id).sort(), Array.from({ length: 10 }, (_, i) => i));
  assert.deepEqual(await fs.readdir(directory), ['projects.json']);
});

test('a failed mutation leaves the previous registry intact and releases the lock', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'tamlwit-registry-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const store = new Projects(directory);
  await store.change(projects => projects.push({ id: 'first' }));
  await assert.rejects(store.change(projects => {
    projects.pop();
    throw new Error('failed mutation');
  }), /failed mutation/);
  assert.deepEqual(await store.read(), [{ id: 'first' }]);
  await store.change(projects => projects.pop());
  assert.deepEqual(await store.read(), []);
});

test('pinned projects stay in registry order within their group', () => {
  const projects = [
    { id: 'a', pinned: false }, { id: 'b', pinned: true },
    { id: 'c', pinned: false }, { id: 'd', pinned: true }
  ];
  assert.deepEqual(ordered(projects).map(project => project.id), ['b', 'd', 'a', 'c']);
  assert.equal(projects[0].id, 'a');
});

test('browser bookmarks accept only HTTP(S) without URL credentials', () => {
  assert.equal(browserUrl('http://localhost:8080'), 'http://localhost:8080/');
  assert.equal(browserUrl('https://example.test/'), 'https://example.test/');
  for (const value of ['file:///tmp/example', 'javascript:alert(1)', 'https://user:secret@example.test/', undefined]) {
    assert.equal(browserUrl(value), undefined);
  }
});
