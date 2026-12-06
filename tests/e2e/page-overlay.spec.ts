import { test, expect, chromium, type BrowserContext, type Frame, type Page } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromiumOptions, headedChromiumArgs, requireHeadedDisplay } from './platform';

const fixture = (title: string) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;font:16px/1.5 system-ui;background:#f8fafc;color:#0f172a}main{padding:24px}section{height:900px;border-bottom:1px solid #cbd5e1}</style>
<main><h1>${title}</h1><a id="next" href="/next">Next page</a><input id="name" aria-label="Name"><section>One</section><section>Two</section><section>Three</section></main>`;

let server: Server;
let base = '';
let profile = '';
let context: BrowserContext;
let extensionId = '';

test.beforeAll(async () => {
  requireHeadedDisplay();
  server = createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // The site forbids framing; the overlay exception must still let its own device frame load.
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Content-Security-Policy', "frame-ancestors 'self'");
    res.end(fixture(req.url === '/next' ? 'Second page' : 'Overlay fixture'));
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  profile = await mkdtemp(path.join(tmpdir(), 'viewgrid-overlay-'));
  const extension = path.resolve('dist/chromium');
  context = await chromium.launchPersistentContext(profile, {
    ...chromiumOptions,
    headless: false,
    viewport: { width: 1400, height: 900 },
    locale: 'en-US',
    args: [...headedChromiumArgs, `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  extensionId = worker.url().split('/')[2]!;
});

test.afterAll(async () => {
  await context?.close();
  server?.close();
  if (profile) await rm(profile, { recursive: true, force: true });
});

const deviceFrame = (page: Page): Frame | undefined => page.frames().find(f => f.name() === 'viewgrid:device');
const overlayFrame = (page: Page): Frame | undefined => page.frames().find(f => f.url().startsWith(`chrome-extension://${extensionId}/overlay.html`));

/** Completed PNG downloads made by the extension. Playwright stores downloads under generated names. */
async function savedPngs(): Promise<Array<{ filename: string; bytes: number }>> {
  return context.serviceWorkers()[0]!.evaluate(async () => (await chrome.downloads.search({ state: 'complete' }))
    .filter(item => item.byExtensionId === chrome.runtime.id && item.mime === 'image/png')
    .map(item => ({ filename: item.filename, bytes: item.fileSize })));
}

async function tabIdOf(url: string): Promise<number> {
  const worker = context.serviceWorkers()[0]!;
  return worker.evaluate(async (target) => {
    const tabs = await chrome.tabs.query({});
    return tabs.find(tab => tab.url === target)!.id!;
  }, url);
}

test('device overlay opens from the popup, syncs with the page, follows navigation and closes from its toolbar', async () => {
  test.setTimeout(120000);
  const out = path.resolve('test-results/overlay');
  await mkdir(out, { recursive: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${base}/`);
  const tabId = await tabIdOf(`${base}/`);

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html?tab=${tabId}`);
  // The toolbar icon got a "NEW" badge on install; opening the panel clears it.
  await expect.poll(() => context.serviceWorkers()[0]!.evaluate(() => chrome.action.getBadgeText({}))).toBe('');
  const toggle = popup.getByRole('button', { name: 'Show device on this page' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');

  await page.bringToFront();
  await expect(page.locator('viewgrid-device-overlay')).toHaveCount(1);
  await expect.poll(() => deviceFrame(page)?.url() ?? '', { timeout: 15000 }).toBe(`${base}/`);
  const device = deviceFrame(page)!;
  await expect(device.locator('h1')).toHaveText('Overlay fixture');

  // Default device is a phone with mobile JS signals; the page itself keeps the real browser.
  await expect.poll(() => device.evaluate(() => navigator.userAgent).catch(() => '')).toMatch(/iPhone/);
  expect(await device.evaluate(() => innerWidth)).toBe(393);
  expect(await device.evaluate(() => ({ w: screen.width, h: screen.height, platform: navigator.platform }))).toEqual({ w: 393, h: 852, platform: 'iPhone' });
  expect(await page.evaluate(() => navigator.userAgent)).not.toMatch(/iPhone/);

  // Page → device scroll sync (the user scrolls the page beside the overlay).
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 900);
  await expect.poll(() => device.evaluate(() => scrollY), { timeout: 8000 }).toBeGreaterThan(100);

  // Device → page: scroll back to the top inside the device.
  const overlayBox = (await page.locator('viewgrid-device-overlay').boundingBox())!;
  expect(overlayBox.width).toBeGreaterThan(0);
  const deviceElement = await device.frameElement();
  const deviceBox = (await deviceElement.boundingBox())!;
  await page.mouse.move(deviceBox.x + deviceBox.width / 2, deviceBox.y + deviceBox.height / 2);
  await page.mouse.wheel(0, -2000);
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 8000 }).toBeLessThan(50);
  await page.screenshot({ path: path.join(out, '01-overlay.png') });

  // The device toolbar changes the shared state; the popup reads the same state.
  const controls = overlayFrame(page)!;
  await controls.getByRole('button', { name: 'Rotate' }).click();
  await expect.poll(() => deviceFrame(page)?.evaluate(() => innerWidth).catch(() => 0)).toBe(852);
  const shared = await popup.evaluate(async (id) => chrome.runtime.sendMessage({ type: 'vg/overlay-get', tabId: id }), tabId) as { state: { orientation: string } };
  expect(shared.state.orientation).toBe('landscape');

  // The popup changes the device on the page.
  await popup.bringToFront();
  await popup.getByRole('combobox', { name: 'Device' }).selectOption('pixel-8');
  await page.bringToFront();
  await expect.poll(() => deviceFrame(page)?.evaluate(() => innerWidth).catch(() => 0), { timeout: 10000 }).toBe(915);

  // A device screenshot requested from the popup is saved by the overlay.
  const before = await savedPngs();
  await popup.evaluate(async (id) => { await chrome.runtime.sendMessage({ type: 'vg/overlay-command', tabId: id, cmd: 'shot-device' }); }, tabId);
  await expect.poll(async () => (await savedPngs()).length, { timeout: 15000 }).toBe(before.length + 1);
  await expect(overlayFrame(page)!.locator('p[role="status"]')).toHaveText('Screenshot saved');

  // A top-level navigation remounts the overlay on the new page.
  await page.locator('#next').click();
  await expect(page.locator('h1')).toHaveText('Second page');
  await expect.poll(() => deviceFrame(page)?.url() ?? '', { timeout: 15000 }).toBe(`${base}/next`);
  await expect(page.locator('viewgrid-device-overlay')).toHaveCount(1);

  // Closing from the device toolbar removes it and updates the popup.
  await overlayFrame(page)!.getByRole('button', { name: 'Close device (Esc)' }).click();
  await expect(page.locator('viewgrid-device-overlay')).toHaveCount(0);
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
  await popup.close();
  await page.close();
});

test('a web page that frames the overlay page directly gets no control', async () => {
  const page = await context.newPage();
  await page.goto(`${base}/`);
  await page.evaluate((id) => {
    const frame = document.createElement('iframe');
    frame.src = `chrome-extension://${id}/overlay.html#forged`;
    frame.id = 'forged';
    document.body.append(frame);
  }, extensionId);
  await expect.poll(() => overlayFrame(page)?.locator('[role="alert"]').textContent().catch(() => null) ?? null, { timeout: 10000 })
    .toBe('This overlay was not opened by ViewGrid.');
  expect(deviceFrame(page)).toBeUndefined();
  await page.close();
});

test('live castpost.app: device overlay loads the real site, syncs, captures and follows navigation', async () => {
  test.skip(process.env.VIEWGRID_LIVE_CASTPOST !== '1', 'Explicit live CastPost validation');
  test.setTimeout(180000);
  const out = path.resolve('test-results/overlay');
  await mkdir(out, { recursive: true });
  const start = 'https://castpost.app/en';
  const page = await context.newPage();
  await page.goto(start, { waitUntil: 'load' });
  const tabId = await tabIdOf(page.url());

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html?tab=${tabId}`);
  const toggle = popup.getByRole('button', { name: 'Show device on this page' });
  await toggle.click();
  await page.bringToFront();

  await expect.poll(() => deviceFrame(page)?.url() ?? '', { timeout: 60000 }).toMatch(/^https:\/\/castpost\.app\//);
  const device = deviceFrame(page)!;
  await expect.poll(() => device.evaluate(() => document.readyState).catch(() => ''), { timeout: 60000 }).toBe('complete');
  const evidence = await device.evaluate(() => ({ title: document.title, width: innerWidth, ua: navigator.userAgent, h1: document.querySelector('h1')?.textContent?.trim() ?? '' }));
  expect(evidence.title.length).toBeGreaterThan(0);
  expect(evidence.width).toBe(393);
  expect(evidence.ua).toMatch(/iPhone/);
  expect(await page.evaluate(() => document.documentElement.clientWidth)).toBeGreaterThan(900);

  // Page → device scroll sync on the real site.
  await page.mouse.move(150, 450);
  await page.mouse.wheel(0, 1200);
  await expect.poll(() => device.evaluate(() => scrollY), { timeout: 10000 }).toBeGreaterThan(100);
  await page.mouse.wheel(0, -4000);
  await expect.poll(() => device.evaluate(() => scrollY), { timeout: 10000 }).toBeLessThan(50);
  await page.screenshot({ path: path.join(out, '10-castpost-overlay.png') });

  // Device and framed screenshots saved from the popup; copies are kept as evidence.
  for (const [cmd, name] of [['shot-device', '11-castpost-device.png'], ['shot-framed', '12-castpost-framed.png']] as const) {
    const before = await savedPngs();
    await popup.evaluate(async ({ id, command }) => { await chrome.runtime.sendMessage({ type: 'vg/overlay-command', tabId: id, cmd: command }); }, { id: tabId, command: cmd });
    await expect.poll(async () => (await savedPngs()).length, { timeout: 20000 }).toBe(before.length + 1);
    const added = (await savedPngs()).find(item => !before.some(old => old.filename === item.filename))!;
    expect(added.bytes).toBeGreaterThan(10_000);
    await copyFile(added.filename, path.join(out, name));
  }

  // An internal link on the page navigates the tab; the overlay follows to the new page.
  const target = await page.evaluate(() => {
    const links = [...document.querySelectorAll<HTMLAnchorElement>('a[href]')]
      .filter(a => a.origin === location.origin && a.pathname !== location.pathname && !a.hash && a.target !== '_blank' && a.offsetParent);
    return links[0]?.href ?? null;
  });
  expect(target).not.toBeNull();
  await page.goto(target!, { waitUntil: 'load' });
  await expect.poll(() => deviceFrame(page)?.url() ?? '', { timeout: 60000 }).toBe(page.url());

  await popup.bringToFront();
  await toggle.click();
  await page.bringToFront();
  await expect(page.locator('viewgrid-device-overlay')).toHaveCount(0);
  await popup.close();
  await page.close();
});

test('the workspace "Show on page" button opens the site in a tab with the device on it', async () => {
  const workspace = await context.newPage();
  await workspace.goto(`chrome-extension://${extensionId}/workspace.html?url=${encodeURIComponent(`${base}/`)}`);
  const opened = context.waitForEvent('page');
  await workspace.getByRole('button', { name: 'Show on page' }).click();
  const page = await opened;
  await page.waitForLoadState('load');
  expect(page.url()).toBe(`${base}/`);
  await expect(page.locator('viewgrid-device-overlay')).toHaveCount(1, { timeout: 15000 });
  await expect.poll(() => deviceFrame(page)?.url() ?? '', { timeout: 15000 }).toBe(`${base}/`);
  await page.bringToFront();
  // Let Chromium finish syncing the cross-origin overlay iframe's hit-test surface after the 180ms fade-in.
  await page.waitForTimeout(250);
  // And back: the device toolbar opens the workspace for this site.
  const back = context.waitForEvent('page');
  await overlayFrame(page)!.getByRole('button', { name: 'Open in workspace' }).click();
  const reopened = await back;
  await expect.poll(() => reopened.url()).toContain(`workspace.html?url=${encodeURIComponent(`${base}/`)}`);
  await reopened.close();
  await page.close();
  await workspace.close();
});

test('the badge is set on install and the panel clears it', async () => {
  const worker = context.serviceWorkers()[0]!;
  await worker.evaluate(() => chrome.action.setBadgeText({ text: 'NEW' }));
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(popup.getByText("What's new in this version")).toBeVisible();
  await expect.poll(() => worker.evaluate(() => chrome.action.getBadgeText({}))).toBe('');
  await popup.close();
});
