// SPDX-License-Identifier: GPL-3.0-or-later
import { hostname } from './settings.ts';
import type { Command, Reply, Settings } from './settings.ts';

const controls = document.querySelector('fieldset')!;
const stable = document.querySelector<HTMLInputElement>('#stable')!;
const hardened = document.querySelector<HTMLInputElement>('#hardened')!;
const toggle = document.querySelector<HTMLInputElement>('#toggle')!;
const list = document.querySelector('#hosts')!;
const reload = document.querySelector<HTMLButtonElement>('#reload')!;
const status = document.querySelector<HTMLElement>('#notice')!;
let host: string | undefined;
let tabId: number | undefined;
let settings: Settings | undefined;

function notice(message: string, error = false) {
  status.textContent = message;
  status.classList.toggle('error', error);
}

function render(value: Settings) {
  stable.checked = value.profile === 'stable';
  hardened.checked = !stable.checked;
  document.querySelector('#description')!.textContent = stable.checked
    ? 'Masks canvas exports and GPU details. Keeps calls and offline audio unchanged.'
    : 'Also restricts readback, device data and offline audio. Calls need a TURN relay.';
  toggle.disabled = !host;
  toggle.checked = !!host && !value.excluded.includes(host);
  document.querySelector('#site')!.textContent = host ?? 'Site controls unavailable';
  document.querySelector('#scope')!.textContent = !host ? 'Open an HTTP or HTTPS page'
    : toggle.checked ? 'Enabled on this host' : 'Paused on this host';
  document.querySelector('#count')!.textContent = String(value.excluded.length);
  document.querySelector('details')!.hidden = !value.excluded.length;
  list.replaceChildren();
  for (const name of value.excluded) {
    const row = document.createElement('li');
    const label = document.createElement('bdi');
    label.textContent = name;
    const button = document.createElement('button');
    button.textContent = 'Resume';
    button.setAttribute('aria-label', `Resume on ${name}`);
    button.addEventListener('click', () => send({ action: 'host', host: name, enabled: true }));
    row.append(label, button);
    list.append(row);
  }
}

async function send(command: Command) {
  controls.disabled = true;
  try {
    const result = await chrome.runtime.sendMessage<Command, Reply>(command);
    if (!result?.ok) throw new Error();
    settings = result.settings;
    render(settings);
    notice(command.action === 'read' ? 'Changes apply on the next page load.' : 'Saved locally. Reload affected tabs.');
  } catch {
    if (settings) render(settings);
    notice('Could not apply settings. Reopen this panel to retry.', true);
  } finally {
    controls.disabled = !settings;
  }
}

stable.addEventListener('change', () => send({ action: 'profile', profile: 'stable' }));
hardened.addEventListener('change', () => send({ action: 'profile', profile: 'hardened' }));
toggle.addEventListener('change', () => {
  if (host) void send({ action: 'host', host, enabled: toggle.checked });
});

reload.addEventListener('click', async () => {
  if (!tabId || !host) return;
  try {
    const tab = await chrome.tabs.get(tabId);
    if (hostname(tab.url) !== host) throw new Error();
    await chrome.tabs.reload(tabId);
    window.close();
  } catch { notice('Tab changed. Reopen this panel.', true); }
});

async function start() {
  document.querySelector('#version')!.textContent = chrome.runtime.getManifest().version;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
  tabId = tab?.id;
  host = hostname(tab?.url);
  reload.hidden = !host;
  await send({ action: 'read' });
}

void start();
