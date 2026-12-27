// SPDX-License-Identifier: GPL-3.0-or-later
import { createPatcher } from './core/patcher.ts';
import { createPlan } from './core/plan.ts';
import { createSeedStore } from './core/seed.ts';
import type { Realm, Restricted } from './core/types.ts';
import type { Profile } from './profiles.ts';

const marker = Symbol.for('BrowserPrivacyCore');
const legacy = Symbol.for('BrowserPrivacyCore.v6');

export function installPrivacyCore(root: Window, profile: Profile, version: string, extra?: Restricted) {
  const seeds = createSeedStore();
  const run = createPlan(extra);
  // A WindowProxy outlives its document. Track the document to allow navigation
  // and avoid re-entering an in-progress install through an iframe getter.
  const seen = new WeakSet<Document>();

  function install(child: Window) {
    const win = child as Realm;
    try {
      const document = win.document;
      if (!document || seen.has(document)) return;
      seen.add(document);
      if (Reflect.get(win, marker) || Reflect.get(win, legacy)) return;
      const context = { win, profile, install, seed: seeds(win), patch: createPatcher(win) };
      // Reserve before changing any APIs, even if a different copy runs reentrantly.
      let status: object = Object.freeze({ version, profile: profile.id });
      const get = () => status;
      Object.defineProperty(win, marker, { get });
      try { Object.defineProperty(win, legacy, { get }); } catch { /* Legacy collision. */ }
      status = Object.freeze({ version, profile: profile.id, ...run(context) });
    } catch { /* Inaccessible or discarded document. */ }
  }
  install(root);
}
