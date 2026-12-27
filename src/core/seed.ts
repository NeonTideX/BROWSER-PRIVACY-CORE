// SPDX-License-Identifier: GPL-3.0-or-later
import type { Realm } from './types.ts';

const storageKey = '__browser_privacy_core_seed_v1';

export function hash32(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

export function mix32(value: number): number {
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return (value ^ (value >>> 16)) >>> 0;
}

export function getOrigin(win: Realm) {
  // The global origin accounts for inherited origins on about:blank and srcdoc.
  try {
    const origin = win.origin;
    if (typeof origin === 'string' && origin) return origin;
  } catch { /* A replaced global getter must not prevent module installation. */ }
  return win.location.origin;
}

export function getSeed(win: Realm, origin = getOrigin(win)): number {
  let storage: Storage | undefined;
  let value: string | null = null;
  try {
    storage = win.sessionStorage;
    value = storage.getItem(storageKey);
  } catch { /* Denied or opaque. */ }
  if (!value || !/^[a-f0-9]{32}$/.test(value)) {
    const words = new win.Uint32Array(4);
    try { win.crypto.getRandomValues(words); }
    catch {
      for (let i = 0; i < words.length; i++) words[i] = Math.floor(win.Math.random() * 2 ** 32);
    }
    value = Array.from(words, word => word.toString(16).padStart(8, '0')).join('');
    try { storage?.setItem(storageKey, value); } catch { /* Runtime cache only. */ }
  }
  return hash32(`${value}|${origin}`);
}

export function createSeedStore() {
  const seeds = new Map<string, number>();
  return (win: Realm) => {
    const origin = getOrigin(win);
    let local: number | undefined;
    // Avoid storage reads and writes until a mask is actually requested.
    return () => {
      if (local === undefined) {
        local = (origin === 'null' ? undefined : seeds.get(origin)) ?? getSeed(win, origin);
        if (origin !== 'null') seeds.set(origin, local);
      }
      return local;
    };
  };
}
