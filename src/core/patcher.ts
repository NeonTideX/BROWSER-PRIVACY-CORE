// SPDX-License-Identifier: GPL-3.0-or-later
import type { Realm } from './types.ts';

// The dynamic Web IDL boundary is confined to descriptors and proxy invocation.
export type Hook = (target: (...args: unknown[]) => unknown, receiver: unknown, args: unknown[]) => unknown;
type Undo = () => void;

export function createPatcher(win: Realm) {
  let journal: Undo[] | undefined;

  function transaction(install: () => boolean): boolean {
    const parent = journal;
    const changes = journal = parent ?? [];
    const checkpoint = changes.length;
    let committed = false;
    try {
      committed = install();
      return committed;
    } finally {
      journal = parent;
      if (!committed) {
        // A locked descriptor must not strand unrelated changes later in the undo list.
        let failed = false;
        while (changes.length > checkpoint) {
          try { changes.pop()!(); } catch { failed = true; }
        }
        if (failed) throw new win.Error('Incomplete module rollback');
      }
    }
  }

  function onRollback(undo: Undo) {
    journal?.push(undo);
  }

  function replace(owner: object, key: string, descriptor: PropertyDescriptor) {
    const before = Object.getOwnPropertyDescriptor(owner, key);
    if (!before || (!before.configurable && !before.writable)) return false;
    // DefineProperty retains omitted flags and handles switching descriptor kinds.
    Object.defineProperty(owner, key, descriptor);
    onRollback(() => Object.defineProperty(owner, key, before));
    return true;
  }

  function method(owner: object, key: string, apply: Hook) {
    const fn = Object.getOwnPropertyDescriptor(owner, key)?.value;
    if (typeof fn !== 'function') return false;
    return replace(owner, key, { value: new win.Proxy(fn, { apply }) });
  }

  function getter<T>(owner: object, key: string, transform: (value: T) => T) {
    const get = Object.getOwnPropertyDescriptor(owner, key)?.get;
    if (!get) return false;
    return replace(owner, key, {
      get: new win.Proxy(get, {
        apply: (target, receiver, args) => transform(Reflect.apply(target, receiver, args)),
      }),
    });
  }

  function must(ok: boolean, name: string) {
    if (!ok) throw new win.Error(`Cannot patch ${name}: API absent or locked`);
    return true;
  }

  function wrapConstructor<T extends new (...args: never[]) => object>(
    original: T, names: readonly (keyof Realm & string)[], construct: NonNullable<ProxyHandler<T>['construct']>,
  ) {
    const proxy = new win.Proxy(original, { construct });
    for (const name of names) {
      if (win[name] === original) must(replace(win, name, { value: proxy }), name);
    }
    must(replace(original.prototype, 'constructor', { value: proxy }), 'prototype.constructor');
  }

  return { replace, method, getter, must, transaction, onRollback, wrapConstructor };
}

export type Patcher = ReturnType<typeof createPatcher>;
