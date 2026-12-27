// SPDX-License-Identifier: GPL-3.0-or-later
import { createController } from './controller.ts';
import { reconcile } from './registration.ts';
import type { Command, Reply } from './settings.ts';

const enqueue = createController({
  load: async () => (await chrome.storage.local.get('settings')).settings,
  save: settings => chrome.storage.local.set({ settings }),
  configure: settings => reconcile(chrome.scripting, settings),
});

function restore() {
  void enqueue({ action: 'read' }).catch(() => console.error('Privacy profile registration failed'));
}

chrome.runtime.onInstalled.addListener(restore);
chrome.runtime.onStartup.addListener(restore);
chrome.runtime.onMessage.addListener((command: Command, sender, reply: (value: Reply) => void) => {
  if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL('popup.html')) return false;
  enqueue(command).then(settings => reply({ ok: true, settings }), () => reply({ ok: false }));
  return true;
});
