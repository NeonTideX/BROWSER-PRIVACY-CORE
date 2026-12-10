// SPDX-License-Identifier: GPL-3.0-or-later
import { quantizeHardware } from '../core.js';

export function installNavigator(win, config, seed, patcher) {
  const proto = win.Navigator?.prototype;
  if (!proto) return false;
  let installed = false;
  for (const [key, transform] of [
    ['hardwareConcurrency', actual => quantizeHardware(actual, config.hardwareCap)],
    ['deviceMemory', actual => Number.isFinite(actual) && actual > 0 ? Math.min(actual, config.memoryCap) : actual],
  ]) {
    if (!Object.hasOwn(proto, key)) continue;
    patcher.must(patcher.getter(proto, key, transform), `navigator.${key}`);
    installed = true;
  }
  return installed;
}

export function installBattery(win, config, seed, patcher) {
  if (!config.battery) return false;
  const proto = win.Navigator?.prototype;
  if (!proto || !Object.hasOwn(proto, 'getBattery')) return false;
  return patcher.must(patcher.replace(proto, 'getBattery', { value: undefined }), 'navigator.getBattery');
}

function filterNavigatorResult(win, patcher, property, method, filter) {
  if (!win.navigator[property]) return false;
  const proto = Object.getPrototypeOf(win.navigator[property]);
  if (!Object.hasOwn(proto, method)) return false;
  return patcher.must(patcher.method(proto, method, (target, receiver, args) =>
    Reflect.apply(target, receiver, args).then(filter)), `${property}.${method}`);
}

export function installClientHints(win, config, seed, patcher) {
  if (!config.clientHints) return false;
  return filterNavigatorResult(win, patcher, 'userAgentData', 'getHighEntropyValues', values => {
    const result = new win.Object();
    for (const key of ['brands', 'mobile', 'platform']) {
      if (Object.hasOwn(values, key)) result[key] = values[key];
    }
    return result;
  });
}

export function installMediaDevices(win, config, seed, patcher) {
  if (!config.mediaDevices) return false;
  return filterNavigatorResult(win, patcher, 'mediaDevices', 'enumerateDevices',
    devices => devices.filter(device => device.label !== ''));
}
