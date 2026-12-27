// SPDX-License-Identifier: GPL-3.0-or-later
import type { Context } from '../core/types.ts';

export function forceRelay(configuration: unknown) {
  if (configuration == null) return { iceTransportPolicy: 'relay' };
  if (typeof configuration !== 'object' && typeof configuration !== 'function') return configuration;
  // A separate target also supports frozen dictionaries and inherited accessors.
  return new Proxy(Object.create(null) as object, {
    get: (_, key) => key === 'iceTransportPolicy' ? 'relay' : Reflect.get(configuration, key, configuration),
  });
}

export function installWebRTC({ win, patch }: Context) {
  const Native = win.RTCPeerConnection ?? win.webkitRTCPeerConnection;
  if (!Native) return false;
  patch.wrapConstructor(Native, ['RTCPeerConnection', 'webkitRTCPeerConnection'], (target, args, newTarget) => {
    args[0] = forceRelay(args[0]);
    return Reflect.construct(target, args, newTarget);
  });
  return patch.must(patch.method(Native.prototype, 'setConfiguration', (target, receiver, args) => {
    if (args.length) args[0] = forceRelay(args[0]);
    return Reflect.apply(target, receiver, args);
  }), 'RTCPeerConnection.setConfiguration');
}
