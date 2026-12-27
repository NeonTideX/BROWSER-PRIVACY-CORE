// SPDX-License-Identifier: GPL-3.0-or-later
import { forEachTile } from '../core/tiles.ts';
import { perturbPixels } from '../core/pixels.ts';
import type { Hook } from '../core/patcher.ts';
import type { Context, Realm } from '../core/types.ts';

type Surface = HTMLCanvasElement | OffscreenCanvas;
type Drawing = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function offscreenContext(win: Realm): OffscreenCanvasRenderingContext2D | undefined {
  if (!win.OffscreenCanvas) return;
  if (win.OffscreenCanvasRenderingContext2D) return win.OffscreenCanvasRenderingContext2D.prototype;
  // Some engines omit the global interface. Probe a private surface only.
  const context = new win.OffscreenCanvas(1, 1).getContext('2d');
  if (context) return Object.getPrototypeOf(context);
}

function exportHook({ profile, seed }: Context, surface: Surface, drawing: Drawing,
                    createCopy: (w: number, h: number) => Surface): Hook {
  // Native getters validate the receiver without invoking arbitrary width/height expandos.
  const widthOf = Object.getOwnPropertyDescriptor(surface, 'width')!.get!;
  const heightOf = Object.getOwnPropertyDescriptor(surface, 'height')!.get!;
  const { getContext } = surface;
  const { drawImage, getImageData, putImageData } = drawing;

  function snapshot(source: unknown) {
    const width: number = widthOf.call(source);
    const height: number = heightOf.call(source);
    if (!width || !height || width * height > profile.maxCanvasPixels) return;
    const copy = createCopy(width, height);
    const context = Reflect.apply(getContext, copy, ['2d', { willReadFrequently: true }]);
    if (!context) return;
    Reflect.apply(drawImage, context, [source, 0, 0]);
    let changed = false;
    const mask = seed();
    forEachTile(width, height, (x, y, w, h) => {
      const image = Reflect.apply(getImageData, context, [x, y, w, h]) as ImageData;
      if (!perturbPixels(image, mask, profile.canvasStride, width, height, x, y)) return;
      Reflect.apply(putImageData, context, [image, x, y]);
      changed = true;
    });
    // Preserve native encoding and unbound-surface errors for unchanged snapshots.
    return changed ? copy : undefined;
  }

  return (target, receiver, args) => {
    let copy;
    try { copy = snapshot(receiver); } catch { /* Native export handles invalid receivers and taint. */ }
    // Never retry native callbacks, conversions or validation.
    return Reflect.apply(target, copy ?? receiver, args);
  };
}

export function installCanvas(context: Context) {
  const { win, patch } = context;
  const surface = win.HTMLCanvasElement?.prototype;
  const drawing = win.CanvasRenderingContext2D?.prototype;
  if (!surface || !drawing) return false;
  const create = win.document.createElement.bind(win.document);
  const hook = exportHook(context, surface, drawing, (width, height) => {
    const copy = create('canvas');
    copy.width = width;
    copy.height = height;
    return copy;
  });
  for (const key of ['toDataURL', 'toBlob']) patch.requireMethod(surface, key, hook);
  return true;
}

export function installOffscreen(context: Context) {
  const { win, patch } = context;
  const Canvas = win.OffscreenCanvas;
  const drawing = offscreenContext(win);
  if (!drawing || !Canvas.prototype.convertToBlob) return false;
  const hook = exportHook(context, Canvas.prototype, drawing, (w, h) => new Canvas(w, h));
  return patch.requireMethod(Canvas.prototype, 'convertToBlob', hook);
}
