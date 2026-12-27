// SPDX-License-Identifier: GPL-3.0-or-later
import type { ProfileId } from '../profiles.ts';

export interface Settings {
  profile: ProfileId;
  excluded: string[];
}

export type Command =
  | { action: 'read' }
  | { action: 'profile'; profile: ProfileId }
  | { action: 'host'; host: string; enabled: boolean };

export type Reply = { ok: true; settings: Settings } | { ok: false };

export function hostname(url?: string) {
  if (!url) return;
  try {
    const { protocol, hostname } = new URL(url);
    if ((protocol === 'http:' || protocol === 'https:') && hostname && !hostname.includes('*')) return hostname;
  } catch { /* Missing or restricted tab. */ }
}

function validHost(value: unknown): value is string {
  return typeof value === 'string' && hostname(`https://${value}/`) === value;
}

export function readSettings(value: unknown): Settings {
  const saved = value as Partial<Settings> | undefined;
  const hosts = Array.isArray(saved?.excluded) ? saved.excluded.filter(validHost) : [];
  return { profile: saved?.profile === 'hardened' ? 'hardened' : 'stable', excluded: [...new Set(hosts)].sort() };
}

export function applyCommand(current: Settings, command: Command): Settings {
  if (command.action === 'read') return current;
  if (command.action === 'profile' && ['stable', 'hardened'].includes(command.profile)) {
    return { ...current, profile: command.profile };
  }
  if (command.action === 'host' && validHost(command.host) && typeof command.enabled === 'boolean') {
    const hosts = new Set(current.excluded);
    if (command.enabled) hosts.delete(command.host);
    else hosts.add(command.host);
    return { ...current, excluded: [...hosts].sort() };
  }
  throw new Error('Invalid settings command');
}

export function registration(settings: Settings): chrome.scripting.RegisteredContentScript {
  return {
    id: 'privacy-core',
    matches: ['http://*/*', 'https://*/*'],
    excludeMatches: settings.excluded.map(host => `*://${host}/*`),
    js: [`${settings.profile}.js`],
    world: 'MAIN',
    runAt: 'document_start',
    allFrames: true,
    persistAcrossSessions: true,
    matchOriginAsFallback: true,
  };
}
