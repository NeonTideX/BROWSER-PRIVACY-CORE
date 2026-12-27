// SPDX-License-Identifier: GPL-3.0-or-later
import type { Context } from '../core/types.ts';

export function quantizeHardware(actual: number, cap: number) {
  if (!Number.isFinite(actual) || actual < 1) return actual;
  let bucket = 1;
  while (bucket * 2 <= Math.min(actual, cap)) bucket *= 2;
  return bucket;
}

function report({ win, patch }: Context, key: string, transform: (value: number) => number) {
  const proto = win.Navigator?.prototype;
  if (!proto || !Object.hasOwn(proto, key)) return false;
  return patch.must(patch.getter(proto, key, transform), key);
}

export function installNavigator(context: Context) {
  const { hardwareCap } = context.profile;
  return report(context, 'hardwareConcurrency', actual => quantizeHardware(actual, hardwareCap));
}

export function installMemory(context: Context) {
  const { memoryCap } = context.profile;
  return report(context, 'deviceMemory', value => Number.isFinite(value) && value > 0 ? Math.min(value, memoryCap) : value);
}

export function installBattery({ win, patch }: Context) {
  const proto = win.Navigator?.prototype;
  if (!proto || !Object.hasOwn(proto, 'getBattery')) return false;
  return patch.must(patch.replace(proto, 'getBattery', { value: undefined }), 'navigator.getBattery');
}

function filterResult<T>({ patch }: Context, api: object | undefined, method: string, filter: (values: T) => T) {
  const proto = api && Object.getPrototypeOf(api);
  if (!proto || !Object.hasOwn(proto, method)) return false;
  return patch.mapResult(proto, method, filter);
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
