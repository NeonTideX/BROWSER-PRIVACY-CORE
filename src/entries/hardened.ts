// SPDX-License-Identifier: GPL-3.0-or-later
import { hardened } from '../profiles.ts';
import { installPrivacyCore } from '../runtime.ts';
import { installReadback, installOffscreenReadback } from '../modules/readback.ts';
import { installAudio } from '../modules/audio.ts';
import { installBattery, installClientHints, installMediaDevices } from '../modules/navigator.ts';
import { installWebRTC } from '../modules/webrtc.ts';

declare const __BPC_VERSION__: string;
installPrivacyCore(window, hardened, __BPC_VERSION__, {
  canvasReadback: installReadback,
  offscreenReadback: installOffscreenReadback,
  battery: installBattery,
  clientHints: installClientHints,
  mediaDevices: installMediaDevices,
  webrtc: installWebRTC,
  offlineAudio: installAudio,
});
