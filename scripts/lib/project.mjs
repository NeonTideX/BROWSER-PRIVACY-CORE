// SPDX-License-Identifier: GPL-3.0-or-later
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const project = 'BROWSER-PRIVACY-CORE';
export const profiles = ['stable', 'hardened'];
export const userscriptName = profile => `${project}.${profile}.user.js`;
export const extensionName = `${project}.chromium.zip`;
export const readText = path => readFile(join(root, path), 'utf8');

export async function metadata() {
  const pkg = JSON.parse(await readText('package.json'));
  const lock = JSON.parse(await readText('package-lock.json'));
  const { version, license, repository } = pkg;
  if (!/^\d+\.\d+\.\d+$/.test(version) || version !== lock.version || version !== lock.packages[''].version) {
    throw new Error('Package and lockfile must share one numeric release version.');
  }
  if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error('Invalid repository URL');
  return { version, tag: `v${version}`, license, repository, slug: new URL(repository).pathname.slice(1) };
}
