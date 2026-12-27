// SPDX-License-Identifier: GPL-3.0-or-later
import { performance } from 'node:perf_hooks';
import { perturbPixels } from '../src/core/pixels.ts';
import { forEachTile } from '../src/core/tiles.ts';
import { stable, hardened } from '../src/profiles.ts';

function measure(operation) {
  const samples = [];
  for (let i = 0; i < 12; i++) {
    const start = performance.now();
    operation(42 + i);
    if (i >= 3) samples.push(performance.now() - start);
  }
  return samples.sort((a, b) => a - b)[4].toFixed(3);
}

console.log('Median masking time in ms over nine runs. No browser allocation, GPU or codec work.');
console.log('Bytes are individual RGBA8 reads, not peak browser memory.');
for (const { id, canvasStride, maxCanvasPixels } of [stable, hardened]) {
  for (const [width, height] of [[256, 128], [1920, 1080], [3840, 2160]]) {
    if (width * height > maxCanvasPixels) continue;
    const image = { width, height, data: new Uint8ClampedArray(width * height * 4).fill(255) };
    const tiles = [];
    forEachTile(width, height, (x, y, w, h) => {
      // These benchmark widths always fit a complete scanline in one strip.
      const offset = y * width * 4;
      const data = image.data.subarray(offset, offset + w * h * 4);
      tiles.push({ x, y, width: w, height: h, data });
    });
    const full = measure(seed => perturbPixels(image, seed, canvasStride, width, height));
    image.data.fill(255);
    const tiled = measure(seed => {
      for (const tile of tiles) perturbPixels(tile, seed, canvasStride, width, height, tile.x, tile.y);
    });
    const largest = Math.max(...tiles.map(tile => tile.data.byteLength));
    console.log(`${id} ${width}×${height}   full ${full} ms   tiled ${tiled} ms   ${tiles.length} reads   largest ${largest} B`);
  }
}
