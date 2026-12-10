// SPDX-License-Identifier: GPL-3.0-or-later

export function installFrames(win, config, seed, patcher, install) {
  const document = win.document;
  const proto = win.HTMLIFrameElement?.prototype;
  const nativeWindow = proto && Object.getOwnPropertyDescriptor(proto, 'contentWindow')?.get;
  if (!nativeWindow || !win.MutationObserver) return false;

  function visit(frame) {
    try {
      const child = Reflect.apply(nativeWindow, frame, []);
      if (child) install(child);
    } catch { /* Cross-origin or discarded frame. */ }
  }
  function forEachFrame(node, handleFrame) {
    const type = node.nodeType;
    if ((type !== 1 && type !== 9 && type !== 11) || node.isConnected === false) return;
    if (node.localName === 'iframe') handleFrame(node);
    node.querySelectorAll?.('iframe').forEach(handleFrame);
  }

  patcher.must(patcher.getter(proto, 'contentWindow', child => {
    if (child) install(child);
    return child;
  }), 'iframe.contentWindow');
  patcher.must(patcher.getter(proto, 'contentDocument', child => {
    if (child?.defaultView) install(child.defaultView);
    return child;
  }), 'iframe.contentDocument');

  const observer = new win.MutationObserver(records => {
    const frames = new Set();
    const collect = frame => frames.add(frame);
    for (const record of records) {
      for (const node of record.addedNodes) forEachFrame(node, collect);
    }
    for (const frame of frames) visit(frame);
  });
  const onLoad = event => { if (event.target?.localName === 'iframe') visit(event.target); };
  try {
    observer.observe(document, { childList: true, subtree: true });
    document.addEventListener('load', onLoad, true);
    // The initial document query is already a static list of distinct frames.
    forEachFrame(document, visit);
  } catch (error) {
    observer.disconnect();
    document.removeEventListener('load', onLoad, true);
    throw error;
  }
  return true;
}
