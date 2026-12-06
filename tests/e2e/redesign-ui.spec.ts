import { test, expect, chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromiumOptions, chromiumSandbox, headedChromiumArgs, requireHeadedDisplay } from './platform';

test('redesign acceptance: toolbar width invariant, no wrapper cards, inspector, focus mode, zoom and screenshots', async () => {
  test.setTimeout(120000);
  requireHeadedDisplay();
  const out = path.resolve('test-results/redesign');
  await mkdir(out, { recursive: true });

  const requestUserAgents: string[] = [];
  const server = createServer((req, res) => {
    requestUserAgents.push(String(req.headers['user-agent'] ?? ''));
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
      <style>body{margin:0;font:16px/1.5 system-ui;background:#f8fafc;color:#0f172a;padding:24px}
      .hero{max-width:680px;margin:0 auto;padding:20px;background:#fff;border-radius:12px;border:1px solid #e2e8f0}
      h1{margin:0 0 8px;font-size:clamp(22px,4vw,34px)} .cta{display:inline-block;margin-top:12px;padding:10px 16px;background:#0f766e;color:#fff;border-radius:8px;text-decoration:none}</style>
      <div class="hero"><h1>Responsive Preview Fixture</h1><p>Testing accurate device proportions, toolbars, Smart Fit and Focus Mode.</p><a class="cta" href="#ok">Primary Action</a></div>`);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const profile = await mkdtemp(path.join(tmpdir(), 'viewgrid-redesign-'));
  const extension = path.resolve('dist/chromium');

  const context = await chromium.launchPersistentContext(profile, {
    ...chromiumOptions,
    headless: false,
    chromiumSandbox,
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
    args: [...headedChromiumArgs, `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });

  try {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const id = worker.url().split('/')[2];
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto(`chrome-extension://${id}/workspace.html?url=${encodeURIComponent(base)}`);
    const frames = () => page.frames().filter((f) => f.parentFrame() === page.mainFrame());
    await expect.poll(() => frames().filter((f) => f.url().startsWith(base)).length, { timeout: 15000 }).toBe(4);
    await page.getByRole('button', { name: 'Fit to screen', exact: true }).click();
    await page.waitForTimeout(300);

    // 1. Verify no outer wrapper card borders/backgrounds AND toolbar NEVER exceeds device width
    const cardAudit = await page.locator('[data-viewport-id]').evaluateAll((cards) =>
      cards.map((card) => {
        const style = getComputedStyle(card);
        const header = card.querySelector('[draggable]') as HTMLElement;
        const frame = header.nextElementSibling as HTMLElement;
        const hRect = header.getBoundingClientRect();
        const fRect = frame.getBoundingClientRect();
        const cRect = card.getBoundingClientRect();
        return {
          bg: style.backgroundColor,
          border: style.borderTopWidth,
          headerW: hRect.width,
          frameW: fRect.width,
          cardRect: { x: cRect.left, y: cRect.top, r: cRect.right, b: cRect.bottom },
        };
      }),
    );

    for (const item of cardAudit) {
      expect(item.bg).toBe('rgba(0, 0, 0, 0)');
      expect(item.border).toBe('0px');
      expect(item.headerW).toBeLessThanOrEqual(item.frameW + 0.5);
    }

    // Verify no overlap in automatic Grid mode
    for (let i = 0; i < cardAudit.length; i++) {
      for (let j = i + 1; j < cardAudit.length; j++) {
        const a = cardAudit[i]!.cardRect;
        const b = cardAudit[j]!.cardRect;
        const overlaps = a.x < b.r - 1 && a.r > b.x + 1 && a.y < b.b - 1 && a.b > b.y + 1;
        expect(overlaps).toBe(false);
      }
    }

    // Screenshot 1: Dark mode default 1440x900
    await page.screenshot({ path: path.join(out, '01-dark-default.png') });

    // 2. Open Right Inspector & verify tabs + appearance toggles
    await page.getByRole('button', { name: 'Inspector', exact: true }).click();
    await expect(page.getByRole('complementary', { name: 'Inspector' })).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(out, '02-dark-inspector.png') });

    // 2b. Toggle mobile JS signals for the selected viewport only; HTTP headers stay untouched
    const mobileSwitch = page.getByRole('switch', { name: 'Mobile browser signals (JS)' });
    await expect(mobileSwitch).toBeVisible();
    await expect(mobileSwitch).toHaveAccessibleDescription(/HTTP headers and CSS media queries are not changed/);
    const realUa = await page.evaluate(() => navigator.userAgent);
    requestUserAgents.length = 0;
    await mobileSwitch.click();
    await expect(mobileSwitch).toBeChecked();
    await expect
      .poll(async () => {
        const firstFrame = frames()[0];
        if (!firstFrame) return null;
        return firstFrame.evaluate(() => ({
          ua: navigator.userAgent,
          coarse: window.matchMedia('(pointer: coarse)').matches,
          touchPoints: navigator.maxTouchPoints,
        }));
      }, { timeout: 10000 })
      .toMatchObject({ coarse: true });
    const emulatedInfo = await frames()[0]!.evaluate(() => ({
      ua: navigator.userAgent,
      coarse: window.matchMedia('(pointer: coarse)').matches,
      touchPoints: navigator.maxTouchPoints,
    }));
    expect(emulatedInfo.ua).toMatch(/iPhone|Android|Mobile/i);
    expect(emulatedInfo.touchPoints).toBeGreaterThanOrEqual(1);
    // Other viewports keep the real browser signals.
    for (const other of frames().slice(1)) {
      expect(await other.evaluate(() => navigator.userAgent)).toBe(realUa);
      expect(await other.evaluate(() => window.matchMedia('(pointer: coarse)').matches)).toBe(false);
    }
    // The reload request reached the server with the real User-Agent header.
    expect(requestUserAgents.length).toBeGreaterThan(0);
    expect(requestUserAgents.every((ua) => ua === realUa)).toBe(true);
    // Turn it back off cleanly; the reload restores the real signals.
    await mobileSwitch.click();
    await expect(mobileSwitch).not.toBeChecked();
    await expect
      .poll(async () => frames()[0]?.evaluate(() => navigator.userAgent).catch(() => null), { timeout: 10000 })
      .toBe(realUa);

    // 2c. Capture menu offers "Save with device frame" and produces a framed PNG
    await page.locator('details summary', { hasText: /Capture|Yakalama|Skjermbilde/i }).click();
    const framedBtn = page.getByRole('button', { name: 'Save with device frame', exact: true });
    await expect(framedBtn).toBeVisible();
    await framedBtn.click();
    const captureBar = page.getByRole('status', { name: 'Screenshot ready' });
    await expect(captureBar).toBeVisible({ timeout: 10000 });
    await expect(captureBar).toContainText('-framed');
    const logical = await frames()[0]!.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    const framedDownload = page.waitForEvent('download');
    await captureBar.getByRole('button', { name: 'Download', exact: true }).click();
    const framedStream = await (await framedDownload).createReadStream();
    const framedChunks: Buffer[] = [];
    for await (const chunk of framedStream!) framedChunks.push(chunk as Buffer);
    const framedPng = Buffer.concat(framedChunks);
    expect(framedPng.subarray(1, 4).toString()).toBe('PNG');
    await writeFile(path.join(out, '03-framed-mockup.png'), framedPng);
    // The screen area must show the page (light fixture background), not the dark workspace canvas.
    const screenLuma = await page.evaluate(async (dataUrl) => {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const [r, g, b] = ctx.getImageData(Math.round(img.naturalWidth / 2), Math.round(img.naturalHeight * 0.7), 1, 1).data;
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    }, `data:image/png;base64,${framedPng.toString('base64')}`);
    expect(screenLuma).toBeGreaterThan(200);
    // Bezel and padding make the mockup larger than the logical viewport on both axes.
    expect(framedPng.readUInt32BE(16)).toBeGreaterThan(logical.width);
    expect(framedPng.readUInt32BE(20)).toBeGreaterThan(logical.height);
    if (await captureBar.isVisible()) await captureBar.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(captureBar).toBeHidden();

    // 3. Expand action rail on first device
    const firstRail = page.locator('[data-viewport-id]').first().locator('[data-action-rail]');
    await firstRail.locator('button').first().click();
    await expect(firstRail).toHaveAttribute('data-rail-expanded', 'true');
    await firstRail.locator('button').first().click();
    await expect(firstRail).toHaveAttribute('data-rail-expanded', 'false');

    // 4. Verify Global Zoom does NOT change logical CSS viewport dimensions
    const beforeCss = await Promise.all(frames().map((f) => f.evaluate(() => [innerWidth, innerHeight])));
    await page.getByRole('button', { name: 'Zoom canvas in', exact: true }).click();
    await page.waitForTimeout(150);
    const afterCss = await Promise.all(frames().map((f) => f.evaluate(() => [innerWidth, innerHeight])));
    expect(afterCss).toEqual(beforeCss);

    // 5. Focus Mode hides other devices and restores on Exit Focus
    await page.getByRole('button', { name: 'Focus', exact: true }).click();
    await expect(page.locator('[data-viewport-id]')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Exit Focus', exact: true })).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(out, '03-dark-focus.png') });
    await page.getByRole('button', { name: 'Exit Focus', exact: true }).click();
    await expect(page.locator('[data-viewport-id]')).toHaveCount(4);

    // 6. Light theme screenshot
    await page.getByRole('button', { name: 'Theme', exact: true }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(out, '04-light-theme.png') });

    expect(errors).toEqual([]);
  } finally {
    await context.close();
    server.close();
    await rm(profile, { recursive: true, force: true });
  }
});
