import { test, expect, chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromiumOptions, headedChromiumArgs, requireHeadedDisplay } from './platform';

test('board map pans the canvas and the canvas colour is configurable', async () => {
  test.setTimeout(90000);
  requireHeadedDisplay();
  const server = createServer((_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><h1>Board fixture</h1>');
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const profile = await mkdtemp(path.join(tmpdir(), 'viewgrid-board-'));
  const extension = path.resolve('dist/chromium');
  const context = await chromium.launchPersistentContext(profile, {
    ...chromiumOptions,
    headless: false,
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
    args: [...headedChromiumArgs, `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const id = worker.url().split('/')[2];
    const page = await context.newPage();
    await page.goto(`chrome-extension://${id}/workspace.html?url=${encodeURIComponent(base)}`);
    await expect.poll(() => page.frames().filter(f => f.url().startsWith(base)).length, { timeout: 15000 }).toBe(4);

    const map = page.locator('[data-minimap]');
    // Fitted boards need no map; zooming in pushes devices out of view and shows it.
    await page.getByRole('button', { name: 'Fit to screen', exact: true }).click();
    await expect(map).toHaveCount(0);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Zoom canvas in', exact: true }).click();
    await expect(map).toBeVisible();
    const surface = map.getByRole('group', { name: 'Board map' });
    const stagePan = () => page.locator('[data-layout]').evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41);

    // Clicking the far right of the map moves the view there.
    const before = await stagePan();
    const box = (await surface.boundingBox())!;
    await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2);
    await expect.poll(stagePan).toBeLessThan(before - 50);

    // Arrow keys pan by a fixed step.
    const afterClick = await stagePan();
    await surface.focus();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(stagePan).toBeCloseTo(afterClick + 80, 0);

    // Canvas colour and map visibility from the inspector's Layout tab.
    await page.getByRole('button', { name: 'Inspector', exact: true }).click();
    await page.getByRole('tab', { name: /Layout/ }).click();
    await page.getByRole('combobox', { name: 'Canvas colour' }).selectOption('white');
    await expect(page.locator('main[data-canvas-bg]')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await page.locator('label', { hasText: 'Board map (when it overflows)' }).locator('input[role="switch"]').click();
    await expect(map).toHaveCount(0);

    // Both choices survive a reload.
    await page.waitForTimeout(800);
    await page.reload();
    await expect(page.locator('main[data-canvas-bg="white"]')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('[data-minimap]')).toHaveCount(0);
    // The inspector remembers that it was open.
    if (!(await page.getByRole('complementary', { name: 'Inspector' }).isVisible())) await page.getByRole('button', { name: 'Inspector', exact: true }).click();
    await page.getByRole('tab', { name: /Layout/ }).click();
    await expect(page.locator('label', { hasText: 'Board map (when it overflows)' }).locator('input[role="switch"]')).not.toBeChecked();
  } finally {
    await context.close();
    server.close();
    await rm(profile, { recursive: true, force: true });
  }
});
