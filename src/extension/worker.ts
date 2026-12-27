// SPDX-License-Identifier: GPL-3.0-or-later
import { applyCommand, readSettings, registration } from './settings.ts';
import type { Command, Settings } from './settings.ts';

async function configure(settings: Settings) {
  const script = registration(settings);
  const [existing] = await chrome.scripting.getRegisteredContentScripts({ ids: [script.id] });
  if (!existing) return chrome.scripting.registerContentScripts([script]);
  // Opening the popup normally needs no change to the browser's persisted registration.
  const unchanged = Object.entries(script).every(([key, value]) => {
    const saved = existing[key as keyof typeof existing];
    if (Array.isArray(value)) {
      const actual = Array.isArray(saved) ? saved : [];
      return actual.length === value.length && value.every(item => actual.includes(item));
    }
    return value === saved;
  });
  if (!unchanged) await chrome.scripting.updateContentScripts([script]);
}

async function handle(command: Command) {
  const current = readSettings((await chrome.storage.local.get('settings')).settings);
  const next = applyCommand(current, command);
  await configure(next);
  if (next !== current) {
    try { await chrome.storage.local.set({ settings: next }); }
    catch (error) {
      await configure(current);
      throw error;
    }
  }
  return next;
}

// Serialize startup, updates and edits from different browser windows. Each edit
// reads the last committed settings. A rejected operation cannot poison the queue.
let pending = Promise.resolve();
function enqueue(command: Command) {
  const task = pending.then(() => handle(command));
  pending = task.then(() => {}, () => {});
  return task;
}

function restore() {
  void enqueue({ action: 'read' }).catch(() => console.error('Privacy profile registration failed'));
}

chrome.runtime.onInstalled.addListener(restore);
chrome.runtime.onStartup.addListener(restore);
chrome.runtime.onMessage.addListener((command: Command, sender, reply) => {
  if (sender.url !== chrome.runtime.getURL('popup.html')) return false;
  enqueue(command).then(settings => reply({ ok: true, settings }), () => reply({ ok: false }));
  return true;
});
