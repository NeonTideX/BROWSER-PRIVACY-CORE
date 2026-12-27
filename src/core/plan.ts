// SPDX-License-Identifier: GPL-3.0-or-later
import { RollbackError } from './patcher.ts';
import { restricted } from './types.ts';
import type { Context, Installer, Reason, Restricted, State } from './types.ts';
import { installCanvas, installOffscreen } from '../modules/canvas.ts';
import { installFrames } from '../modules/frames.ts';
import { installNavigator, installMemory } from '../modules/navigator.ts';
import { installWebGL, installWebGL2 } from '../modules/webgl.ts';

const common = {
  canvas: installCanvas,
  offscreen: installOffscreen,
  webgl: installWebGL,
  webgl2: installWebGL2,
  navigator: installNavigator,
  deviceMemory: installMemory,
} satisfies Record<string, Installer>;

export function createPlan(extra?: Restricted) {
  // Capture native export readers before installing direct readback hooks.
  // Descend into child frames only after the parent surfaces are ready.
  const entries = Object.entries({ ...common, ...extra, frames: installFrames });
  return (context: Context) => {
    const modules: Record<string, State> = Object.create(null);
    const reasons: Record<string, Reason> = Object.create(null);
    if (!extra) {
      for (const key of restricted) {
        modules[key] = 'inactive';
        reasons[key] = 'disabled';
      }
    }
    for (const [key, enable] of entries) {
      try {
        const result = context.patch.transaction(() => enable(context));
        if (typeof result === 'string') {
          modules[key] = 'partial';
          reasons[key] = result;
        } else {
          modules[key] = result ? 'enabled' : 'inactive';
          if (!result) reasons[key] = 'missing';
        }
      } catch (error) {
        modules[key] = 'unavailable';
        reasons[key] = error instanceof RollbackError ? 'rollback-failed' : 'patch-failed';
      }
    }
    return { modules: Object.freeze(modules), reasons: Object.freeze(reasons) };
  };
}
