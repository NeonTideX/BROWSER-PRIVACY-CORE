// SPDX-License-Identifier: GPL-3.0-or-later
import { mix32 } from './seed.ts';

type Pixels = Pick<ImageData, 'data' | 'width' | 'height'>;

// One candidate per absolute-coordinate block, independent of the requested crop.
function maskRange(data: Uint8ClampedArray, seed: number, stride: number, start: number, end: number, delta: number) {
  let changed = false;
  const last = Math.floor((end - 1) / stride);
  for (let block = Math.floor(start / stride); block <= last; block++) {
    const value = mix32(seed ^ mix32(block));
    const pixel = block * stride + value % stride;
    if (pixel < start || pixel >= end) continue;
    const i = (pixel + delta) * 4;
    if (data[i + 3] !== 255) continue;
    const r = (data[i] & 254) | ((value >>> 8) & 1);
    const g = (data[i + 1] & 254) | ((value >>> 9) & 1);
    const b = (data[i + 2] & 254) | ((value >>> 10) & 1);
    if (r === data[i] && g === data[i + 1] && b === data[i + 2]) continue;
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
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
  const basis = mix32(seed ^ mix32(width) ^ mix32(height + 0x9e3779b9));
  if (x === 0 && image.width === width) {
    return maskRange(data, basis, stride, top * width, bottom * width, -y * width);
  }
  let changed = false;
  for (let row = top; row < bottom; row++) {
    const offset = row * width;
    const delta = (row - y) * image.width - offset - x;
    if (maskRange(data, basis, stride, offset + left, offset + right, delta)) changed = true;
  }
  return changed;
}
