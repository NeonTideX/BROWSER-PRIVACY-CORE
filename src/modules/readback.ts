// SPDX-License-Identifier: GPL-3.0-or-later
import { perturbPixels } from '../core/pixels.ts';
import type { Context } from '../core/types.ts';
import { offscreenContext } from './canvas.ts';

function protect({ patch, seed, profile }: Context, proto?: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) {
  if (!proto) return false;
  return patch.requireMethod(proto, 'getImageData', (target, receiver, args) => {
    if (args.length < 4) return Reflect.apply(target, receiver, args);
    // Defer all non-numeric conversion until native receiver validation succeeds.
    for (let i = 0; i < 4; i++) {
      const input = args[i];
      if (typeof input !== 'number') args[i] = { valueOf() { return args[i] = +(input as number); } };
    }
    const image = Reflect.apply(target, receiver, args) as ImageData;
    if (image.width * image.height > profile.maxCanvasPixels) return image;
    const [sx, sy, sw, sh] = args as number[];
    const x = Math.trunc(sx) + Math.min(0, Math.trunc(sw));
    const y = Math.trunc(sy) + Math.min(0, Math.trunc(sh));
    const { width, height } = (receiver as CanvasRenderingContext2D).canvas;
    perturbPixels(image, seed(), profile.canvasStride, width, height, x, y);
    return image;
  });
}

export function installReadback(context: Context) {
  return protect(context, context.win.CanvasRenderingContext2D?.prototype);
}

export function installOffscreenReadback(context: Context) {
  const proto = offscreenContext(context.win);
  return !Object.is(proto, context.win.CanvasRenderingContext2D?.prototype) && protect(context, proto);
}
