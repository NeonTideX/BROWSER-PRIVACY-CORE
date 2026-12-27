// SPDX-License-Identifier: GPL-3.0-or-later
import type { Context } from '../core/types.ts';

export function installFrames({ win, patch, install }: Context) {
  const { document } = win;
  const proto = win.HTMLIFrameElement?.prototype;
  const getWindow = proto && Object.getOwnPropertyDescriptor(proto, 'contentWindow')?.get;
  if (!getWindow || !win.MutationObserver) return false;

  patch.must(patch.getter<Window | null>(proto, 'contentWindow', child => {
    if (child) install(child);
    return child;
  }), 'iframe.contentWindow');
  patch.must(patch.getter<Document | null>(proto, 'contentDocument', child => {
    if (child?.defaultView) install(child.defaultView);
    return child;
  }), 'iframe.contentDocument');

  // Inspect the window's direct child contexts, regardless of DOM subtree size.
  // Getter and load paths cover navigation where the child count stays constant.
  let previous = 0;
  function refresh(records: MutationRecord[]) {
    const count = win.length;
    const unchanged = count === previous;
    previous = count;
    if (!count) return;
    if (unchanged && !records.some(record => record.removedNodes.length)) return;
    for (let index = 0; index < count; index++) {
      try {
        const child = win[index];
        if (child) install(child);
      } catch { /* One discarded frame must not interrupt its siblings. */ }
    }
  }

  const onLoad = (event: Event) => {
    if (!(event.target instanceof win.HTMLIFrameElement)) return;
    try {
      const child = getWindow.call(event.target);
      if (child) install(child);
    } catch { /* The frame may have been discarded during load. */ }
  };
  const observer = new win.MutationObserver(refresh);
  observer.observe(document, { childList: true, subtree: true });
  patch.onRollback(() => observer.disconnect());
  document.addEventListener('load', onLoad, true);
  patch.onRollback(() => document.removeEventListener('load', onLoad, true));
  refresh([]);
  return true;
}
