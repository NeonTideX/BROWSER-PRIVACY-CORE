// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { outputs, checkedOutputs } from '../scripts/build.mjs';
import { root } from '../scripts/lib/project.mjs';

test('distributables are deterministic, standalone, licensed and synchronized', async () => {
  const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  const first = await checkedOutputs();
  assert.deepEqual(first, await outputs());
  for (const [filename, body] of first) {
    if (filename === 'SHA256SUMS') continue;
    const digest = createHash('sha256').update(body).digest('hex');
    assert.ok(first.get('SHA256SUMS').includes(`${digest}  ${filename}\n`));
    if (!filename.endsWith('.user.js')) continue;
    assert.ok(body.startsWith('// ==UserScript==\n'));
    assert.match(body, /@license\s+GPL-3\.0-or-later/);
    assert.match(body, /@inject-into\s+page/);
    assert.ok(body.includes(`@version      ${version}\n`));
    assert.ok(body.includes(`@name         BROWSER PRIVACY CORE - `));
    assert.match(body, /@namespace\s+urn:browser-privacy-core:v1/);
    assert.ok(body.includes(`@downloadURL  https://raw.githubusercontent.com/NeonTideX/BROWSER-PRIVACY-CORE/main/dist/${filename}`));
    assert.doesNotMatch(body, /^\s*(import|export)\s/m);
    assert.doesNotMatch(body, /@require|eval\(|new Function\(/);
    const profile = filename.split('.')[1];
    assert.ok(body.endsWith(first.get(`chromium/${profile}.js`)));
  }
  const manifest = JSON.parse(first.get('chromium/manifest.json'));
  const archive = unzipSync(first.get('BROWSER-PRIVACY-CORE.chromium.zip'));
  assert.deepEqual(Object.keys(archive).sort(), [...first.keys()].filter(key => key.startsWith('chromium/'))
    .map(key => key.slice('chromium/'.length)).sort());
  for (const [key, bytes] of Object.entries(archive)) {
    assert.deepEqual(Buffer.from(bytes), Buffer.from(first.get('chromium/' + key)));
  }
  assert.equal(manifest.version, version);
  assert.deepEqual(manifest.permissions, ['scripting', 'storage']);
  assert.ok(first.has('chromium/' + manifest.background.service_worker));
  assert.ok(first.has('chromium/' + manifest.action.default_popup));
  assert.doesNotMatch(first.get('chromium/stable.js'), /RTCPeerConnection|OfflineAudioContext|getHighEntropyValues/);
});

test('browser and release containers match the pinned Playwright dependency', async () => {
  const { devDependencies } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  const image = `mcr.microsoft.com/playwright:v${devDependencies.playwright}-noble`;
  for (const name of ['ci.yml', 'release.yml']) {
    const workflow = await readFile(join(root, '.github/workflows', name), 'utf8');
    assert.ok(workflow.includes(`image: ${image}`), `${name} must use matching browser binaries`);
    assert.ok(workflow.includes('options: --user 1001 --ipc=host'), 'Browser user must own the GitHub container home');
    assert.ok(!workflow.includes('playwright install --with-deps'), 'Container supplies system dependencies');
  }
});

test('public branding stays uppercase and separate from release numbering', async () => {
  const readme = await readFile(join(root, 'README.md'), 'utf8');
  assert.ok(readme.startsWith('# BROWSER PRIVACY CORE\n'));
  assert.doesNotMatch(readme, /\b[Vv]1\b|6\.0\.0|shields\.io\/github\/v\/release/);
  assert.doesNotMatch(readme, /NeonTideX\/browser-privacy-core/);
  assert.ok(readme.includes('NeonTideX/BROWSER-PRIVACY-CORE'));
});
