// SPDX-License-Identifier: GPL-3.0-or-later
import { createPatcher } from './core/patcher.ts';
import { createSeedStore } from './core/seed.ts';
import type { Context, Extra, Installer, Realm, State } from './core/types.ts';
import { installCanvas, installOffscreen } from './modules/canvas.ts';
import { installFrames } from './modules/frames.ts';
import { installNavigator } from './modules/navigator.ts';
import { installWebGL } from './modules/webgl.ts';
import type { Profile } from './profiles.ts';

const marker = Symbol.for('BrowserPrivacyCore');
const legacy = Symbol.for('BrowserPrivacyCore.v6');
const shared = {
  canvas: installCanvas,
  offscreen: installOffscreen,
  webgl: installWebGL,
  navigator: installNavigator,
  frames: installFrames,
};
const optional: Extra[] = ['canvasReadback', 'battery', 'clientHints', 'mediaDevices', 'webrtc', 'offlineAudio'];

export function installPrivacyCore(root: Window, profile: Profile, version: string, extra?: Record<Extra, Installer>) {
  const seeds = createSeedStore();
  const installers = Object.entries({ ...shared, ...extra });

  function install(child: Window) {
    try {
      const win = child as Realm;
      // WindowProxy survives navigation. Read document before touching a foreign realm.
      if (!win.document || Reflect.get(win, marker) || Reflect.get(win, legacy)) return;
      const context: Context = { win, profile, install, seed: seeds(win), patch: createPatcher(win) };
      const modules: Record<string, State> = {};
      for (const key of optional) modules[key] = 'inactive';
      const status = Object.freeze({ version, profile: profile.id, modules });
      Object.defineProperty(win, marker, { value: status });
      try { Object.defineProperty(win, legacy, { value: status }); } catch { /* Legacy collision. */ }

      for (const [key, enable] of installers) {
        try {
          modules[key] = context.patch.transaction(() => enable(context)) ? 'enabled' : 'inactive';
        } catch { modules[key] = 'unavailable'; }
      }
      Object.freeze(modules);
    } catch { /* Cross-origin, discarded, or restricted document. */ }
  }
  install(root);
}
