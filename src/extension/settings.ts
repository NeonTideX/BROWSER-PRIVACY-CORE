// SPDX-License-Identifier: GPL-3.0-or-later
import type { ProfileId } from '../profiles.ts';

export type Mode = ProfileId | 'off';
export type Choice = Mode | 'default';
export interface Rule { readonly host: string; readonly mode: Mode }
export interface Settings {
  readonly profile: ProfileId;
  readonly rules: readonly Rule[];
}

export type Command =
  | { action: 'read' }
  | { action: 'profile'; profile: ProfileId }
  | { action: 'rule'; host: string; mode: Choice };

export type Reply = { ok: true; settings: Settings } | { ok: false };

export function hostname(url?: string) {
  if (!url) return;
  try {
    const { protocol, hostname } = new URL(url);
    if ((protocol === 'http:' || protocol === 'https:') && hostname && !hostname.includes('*')) return hostname;
  } catch { /* Missing or restricted tab. */ }
}

export function parseHost(input: string) {
  const name = input.trim();
  if (!name || /[\s/*@?#%\\]/u.test(name) || (name.includes(':') && !/^\[[a-f\d:.]+\]$/i.test(name))) return;
  return hostname(`https://${name}/`);
}

function isMode(value: unknown): value is Mode {
  return value === 'stable' || value === 'hardened' || value === 'off';
}

function normalize(profile: ProfileId, rules: Map<string, Mode>): Settings {
  return { profile, rules: Array.from(rules.keys()).sort().map(host => ({ host, mode: rules.get(host)! })) };
}

export function readSettings(value: unknown): Settings {
  const saved = value as { profile?: unknown; rules?: unknown; excluded?: unknown } | null;
  const rules = new Map<string, Mode>();
  // Read legacy 2.0 pauses without writing until the next successful user edit.
  if (Array.isArray(saved?.excluded)) {
    for (const host of saved.excluded) {
      if (typeof host === 'string' && parseHost(host) === host) rules.set(host, 'off');
    }
  }
  if (Array.isArray(saved?.rules)) {
    for (const item of saved.rules) {
      if (typeof item?.host === 'string' && parseHost(item.host) === item.host && isMode(item.mode)) {
        rules.set(item.host, item.mode);
      }
    }
  }
  return normalize(saved?.profile === 'hardened' ? 'hardened' : 'stable', rules);
}

export function applyCommand(current: Settings, command: Command): Settings {
  if (command.action === 'read') return current;
  if (command.action === 'profile' && (command.profile === 'stable' || command.profile === 'hardened')) {
    return command.profile === current.profile ? current : { ...current, profile: command.profile };
  }
  if (command.action !== 'rule' || typeof command.host !== 'string' || parseHost(command.host) !== command.host) {
    throw new Error('Invalid settings command');
  }
  const { host, mode } = command;
  const rules = new Map(current.rules.map(rule => [rule.host, rule.mode]));
  if ((rules.get(host) ?? 'default') === mode) return current;
  if (mode === 'default') rules.delete(host);
  else if (isMode(mode)) rules.set(host, mode);
  else throw new Error('Invalid profile');
  return normalize(current.profile, rules);
}
