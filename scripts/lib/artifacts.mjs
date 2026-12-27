// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { zipSync } from 'fflate';

export function archive(files) {
  // ZIP stores local calendar fields, not UTC timestamps.
  const sorted = [...files.keys()].sort().map(key => [key, Buffer.from(files.get(key))]);
  return Buffer.from(zipSync(Object.fromEntries(sorted), { level: 9, mtime: new Date(2000, 0, 1) }));
}

export function checksums(files) {
  return [...files.keys()].sort().map(name =>
    `${createHash('sha256').update(files.get(name)).digest('hex')}  ${name}\n`).join('');
}

export async function verify(directory, files) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) continue;
    const name = relative(directory, join(entry.parentPath, entry.name)).replaceAll('\\', '/');
    if (!entry.isFile() || !files.has(name)) throw new Error(`Unexpected output: ${name}`);
  }
  for (const [name, body] of files) {
    const bytes = await readFile(join(directory, name));
    if (!bytes.equals(Buffer.from(body))) throw new Error(`Stale output: ${name}`);
  }
}

export async function writeOutputs(directory, files) {
  for (const [name, body] of files) {
    const path = join(directory, name);
    await mkdir(dirname(path), { recursive: true });
    const data = Buffer.from(body);
    const previous = await readFile(path).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (!previous?.equals(data)) await writeFile(path, data);
  }
  await verify(directory, files);
}
