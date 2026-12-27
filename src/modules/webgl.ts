// SPDX-License-Identifier: GPL-3.0-or-later
import type { Context } from '../core/types.ts';
import type { Hook } from '../core/patcher.ts';

const maskParameter: Hook = (target, receiver, args) => {
  const input = args[0];
  let parameter = 0;
  if (typeof input === 'number') parameter = input;
  else if (args.length) {
    // Defer coercion to native receiver validation for strings and exotic arguments.
    args[0] = { valueOf() { return parameter = +(input as number); } };
  }
  const value = Reflect.apply(target, receiver, args);
  const id = parameter >>> 0;
  return (id === 0x9245 || id === 0x9246) && typeof value === 'string' ? 'WebGL' : value;
};

export function installWebGL({ win, profile, patch }: Context) {
  let active = false;
  for (const proto of new Set([win.WebGLRenderingContext?.prototype, win.WebGL2RenderingContext?.prototype])) {
    if (!proto) continue;
    patch.must(patch.method(proto, 'getParameter', maskParameter), 'WebGL.getParameter');
    active = true;
    if (profile.id !== 'hardened') continue;
    patch.must(patch.method(proto, 'getExtension', (target, receiver, args) => {
      const ext = Reflect.apply(target, receiver, args);
      if (ext && typeof ext === 'object' && 'UNMASKED_VENDOR_WEBGL' in ext && 'UNMASKED_RENDERER_WEBGL' in ext) return null;
      return ext;
    }), 'WebGL.getExtension');
    patch.must(patch.method(proto, 'getSupportedExtensions', (target, receiver, args) => {
      const list = Reflect.apply(target, receiver, args) as string[] | null;
      return list?.filter(name => name.toLowerCase() !== 'webgl_debug_renderer_info') ?? null;
    }), 'WebGL.getSupportedExtensions');
  }
  return active;
}
