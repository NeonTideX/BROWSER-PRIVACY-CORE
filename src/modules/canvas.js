// SPDX-License-Identifier: GPL-3.0-or-later
import { perturbPixels } from '../core.js';

function canvasExportHandler(surfaceProto, contextProto, createCopy, config, seed) {
  const getContext = surfaceProto.getContext;
  const read = contextProto?.getImageData;
  const write = contextProto?.putImageData;
  const draw = contextProto?.drawImage;

  function snapshot(source) {
    const width = source.width;
    const height = source.height;
    if (!width || !height || width * height > config.maxCanvasPixels) return null;
    // Getting a context on the source could permanently select its context type.
    const copy = createCopy(width, height);
    const context = Reflect.apply(getContext, copy, ['2d', { willReadFrequently: true }]);
    if (!context) return null;
    Reflect.apply(draw, context, [source, 0, 0]);
    // Captured reads avoid layering protection on temporary surfaces.
    const image = Reflect.apply(read, context, [0, 0, width, height]);
    perturbPixels(image, seed, config.canvasStride, width, height);
    Reflect.apply(write, context, [image, 0, 0]);
    return copy;
  }

  return (target, receiver, args) => {
    let copy;
    try { copy = snapshot(receiver); } catch { /* Let the native export handle taint and invalid receivers. */ }
    // Keep callbacks, coercion, and native exceptions outside the fallback catch.
    return Reflect.apply(target, copy ?? receiver, args);
  };
}

export function installCanvas(win, config, seed, patcher) {
  const canvasProto = win.HTMLCanvasElement?.prototype;
  const contextProto = win.CanvasRenderingContext2D?.prototype;
  if (!canvasProto || !contextProto) return false;
  const offscreenProto = win.OffscreenCanvas?.prototype;
  let offscreenContextProto = win.OffscreenCanvasRenderingContext2D?.prototype;
  if (offscreenProto && !offscreenContextProto) {
    try {
      offscreenContextProto = Object.getPrototypeOf(new win.OffscreenCanvas(1, 1).getContext('2d'));
    } catch { /* Some engines expose the surface without a 2D context. */ }
  }
  function createCanvas(width, height) {
    const copy = win.document.createElement('canvas');
    copy.width = width;
    copy.height = height;
    return copy;
  }

  const exportCanvas = canvasExportHandler(canvasProto, contextProto, createCanvas, config, seed);
  for (const key of ['toDataURL', 'toBlob']) {
    patcher.must(patcher.method(canvasProto, key, exportCanvas), `canvas.${key}`);
  }

  if (offscreenProto) {
    const exportOffscreen = canvasExportHandler(offscreenProto, offscreenContextProto,
      (width, height) => new win.OffscreenCanvas(width, height), config, seed);
    patcher.must(patcher.method(offscreenProto, 'convertToBlob', exportOffscreen), 'OffscreenCanvas.convertToBlob');
  }

  if (config.canvasReadback) {
    for (const proto of new Set([contextProto, offscreenContextProto])) {
      if (!proto) continue;
      patcher.must(patcher.method(proto, 'getImageData', (target, receiver, args) => {
        if (args.length < 4) return Reflect.apply(target, receiver, args);
        const coordinates = [];
        for (let index = 0; index < 4; index++) {
          const input = args[index];
          args[index] = {
            valueOf() {
              const number = +input;
              coordinates[index] = Math.trunc(number);
              return number;
            },
          };
        }
        // Native checks the receiver and converts each original argument exactly once.
        const image = Reflect.apply(target, receiver, args);
        if (coordinates.length === 4 && image.width * image.height <= config.maxCanvasPixels) {
          const x = coordinates[0] + Math.min(0, coordinates[2]);
          const y = coordinates[1] + Math.min(0, coordinates[3]);
          perturbPixels(image, seed, config.canvasStride,
            receiver.canvas.width, receiver.canvas.height, x, y);
        }
        return image;
      }), '2D.getImageData');
    }
  }
  return true;
}
