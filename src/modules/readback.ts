// SPDX-License-Identifier: GPL-3.0-or-later
import { perturbPixels } from '../core/pixels.ts';
import type { Context } from '../core/types.ts';
import { offscreenContext } from './canvas.ts';

export function installReadback({ win, patch, seed, profile }: Context) {
  let active = false;
  const targets = new Set([win.CanvasRenderingContext2D?.prototype, offscreenContext(win)]);
  for (const proto of targets) {
    if (!proto) continue;
    patch.must(patch.method(proto, 'getImageData', (target, receiver, args) => {
      if (args.length < 4) return Reflect.apply(target, receiver, args);
      // Numeric calls take the allocation-free conversion path. For exotic arguments
      // let Web IDL check the receiver first, then observe each conversion once.
      for (let i = 0; i < 4; i++) {
        const input = args[i];
        if (typeof input !== 'number') {
          args[i] = { valueOf() { return args[i] = +(input as number); } };
        }
      }
      const image = Reflect.apply(target, receiver, args) as ImageData;
      if (image.width * image.height <= profile.maxCanvasPixels) {
        const [sx, sy, sw, sh] = args as number[];
        const x = Math.trunc(sx) + Math.min(0, Math.trunc(sw));
        const y = Math.trunc(sy) + Math.min(0, Math.trunc(sh));
        const { width, height } = (receiver as CanvasRenderingContext2D).canvas;
        perturbPixels(image, seed(), profile.canvasStride, width, height, x, y);
      }
      return image;
    }), '2D.getImageData');
    active = true;
  }
  return active;
}
