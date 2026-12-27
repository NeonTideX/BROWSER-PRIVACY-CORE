// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readSettings, applyCommand, parseHost } from '../src/extension/settings.ts';
import { registrations, reconcile } from '../src/extension/registration.ts';
import { createController } from '../src/extension/controller.ts';

const pin = (host, mode) => ({ action: 'rule', host, mode });

test('creating and removing the first override never leaves the active host without a profile', async () => {
  const before = readSettings({});
  const after = applyCommand(before, pin('calls.example', 'hardened'));
  const scripts = new Map();
  const history = [];
  function record() {
    const covers = pattern => pattern === '*://calls.example/*' || pattern === 'https://*/*';
    const active = [...scripts.values()].filter(item =>
      item.matches.some(covers) && !item.excludeMatches.some(covers));
    assert.equal(active.length, 1);
    history.push(active[0].js[0]);
  }
  const set = async items => {
    for (const item of items) scripts.set(item.id, item);
    record();
  };
  const registry = {
    getRegisteredContentScripts: async () => [...scripts.values()],
    registerContentScripts: set,
    updateContentScripts: set,
    unregisterContentScripts: async ({ ids }) => {
      for (const id of ids) scripts.delete(id);
      record();
    },
  };
  for (const settings of [before, after, before]) await reconcile(registry, settings);
  assert.deepEqual(history, ['stable.js', 'stable.js', 'hardened.js', 'stable.js', 'stable.js']);
});

test('legacy pauses migrate without accepting paths, credentials or wildcard rules', () => {
  const state = readSettings({ excluded: ['one.example', 'one.example', '*', '*.example', 'bad/path', 'a@b', null] });
  assert.deepEqual(state, { profile: 'stable', rules: [{ host: 'one.example', mode: 'off' }] });
  assert.equal(parseHost(' BÜCHER.example '), 'xn--bcher-kva.example');
  assert.equal(parseHost('a.example:8080'), undefined);
  assert.throws(() => applyCommand(state, pin('*.example', 'stable')));
});

test('one default and at most one override cover disjoint host sets, even across default changes', () => {
  let state = readSettings({ excluded: ['video.example'] });
  state = applyCommand(state, pin('one.example', 'stable'));
  assert.equal(registrations(state).length, 1);
  state = applyCommand(state, { action: 'profile', profile: 'hardened' });
  const [main, alternate] = registrations(state);
  assert.deepEqual(main.js, ['hardened.js']);
  assert.deepEqual(main.excludeMatches, ['*://one.example/*', '*://video.example/*']);
  assert.deepEqual(alternate.matches, ['*://one.example/*']);
  assert.deepEqual(alternate.js, ['stable.js']);
  assert.equal(registrations(applyCommand(state, pin('one.example', 'default'))).length, 1);
});

test('failed registration or storage edits restore the prior plan, and queued edits survive', async () => {
  let saved = readSettings({});
  let failRegister = false;
  let failSave = false;
  const scripts = new Map();
  const registry = {
    getRegisteredContentScripts: async () => [...scripts.values()],
    unregisterContentScripts: async ({ ids }) => ids.forEach(id => scripts.delete(id)),
    updateContentScripts: async items => items.forEach(item => scripts.set(item.id, item)),
    registerContentScripts: async items => {
      if (failRegister) throw Error('registration');
      items.forEach(item => scripts.set(item.id, item));
    },
  };
  const submit = createController({
    load: async () => saved,
    save: async next => {
      if (failSave) throw Error('storage');
      saved = next;
    },
    configure: state => reconcile(registry, state),
  });
  await submit({ action: 'read' });
  failRegister = true;
  await assert.rejects(submit(pin('one.example', 'hardened')), /registration/);
  assert.deepEqual([...scripts.values()], registrations(saved));
  failRegister = false;
  failSave = true;
  await assert.rejects(submit(pin('one.example', 'hardened')), /storage/);
  assert.deepEqual([...scripts.values()], registrations(saved));
  failSave = false;
  await Promise.all([submit(pin('one.example', 'hardened')), submit(pin('two.example', 'off'))]);
  assert.equal(saved.rules.length, 2);
  assert.deepEqual([...scripts.values()], registrations(saved));
});
