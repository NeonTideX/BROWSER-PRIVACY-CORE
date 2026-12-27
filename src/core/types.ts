// SPDX-License-Identifier: GPL-3.0-or-later
import type { Profile } from '../profiles.ts';
import type { Patcher } from './patcher.ts';

export type Realm = Window & typeof globalThis & {
  webkitRTCPeerConnection?: typeof RTCPeerConnection;
  webkitOfflineAudioContext?: typeof OfflineAudioContext;
};

export interface Context {
  readonly win: Realm;
  readonly profile: Profile;
  readonly patch: Patcher;
  readonly seed: () => number;
  readonly install: (child: Window) => void;
}

export type Installer = (context: Context) => boolean;
export type State = 'enabled' | 'inactive' | 'unavailable';
export const restricted = [
  'battery', 'clientHints', 'mediaDevices', 'webrtc', 'offlineAudio', 'canvasReadback', 'offscreenReadback',
] as const;
export type Restricted = Record<typeof restricted[number], Installer>;
export type Reason = 'disabled' | 'missing' | 'patch-failed' | 'rollback-failed';
