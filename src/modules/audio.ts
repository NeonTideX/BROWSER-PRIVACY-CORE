// SPDX-License-Identifier: GPL-3.0-or-later
import { mix32 } from '../core/seed.ts';
import type { Context } from '../core/types.ts';

export function installAudio({ win, seed, patch }: Context) {
  const Native = win.OfflineAudioContext ?? win.webkitOfflineAudioContext;
  if (!Native) return false;
  const processed = new WeakSet<AudioBuffer>();
  const { getChannelData } = win.AudioBuffer.prototype;

  function protect(buffer: AudioBuffer) {
    if (!buffer || processed.has(buffer)) return buffer;
    processed.add(buffer);
    const basis = mix32(seed() ^ buffer.length ^ buffer.sampleRate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = getChannelData.call(buffer, channel);
      const channelSeed = basis ^ mix32(channel);
      for (let i = 0; i < data.length; i += 64) {
        const sample = data[i];
        if (sample === 0 || !Number.isFinite(sample)) continue;
        data[i] = sample + (mix32(channelSeed ^ i) & 1 ? 1e-7 : -1e-7);
      }
    }
    return buffer;
  }

  patch.must(patch.method(Native.prototype, 'startRendering', (target, receiver, args) => {
    const pending = Reflect.apply(target, receiver, args) as Promise<AudioBuffer>;
    return pending.then(protect);
  }), 'OfflineAudioContext.startRendering');
  patch.wrapConstructor(Native, ['OfflineAudioContext', 'webkitOfflineAudioContext'], (target, args, newTarget) => {
    const context = Reflect.construct(target, args, newTarget) as OfflineAudioContext;
    // Register before page listeners. Promise and completion event share the buffer.
    context.addEventListener('complete', event => protect(event.renderedBuffer), { capture: true });
    return context;
  });
  return true;
}
