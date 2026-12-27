// SPDX-License-Identifier: GPL-3.0-or-later

export type ProfileId = 'stable' | 'hardened';

export interface Profile {
  readonly id: ProfileId;
  readonly canvasStride: number;
  readonly maxCanvasPixels: number;
  readonly hardwareCap: number;
  readonly memoryCap: number;
}

// Entry points import just one policy. Hardened-only installers live outside the shared runtime.
export const stable = /* @__PURE__ */ Object.freeze({
  id: 'stable', canvasStride: 3072, maxCanvasPixels: 4_194_304, hardwareCap: 8, memoryCap: 8,
} as const satisfies Profile);

export const hardened = /* @__PURE__ */ Object.freeze({
  id: 'hardened', canvasStride: 128, maxCanvasPixels: 8_388_608, hardwareCap: 4, memoryCap: 4,
} as const satisfies Profile);
