// SPDX-License-Identifier: GPL-3.0-or-later
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { checkedOutputs } from './build.mjs';
import { archive, checksums, writeOutputs } from './lib/artifacts.mjs';
import { extensionName, metadata, profiles, project, root, userscriptName } from './lib/project.mjs';

const { tag, version } = await metadata();
if (process.env.RELEASE_TAG && process.env.RELEASE_TAG !== tag) throw new Error('Tag and package version differ');

function git(...args) {
  return execFileSync('git', args, { cwd: root, maxBuffer: 32 * 1024 * 1024 });
}

// Package only committed paths. Never recurse over local build caches or older releases.
const commit = git('rev-parse', '--verify', 'HEAD').toString().trim();
git('diff', '--quiet', commit, '--');
const dist = await checkedOutputs();
const tree = unzipSync(git('archive', '--format=zip', commit));
const source = new Map();
for (const [name, bytes] of Object.entries(tree)) {
  if (!name.endsWith('/')) source.set(`${project}-${version}/${name}`, bytes);
}
for (const path of ['package.json', 'package-lock.json', 'tsconfig.json', 'LICENSE', `docs/releases/${tag}.md`]) {
  if (!tree[path]) throw new Error(`Missing release source: ${path}`);
}
for (const [name, data] of dist) {
  if (!tree[`dist/${name}`] || !Buffer.from(data).equals(tree[`dist/${name}`])) {
    throw new Error(`Uncommitted artifact: ${name}`);
  }
}

const assets = new Map([
  ['LICENSE', tree.LICENSE],
  [`${project}-${version}-source.zip`, archive(source)],
]);
for (const name of [extensionName, ...profiles.map(userscriptName)]) assets.set(name, dist.get(name));
assets.set('SHA256SUMS', checksums(assets));
await writeOutputs(join(root, 'release', tag), assets);
console.log(`Prepared ${assets.size} verified release files for ${tag} at ${commit}.`);
