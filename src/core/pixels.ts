// SPDX-License-Identifier: GPL-3.0-or-later
import { mix32 } from './seed.ts';

type Pixels = Pick<ImageData, 'data' | 'width' | 'height'>;

// One candidate per absolute-coordinate block, independent of the requested crop.
function maskRange(data: DataView, seed: number, stride: number, start: number, end: number, delta: number) {
  let changed = false;
  const first = Math.floor(start / stride);
  for (let block = first, base = first * stride; base < end; block++, base += stride) {
    const value = mix32(seed ^ mix32(block));
    const pixel = base + value % stride;
    if (pixel < start || pixel >= end) continue;
    const i = (pixel + delta) * 4;
    // Fix byte order explicitly. A DataView also handles unaligned borrowed buffers.
    const rgba = data.getUint32(i, true);
    if ((rgba >>> 24) !== 255) continue;
    const bits = ((value >>> 8) & 1) | ((value >>> 1) & 0x100) | ((value << 6) & 0x10000);
    const next = ((rgba & 0xfffefefe) | bits) >>> 0;
    if (next === rgba) continue;
    data.setUint32(i, next, true);
    changed = true;
  }
  return changed;
}

export function perturbPixels(image: Pixels, seed: number, stride: number, width: number, height: number, x = 0, y = 0) {
  const { data } = image;
  if (Object.prototype.toString.call(data) !== '[object Uint8ClampedArray]') return false;
  if (!Number.isSafeInteger(stride) || stride < 1) return false;
  const top = Math.max(0, y);
  const bottom = Math.min(height, y + image.height);
  const left = Math.max(0, x);
  const right = Math.min(width, x + image.width);
  if (left >= right || top >= bottom) return false;
  if (data.byteLength < image.width * image.height * 4) return false;
  const pixels = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const basis = mix32(seed ^ mix32(width) ^ mix32(height + 0x9e3779b9));
  if (x === 0 && image.width === width) {
    return maskRange(pixels, basis, stride, top * width, bottom * width, -y * width);
  }
  let changed = false;
  for (let row = top; row < bottom; row++) {
    const offset = row * width;
    const delta = (row - y) * image.width - offset - x;
    if (maskRange(pixels, basis, stride, offset + left, offset + right, delta)) changed = true;
  }
  return changed;
}
