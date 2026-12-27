// SPDX-License-Identifier: GPL-3.0-or-later
import type { Context } from '../core/types.ts';

export function quantizeHardware(actual: number, cap: number) {
  if (!Number.isFinite(actual) || actual < 1) return actual;
  let bucket = 1;
  while (bucket * 2 <= Math.min(actual, cap)) bucket *= 2;
  return bucket;
}

export function installNavigator({ win, profile, patch }: Context) {
  const proto = win.Navigator?.prototype;
  if (!proto) return false;
  let active = false;
  const limits = {
    hardwareConcurrency: (actual: number) => quantizeHardware(actual, profile.hardwareCap),
    deviceMemory: (actual: number) => Number.isFinite(actual) && actual > 0 ? Math.min(actual, profile.memoryCap) : actual,
  };
  for (const [key, transform] of Object.entries(limits)) {
    if (!Object.hasOwn(proto, key)) continue;
    patch.must(patch.getter(proto, key, transform), key);
    active = true;
  }
  return active;
}

export function installBattery({ win, patch }: Context) {
  const proto = win.Navigator?.prototype;
  if (!proto || !Object.hasOwn(proto, 'getBattery')) return false;
  return patch.must(patch.replace(proto, 'getBattery', { value: undefined }), 'navigator.getBattery');
}

function filterResult<T>({ patch }: Context, api: object | undefined, method: string, filter: (values: T) => T) {
  if (!api) return false;
  const proto = Object.getPrototypeOf(api);
  if (!Object.hasOwn(proto, method)) return false;
  return patch.must(patch.method(proto, method, (target, receiver, args) => {
    const pending = Reflect.apply(target, receiver, args) as Promise<T>;
    return pending.then(filter);
  }), method);
}

export function installClientHints(context: Context) {
  const { win } = context;
  const nav = win.navigator as Navigator & { userAgentData?: object };
  return filterResult<Record<string, unknown>>(context, nav.userAgentData, 'getHighEntropyValues', values => {
    const result = new win.Object() as Record<string, unknown>;
    for (const key of ['brands', 'mobile', 'platform']) {
      if (Object.hasOwn(values, key)) result[key] = values[key];
    }
    return result;
  });
}

export function installMediaDevices(context: Context) {
  return filterResult<MediaDeviceInfo[]>(context, context.win.navigator.mediaDevices, 'enumerateDevices',
    devices => devices.filter(device => device.label !== ''));
}
