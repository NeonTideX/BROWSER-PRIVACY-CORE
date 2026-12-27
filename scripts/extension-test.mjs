// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { root } from './build.mjs';

const directory = join(root, 'dist', 'chromium');
const server = createServer((_, response) => {
  response.writeHead(200, { 'Content-Type': 'text/html' });
  response.end(`<!doctype html><title>Local fixture</title><script>
    window.initial = window[Symbol.for('BrowserPrivacyCore')]?.profile ?? 'off';
  </script>`);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let context;
try {
  context = await chromium.launchPersistentContext('', {
    headless: true,
    ...(process.env.BROWSER_EXECUTABLE_PATH ? { executablePath: process.env.BROWSER_EXECUTABLE_PATH } : { channel: 'chromium' }),
    args: [`--disable-extensions-except=${directory}`, `--load-extension=${directory}`],
  });
  context.setDefaultTimeout(7500);
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const popup = await context.newPage();
  const site = await context.newPage();
  await site.goto(`http://127.0.0.1:${server.address().port}/`);
  // Load the real popup as a background extension page while the fixture is active.
  await site.bringToFront();
  await popup.goto(new URL('/popup.html', worker.url()).href);
  await popup.waitForSelector('fieldset:enabled');
  assert.equal(await popup.locator('#site').textContent(), '127.0.0.1');
  async function check(profile) {
    await popup.waitForSelector('fieldset:enabled');
    assert.equal(await popup.locator('#notice.error').count(), 0);
    await site.reload();
    assert.equal(await site.evaluate(() => window.initial), profile);
    if (profile !== 'off') {
      const result = await site.evaluate(() => {
        const { modules } = window[Symbol.for('BrowserPrivacyCore')];
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const first = canvas.toDataURL();
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        return { modules, repeatable: first === canvas.toDataURL(), changed: pixels.some(byte => byte !== 255) };
      });
      assert.equal(result.modules.canvas, 'enabled');
      assert.ok(!Object.values(result.modules).includes('unavailable'), JSON.stringify(result.modules));
      assert.ok(result.repeatable);
      assert.equal(result.changed, profile === 'hardened');
    }
  }
  await check('stable');
  if (process.env.POPUP_PREVIEW) await popup.locator('body').screenshot({ path: process.env.POPUP_PREVIEW });
  await popup.locator('#hardened').check();
  await check('hardened');
  await popup.locator('#toggle').uncheck();
  await check('off');
  await popup.locator('summary').click();
  await popup.getByRole('button', { name: 'Resume on 127.0.0.1' }).click();
  await check('hardened');
  console.log(`Chromium engine ${context.browser().version()} passed Stable, Hardened, pause and resume.`);
} finally {
  await context?.close();
  await new Promise(resolve => server.close(resolve));
}
