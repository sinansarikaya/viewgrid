import { test, expect, chromium, type BrowserContext, type Page } from '@playwright/test';
import { chromiumOptions, headedChromiumArgs, requireHeadedDisplay } from './platform';
import { createServer, type Server } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { nativeSize } from './headed-window';

let server: Server, context: BrowserContext, page: Page, profile: string, base: string, extensionId: string;
const fixture = '<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;font:16px sans-serif}</style><h1>ViewGrid fixture</h1><button>Action</button><div style="height:1200px"></div>';
const PNG_SIGNATURE = '89504e470d0a1a0a';

async function reset() {
  await page.bringToFront();
  if (page.url().startsWith('chrome-extension://')) await page.evaluate(() => (globalThis as any).chrome.storage.local.clear());
  await page.goto(`chrome-extension://${extensionId}/workspace.html?url=${encodeURIComponent(base + '/site')}`);
  await expect(page.locator('iframe[name^="viewgrid:"]')).toHaveCount(4);
  await expect.poll(() => page.frames().filter(f => f.url().startsWith(base)).length).toBe(4);
}

test.beforeAll(async () => {
  requireHeadedDisplay();
  server = createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.end(fixture);
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as any).port}`;
  profile = await mkdtemp(path.join(tmpdir(), 'viewgrid-round2-'));
  const extension = path.resolve('dist/chromium');
  context = await chromium.launchPersistentContext(profile, { ...chromiumOptions, headless: false, viewport: null, args: [...headedChromiumArgs, `--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  extensionId = worker.url().split('/')[2]!;
  page = await context.newPage();
  page.setDefaultTimeout(10000);
  await nativeSize(context, page, 1280, 800);
});

test.afterAll(async () => {
  await context?.close();
  server?.close();
  if (profile) await rm(profile, { recursive: true, force: true });
});

test.beforeEach(reset);

test('pixel diff in split mode downloads a PNG and reports the changed share', async () => {
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  await page.getByRole('button', { name: 'Dual Split', exact: false }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Pixel diff', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/pixel-diff-.*\.png$/);
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE);
  await expect(page.getByText(/Pixel diff downloaded: \d+(\.\d+)?% changed/)).toBeVisible();
});

test('annotation editor adds, selects, deletes text and exports the annotated PNG', async () => {
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  await page.getByRole('button', { name: 'Annotate', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Screenshot annotations' });
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(editor).toBeVisible();
  const svg = editor.locator('svg');
  await expect(svg).toBeVisible();

  await editor.getByRole('button', { name: 'Text', exact: true }).click();
  const box = (await svg.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await editor.getByLabel('Annotation text').fill('Check nav');
  await editor.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(svg.locator('text', { hasText: 'Check nav' })).toHaveCount(1);

  await editor.getByRole('button', { name: 'Select', exact: true }).click();
  await svg.locator('text', { hasText: 'Check nav' }).click();
  await expect(svg.locator('text[data-selected="true"]')).toHaveCount(1);
  await page.keyboard.press('Delete');
  await expect(svg.locator('text', { hasText: 'Check nav' })).toHaveCount(0);

  await editor.getByRole('button', { name: 'Arrow', exact: true }).click();
  const drawBox = (await svg.boundingBox())!;
  await page.mouse.move(drawBox.x + drawBox.width * 0.2, drawBox.y + drawBox.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(drawBox.x + drawBox.width * 0.6, drawBox.y + drawBox.height * 0.5, { steps: 5 });
  await page.mouse.up();
  await expect(svg.locator('line')).toHaveCount(1);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    editor.getByRole('button', { name: 'Download PNG', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/annotated.*\.png$/);
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE);

  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Annotate', exact: true })).toBeFocused();
});

test('device picker lists watch and TV presets and adds them as viewports', async () => {
  await page.getByRole('button', { name: '+ Add Device', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Add Devices' });
  await picker.getByRole('button', { name: 'Watches', exact: true }).click();
  await picker.getByRole('checkbox', { name: 'Select Apple Watch 45 mm', exact: true }).check();
  await picker.getByRole('button', { name: 'TV / Wide screen', exact: true }).click();
  await picker.getByRole('checkbox', { name: 'Select Wide screen 4K', exact: true }).check();
  await picker.getByRole('button', { name: 'Add 2 Selected Devices', exact: true }).click();
  await expect(page.locator('[data-viewport-id]')).toHaveCount(6);
});

test('full-page capture saves the whole preview, taller than the window, as a PNG', async () => {
  await page.getByRole('button', { name: 'Fit to screen', exact: true }).click();
  const menu = page.locator('details').filter({ hasText: 'Full page (selected device)' });
  await menu.locator('summary').click();
  await menu.getByRole('button', { name: 'Full page (selected device)', exact: true }).click();
  const bar = page.getByRole('status', { name: 'Screenshot ready' });
  await expect(bar).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    bar.getByRole('button', { name: 'Download', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/fullpage.*\.png$/);
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE);
  // IHDR stores width and height as big-endian 32-bit values right after the signature and chunk header.
  const height = bytes.readUInt32BE(20);
  expect(height).toBeGreaterThan(1200);
});

test('device picker groups the All list by category and shows a thumbnail on every card', async () => {
  await page.getByRole('button', { name: '+ Add Device', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Add Devices' });
  const headings = picker.getByRole('heading', { level: 3 });
  await expect(headings.first()).toHaveText('Phones');
  const names = await headings.allTextContents();
  expect(names.indexOf('Phones')).toBeLessThan(names.indexOf('Tablets'));
  expect(names.indexOf('Tablets')).toBeLessThan(names.indexOf('Watches'));
  await expect(picker.getByRole('heading', { name: 'Watches', exact: true })).toBeVisible();
  const cards = picker.getByRole('listitem');
  expect(await cards.count()).toBeGreaterThan(0);
  expect(await cards.locator('svg[data-device-thumb]').count()).toBe(await cards.count());
});

test('capture bar copies the screenshot or explains that copying is unsupported', async () => {
  await page.getByRole('button', { name: 'Fit to screen', exact: true }).click();
  const menu = page.locator('details').filter({ hasText: 'Full page (selected device)' });
  await menu.locator('summary').click();
  await menu.getByRole('button', { name: 'Full page (selected device)', exact: true }).click();
  const bar = page.getByRole('status', { name: 'Screenshot ready' });
  await expect(bar).toBeVisible();
  await bar.getByRole('button', { name: 'Copy image', exact: true }).click();
  await expect(page.getByText(/Image copied to clipboard|Copying images is not supported here/)).toBeVisible();
  await bar.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(bar).toHaveCount(0);
});
