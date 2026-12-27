// SPDX-License-Identifier: GPL-3.0-or-later
import type { Context } from '../core/types.ts';

export function installFrames({ win, patch, install }: Context) {
  const { document } = win;
  const proto = win.HTMLIFrameElement?.prototype;
  const nativeWindow = proto && Object.getOwnPropertyDescriptor(proto, 'contentWindow')?.get;
  if (!nativeWindow || !win.MutationObserver) return false;

  function visit(frame: HTMLIFrameElement) {
    try {
      const child = nativeWindow!.call(frame);
      if (child) install(child);
    } catch { /* Discarded or inaccessible frame. */ }
  }

  patch.must(patch.getter<Window | null>(proto, 'contentWindow', child => {
    if (child) install(child);
    return child;
  }), 'iframe.contentWindow');
  patch.must(patch.getter<Document | null>(proto, 'contentDocument', child => {
    if (child?.defaultView) install(child.defaultView);
    return child;
  }), 'iframe.contentDocument');

  const observer = new win.MutationObserver(records => {
    if (!win.length) return;
    const frames = new Set<HTMLIFrameElement>();
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof win.Element) || !node.isConnected) continue;
        if (node instanceof win.HTMLIFrameElement) frames.add(node);
        else if (node.childElementCount) {
          for (const frame of node.querySelectorAll('iframe')) frames.add(frame);
        }
      }
    }
    frames.forEach(visit);
  });
  const onLoad = (event: Event) => {
    if (event.target instanceof win.HTMLIFrameElement) visit(event.target);
  };
  observer.observe(document, { childList: true, subtree: true });
  patch.onRollback(() => observer.disconnect());
  document.addEventListener('load', onLoad, true);
  patch.onRollback(() => document.removeEventListener('load', onLoad, true));
  if (win.length) document.querySelectorAll('iframe').forEach(visit);
  return true;
}
