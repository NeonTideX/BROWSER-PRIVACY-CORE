// SPDX-License-Identifier: GPL-3.0-or-later
import { applyCommand, readSettings } from './settings.ts';
import type { Command, Settings } from './settings.ts';

interface Backend {
  load(): Promise<unknown>;
  configure(settings: Settings): Promise<void>;
  save(settings: Settings): Promise<void>;
}

export function createController(backend: Backend) {
  async function handle(command: Command) {
    const current = readSettings(await backend.load());
    const next = applyCommand(current, command);
    try {
      await backend.configure(next);
      if (next !== current) await backend.save(next);
      return next;
    } catch (error) {
      // Registration can fail halfway through a multi-call change. Reconcile
      // against actual browser state even when persistence was never attempted.
      if (next !== current) await backend.configure(current);
      throw error;
    }
  }

  let pending = Promise.resolve();
  return (command: Command) => {
    const task = pending.then(() => handle(command));
    pending = task.then(() => {}, () => {});
    return task;
  };
}
