'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');

class Projects {
  constructor(directory) {
    this.directory = directory;
    this.file = path.join(directory, 'projects.json');
    this.lock = path.join(directory, 'projects.lock');
  }

  async read() {
    try {
      return JSON.parse(await fs.readFile(this.file, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }

  async change(update) {
    await fs.mkdir(this.directory, { recursive: true, mode: 0o700 });
    const deadline = Date.now() + 2000;
    let lock;
    while (!lock) {
      try {
        lock = await fs.open(this.lock, 'wx', 0o600);
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        if (Date.now() >= deadline) throw new Error('The project registry is locked. If this persists, close all Tamlwit windows and remove projects.lock from the extension global storage.');
        await delay(20);
      }
    }

    const temporary = this.file + '.' + randomUUID();
    try {
      const projects = await this.read();
      const result = update(projects);
      await fs.writeFile(temporary, JSON.stringify(projects, null, 2) + '\n', { mode: 0o600 });
      await fs.rename(temporary, this.file);
      return result;
    } finally {
      try {
        await fs.rm(temporary, { force: true });
      } finally {
        await lock.close();
        await fs.unlink(this.lock);
      }
    }
  }
}

function ordered(projects) {
  return projects.toSorted((a, b) => Number(b.pinned) - Number(a.pinned));
}

function browserUrl(input) {
  try {
    const url = new URL(input);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {
    return undefined;
  }
}

module.exports = { Projects, ordered, browserUrl };
