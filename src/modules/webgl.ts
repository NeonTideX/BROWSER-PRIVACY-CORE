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

function install(context: Context, proto?: WebGLRenderingContext | WebGL2RenderingContext) {
  if (!proto) return false;
  const { patch, profile } = context;
  patch.requireMethod(proto, 'getParameter', maskParameter);
  if (profile.id !== 'hardened') return true;
  patch.requireMethod(proto, 'getExtension', (target, receiver, args) => {
    const ext = Reflect.apply(target, receiver, args);
    if (!ext || typeof ext !== 'object') return ext;
    if ('UNMASKED_VENDOR_WEBGL' in ext && 'UNMASKED_RENDERER_WEBGL' in ext) return null;
    try {
      const DebugInfo = Reflect.get(context.win, 'WebGLDebugRendererInfo');
      if (typeof DebugInfo === 'function' && ext instanceof DebugInfo) return null;
    } catch { /* Optional interface unavailable. Keep the native result. */ }
    return ext;
  });
  return patch.requireMethod(proto, 'getSupportedExtensions', (target, receiver, args) => {
    const list = Reflect.apply(target, receiver, args) as string[] | null;
    return list?.filter(name => name.toLowerCase() !== 'webgl_debug_renderer_info') ?? null;
  });
}

export function installWebGL(context: Context) {
  return install(context, context.win.WebGLRenderingContext?.prototype);
}

export function installWebGL2(context: Context) {
  const { win } = context;
  const proto = win.WebGL2RenderingContext?.prototype;
  return proto !== win.WebGLRenderingContext?.prototype && install(context, proto);
}
