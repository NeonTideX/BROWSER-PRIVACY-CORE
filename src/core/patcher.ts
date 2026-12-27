// SPDX-License-Identifier: GPL-3.0-or-later
import type { InstallResult, Realm } from './types.ts';

export type Hook = (target: (...args: unknown[]) => unknown, receiver: unknown, args: unknown[]) => unknown;
type Undo = () => void;

export class RollbackError extends Error {}

export function createPatcher(win: Realm) {
  let journal: Undo[] | undefined;

  function transaction(install: () => InstallResult): InstallResult {
    const parent = journal;
    const changes = parent ?? [];
    const checkpoint = changes.length;
    journal = changes;
    let committed = false;
    try {
      const result = install();
      committed = Boolean(result);
      return result;
    } finally {
      journal = parent;
      if (!committed) {
        let failed = false;
        while (changes.length > checkpoint) {
          try { changes.pop()!(); } catch { failed = true; }
        }
        if (failed) throw new RollbackError('Incomplete module rollback');
      }
    }
  }

  function onRollback(undo: Undo) {
    journal?.push(undo);
  }

  function replace(owner: object, key: string, descriptor: PropertyDescriptor,
                   before = Object.getOwnPropertyDescriptor(owner, key)) {
    if (!before || (!before.configurable && !before.writable)) return false;
    if (!Reflect.defineProperty(owner, key, descriptor)) return false;
    if (journal) journal.push(() => Object.defineProperty(owner, key, before));
    return true;
  }

  function method(owner: object, key: string, apply: Hook) {
    const before = Object.getOwnPropertyDescriptor(owner, key);
    if (typeof before?.value !== 'function') return false;
    return replace(owner, key, { value: new win.Proxy(before.value, { apply }) }, before);
  }

  function getter<T>(owner: object, key: string, transform: (value: T) => T) {
    const before = Object.getOwnPropertyDescriptor(owner, key);
    if (!before?.get) return false;
    const get = new win.Proxy(before.get, {
      apply: (target, receiver, args) => transform(Reflect.apply(target, receiver, args)),
    });
    return replace(owner, key, { get }, before);
  }

  function must(ok: boolean, name: string) {
    if (!ok) throw new win.Error(`Cannot patch ${name}: API absent or locked`);
    return true;
  }

  const requireMethod = (owner: object, key: string, apply: Hook) => must(method(owner, key, apply), key);

  // Let the browser validate the receiver, throw synchronous errors and allocate
  // its own promise. Filtering only runs on a fulfilled result in the target realm.
  function mapResult<T>(owner: object, key: string, transform: (value: T) => T) {
    return requireMethod(owner, key, (target, receiver, args) => {
      const result = Reflect.apply(target, receiver, args) as Promise<T>;
      return result.then(transform);
    });
  }

  function wrapConstructor<T extends new (...args: never[]) => object>(
    original: T, names: readonly (keyof Realm & string)[], construct: NonNullable<ProxyHandler<T>['construct']>,
  ): InstallResult {
    const proxy = new win.Proxy(original, { construct });
    const primary = names.find(name => win[name] === original);
    if (!primary) throw new win.Error('Missing constructor binding');
    must(replace(win, primary, { value: proxy }), primary);

    // Keep the main entry point usable when only a secondary reference is locked.
    // All successful changes still belong to the enclosing module transaction.
    let result: InstallResult = true;
    for (const name of names) {
      if (name === primary) continue;
      try {
        if (win[name] === original && !replace(win, name, { value: proxy })) result = 'constructor-locked';
      } catch { result = 'constructor-locked'; }
    }
    try {
      if (!replace(original.prototype, 'constructor', { value: proxy })) result = 'constructor-locked';
    } catch { result = 'constructor-locked'; }
    return result;
  }

  return { replace, method, requireMethod, mapResult, getter, must, transaction, onRollback, wrapConstructor };
}

export type Patcher = ReturnType<typeof createPatcher>;
