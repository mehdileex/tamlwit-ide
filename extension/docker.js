'use strict';

const { execFile } = require('node:child_process');
const { isAbsolute, join } = require('node:path');
const { realpath, access } = require('node:fs/promises');
const { constants } = require('node:fs');
const { promisify } = require('node:util');

const execute = promisify(execFile);

async function executable() {
  for (const folder of (process.env.PATH || '').split(require('node:path').delimiter).filter(isAbsolute)) {
    const candidate = join(folder, 'docker');
    try {
      await access(candidate, constants.X_OK);
      return candidate;
    } catch {
      continue;
    }
  }
  throw new Error('Docker CLI is unavailable on PATH.');
}

async function containers(docker, root) {
  let stdout;
  try {
    ({ stdout } = await execute(docker, [
      'ps', '--filter', 'label=com.docker.compose.project.working_dir', '--format', '{{json .}}'
    ], { cwd: root, timeout: 4000, maxBuffer: 1024 * 1024 }));
  } catch {
    throw new Error('Docker is unavailable. Check that the daemon is running and your Docker context is accessible.');
  }

  const found = [];
  const directories = new Map();
  for (const line of stdout.split('\n').filter(Boolean)) {
    const entry = JSON.parse(line);
    const labels = new Map(entry.Labels.split(',').map(label => {
      const separator = label.indexOf('=');
      return [label.slice(0, separator), label.slice(separator + 1)];
    }));
    const directory = labels.get('com.docker.compose.project.working_dir');
    if (!directory || !isAbsolute(directory) || !/^[a-f0-9]{12,64}$/.test(entry.ID)) continue;
    if (!directories.has(directory)) directories.set(directory, realpath(directory).catch(() => undefined));
    if (await directories.get(directory) === root) {
      found.push({ id: entry.ID, name: entry.Names, service: labels.get('com.docker.compose.service'), status: entry.Status });
    }
  }
  return found;
}

async function shell(docker, id, cwd) {
  for (const candidate of ['bash', 'sh']) {
    try {
      await execute(docker, ['exec', id, candidate, '-c', 'exit 0'], { cwd, timeout: 3000 });
      return candidate;
    } catch {
      continue;
    }
  }
  throw new Error('The container stopped or has neither Bash nor sh available.');
}

module.exports = { executable, containers, shell };
