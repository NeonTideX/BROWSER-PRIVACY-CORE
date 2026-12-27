// SPDX-License-Identifier: GPL-3.0-or-later
import { hostname, parseHost } from './settings.ts';
import type { Choice, Command, Mode, Reply, Settings } from './settings.ts';
import type { ProfileId } from '../profiles.ts';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const controls = document.querySelector('fieldset')!;
const choices = document.querySelectorAll<HTMLInputElement>('input[name=mode]');
const profile = byId<HTMLSelectElement>('profile');
const query = byId<HTMLInputElement>('query');
const modeSelect = byId<HTMLSelectElement>('new-mode');
const reload = byId('reload');
const label = { stable: 'Stable', hardened: 'Hardened', off: 'Paused' };
let host: string | undefined;
let tabId: number | undefined;
let settings: Settings | undefined;

function notice(message: string, error = false) {
  byId('notice').textContent = message;
  byId('notice').classList.toggle('error', error);
}

function showRules() {
  if (!settings || byId('editor').hidden) return;
  const filter = query.value.trim().toLowerCase();
  const rows = document.createDocumentFragment();
  for (const rule of settings.rules) {
    if (!rule.host.includes(filter)) continue;
    const row = document.createElement('li');
    const name = document.createElement('bdi');
    name.textContent = rule.host;
    const select = modeSelect.cloneNode(true) as HTMLSelectElement;
    select.removeAttribute('id');
    select.setAttribute('aria-label', `Profile for ${rule.host}`);
    select.value = rule.mode;
    select.addEventListener('change', () => send({ action: 'rule', host: rule.host, mode: select.value as Mode }));
    const remove = document.createElement('button');
    remove.setAttribute('aria-label', `Remove rule for ${rule.host}`);
    remove.textContent = '×';
    remove.addEventListener('click', () => send({ action: 'rule', host: rule.host, mode: 'default' }));
    row.append(name, select, remove);
    rows.append(row);
  }
  byId('empty').hidden = !!rows.childElementCount;
  byId('empty').textContent = filter ? 'No matching rules.' : 'No saved rules.';
  byId('rules').replaceChildren(rows);
}

function render(value: Settings) {
  profile.value = value.profile;
  const choice = value.rules.find(rule => rule.host === host)?.mode ?? 'default';
  const effective = choice === 'default' ? value.profile : choice;
  byId('site').textContent = host ?? 'Site controls unavailable';
  byId('scope').textContent = host ? 'THIS HOST' : 'OPEN AN HTTP OR HTTPS PAGE';
  byId('effective').textContent = host ? `Next load · ${label[effective]}` : '';
  byId('effective').classList.toggle('paused', effective === 'off');
  byId('choices').hidden = !host;
  for (const radio of choices) radio.checked = radio.value === choice;
  byId('count').textContent = String(value.rules.length);
  byId('description').textContent = value.profile === 'stable'
    ? 'Masks canvas exports and GPU details. Keeps calls and offline audio unchanged.'
    : 'Also restricts readback, device data and offline audio. Calls need a TURN relay.';
  showRules();
}

async function send(command: Command) {
  controls.disabled = true;
  try {
    const result = await chrome.runtime.sendMessage<Command, Reply>(command);
    if (!result?.ok) throw new Error();
    settings = result.settings;
    render(settings);
    notice(command.action === 'read' ? 'Changes apply on the next page load.' : 'Saved locally. Reload affected tabs.');
    return true;
  } catch {
    if (settings) render(settings);
    notice('Could not apply settings. Reopen this panel to retry.', true);
    return false;
  } finally { controls.disabled = !settings; }
}

function edit(open: boolean) {
  byId('dashboard').hidden = open;
  byId('editor').hidden = !open;
  query.value = '';
  showRules();
  (open ? query : byId('manage')).focus();
}

byId('manage').onclick = () => edit(true);
byId('back').onclick = () => edit(false);
query.oninput = showRules;
byId('add').onsubmit = async event => {
  event.preventDefault();
  const name = parseHost(query.value);
  if (!name) return notice('Enter a hostname without a scheme, port or path.', true);
  if (await send({ action: 'rule', host: name, mode: modeSelect.value as Mode })) {
    query.value = '';
    showRules();
  }
};
profile.onchange = () => { void send({ action: 'profile', profile: profile.value as ProfileId }); };
for (const radio of choices) radio.onchange = () => {
  if (host) void send({ action: 'rule', host, mode: radio.value as Choice });
};

reload.onclick = async () => {
  if (tabId === undefined || !host) return;
  try {
    const tab = await chrome.tabs.get(tabId);
    if (hostname(tab.url) !== host) throw new Error();
    await chrome.tabs.reload(tabId);
    window.close();
  } catch { notice('Tab changed. Reopen this panel.', true); }
};

async function start() {
  byId('version').textContent = chrome.runtime.getManifest().version;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
  tabId = tab?.id;
  host = hostname(tab?.url);
  reload.hidden = !host;
  await send({ action: 'read' });
}

void start();
