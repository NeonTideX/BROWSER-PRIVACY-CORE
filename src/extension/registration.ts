// SPDX-License-Identifier: GPL-3.0-or-later
import type { Settings } from './settings.ts';
import type { ProfileId } from '../profiles.ts';

type Script = chrome.scripting.RegisteredContentScript;
type Registry = Pick<typeof chrome.scripting,
  'getRegisteredContentScripts' | 'registerContentScripts' | 'updateContentScripts' | 'unregisterContentScripts'>;

const primary = 'privacy-core';
const alternate = 'privacy-override';

function script(id: string, profile: ProfileId, matches: string[], excludeMatches: string[] = []): Script {
  return {
    id, matches, excludeMatches, js: [`${profile}.js`],
    world: 'MAIN', runAt: 'document_start', allFrames: true,
    persistAcrossSessions: true, matchOriginAsFallback: true,
  };
}

// A pinned rule equal to the global profile remains stored. It only needs its
// own match pattern if the global profile changes later.
export function registrations({ profile, rules }: Settings): Script[] {
  const excluded: string[] = [];
  const overrides: string[] = [];
  for (const { host, mode } of rules) {
    if (mode === profile) continue;
    const pattern = `*://${host}/*`;
    excluded.push(pattern);
    if (mode !== 'off') overrides.push(pattern);
  }
  const plan = [script(primary, profile, ['http://*/*', 'https://*/*'], excluded)];
  if (overrides.length) plan.push(script(alternate, profile === 'stable' ? 'hardened' : 'stable', overrides));
  return plan;
}

function matches(actual: Script, expected: Script) {
  return Object.entries(expected).every(([key, value]) => {
    const saved = actual[key as keyof Script];
    if (!Array.isArray(value)) return value === saved;
    const list = Array.isArray(saved) ? saved : [];
    if (list.length !== value.length) return false;
    if (key === 'js') return value.every((item, index) => item === list[index]);
    const patterns = new Set(list);
    return value.every(item => patterns.has(item));
  });
}

export async function reconcile(registry: Registry, settings: Settings) {
  const desired = registrations(settings);
  const existing = await registry.getRegisteredContentScripts({ ids: [primary, alternate] });
  const updates: Script[] = [];
  const additions: Script[] = [];
  for (const target of desired) {
    const current = existing.find(item => item.id === target.id);
    if (!current) additions.push(target);
    else if (!matches(current, target)) updates.push(target);
  }
  const stale = existing.filter(item => !desired.some(target => target.id === item.id));
  // Remove obsolete matches before broadening the default. Change both existing
  // scripts in one API call to keep the effective match sets disjoint.
  if (stale.length) await registry.unregisterContentScripts({ ids: stale.map(script => script.id) });
  if (updates.length) await registry.updateContentScripts(updates);
  if (additions.length) await registry.registerContentScripts(additions);
}
