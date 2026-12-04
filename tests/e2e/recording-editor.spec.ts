import { test, expect, chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromiumOptions, headedChromiumArgs, requireHeadedDisplay } from './platform';

test('a workspace recording opens the editor and exports a trimmed 2x clip (MP4 where supported)', async () => {
  test.setTimeout(120000);
  requireHeadedDisplay();
  const server = createServer((_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><style>@keyframes s{to{transform:rotate(360deg)}}div{width:120px;height:120px;margin:40px;background:#0f766e;animation:s 1s linear infinite}</style><h1>Recording fixture</h1><div></div>');
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const profile = await mkdtemp(path.join(tmpdir(), 'viewgrid-recording-'));
  const extension = path.resolve('dist/chromium');
  const context = await chromium.launchPersistentContext(profile, {
    ...chromiumOptions,
    headless: false,
    viewport: { width: 1280, height: 800 },
    locale: 'en-US',
    args: [...headedChromiumArgs, `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const id = worker.url().split('/')[2];
    const page = await context.newPage();
    await page.goto(`chrome-extension://${id}/workspace.html?url=${encodeURIComponent(base)}`);
    await expect.poll(() => page.frames().filter(f => f.url().startsWith(base)).length, { timeout: 15000 }).toBe(4);

    // The browser's screen-share picker is OS UI that automation cannot answer (it is checked by hand, see
    // TASKS VIDEO-KAYDI-TARAYICI-TESTI). Only the picker is replaced: an animated canvas stream stands in for
    // the shared tab; recording, the editor, re-encoding and the download run unchanged.
    await page.evaluate(() => {
      navigator.mediaDevices.getDisplayMedia = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        const ctx = canvas.getContext('2d')!;
        let frame = 0;
        const draw = () => {
          frame += 1;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, 640, 360);
          ctx.fillStyle = '#00ddb1';
          ctx.fillRect((frame * 8) % 640, 140, 80, 80);
          requestAnimationFrame(draw);
        };
        draw();
        return canvas.captureStream(30);
      };
    });
    const capture = page.locator('details summary', { hasText: /Capture/i });
    const openCaptureMenu = async () => {
      const open = await capture.evaluate(summary => (summary.parentElement as HTMLDetailsElement).open);
      if (!open) await capture.click();
    };
    await openCaptureMenu();
    await page.getByRole('button', { name: 'Record video', exact: true }).click();
    // The first encoder in a fresh browser can take a few seconds before it emits data.
    await page.waitForTimeout(8000);
    await openCaptureMenu();
    await page.getByRole('button', { name: 'Stop recording', exact: true }).click({ timeout: 10000 });

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await expect(dialog).toContainText('Recording');
    const mp4 = dialog.getByRole('button', { name: 'MP4', exact: true });
    const mp4Supported = await page.evaluate(() => MediaRecorder.isTypeSupported('video/mp4;codecs=avc1') || MediaRecorder.isTypeSupported('video/mp4'));
    expect(await mp4.isEnabled()).toBe(mp4Supported);

    // An invalid range is reported once the field is left and blocks saving.
    await dialog.getByRole('spinbutton', { name: 'End (s)' }).fill('0.2');
    await dialog.getByRole('spinbutton', { name: 'End (s)' }).blur();
    await expect(dialog.getByRole('alert')).toContainText('at least 0.5 s');
    await expect(dialog.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();

    await dialog.getByRole('spinbutton', { name: 'Start (s)' }).fill('0.5');
    await dialog.getByRole('spinbutton', { name: 'End (s)' }).fill('2.5');
    await dialog.getByRole('button', { name: '2×', exact: true }).click();
    if (mp4Supported) await mp4.click();
    await expect(dialog).toContainText('Exported length: 00:01');

    const download = page.waitForEvent('download', { timeout: 30000 });
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(mp4Supported ? /_recording_.*\.mp4$/ : /_recording_.*\.webm$/);
    const bytes = await readFile((await file.path())!);
    expect(bytes.length).toBeGreaterThan(1000);
    if (mp4Supported) expect(bytes.subarray(4, 8).toString()).toBe('ftyp');

    // The exported clip lasts about (2.5 - 0.5) / 2 = 1 s.
    const seconds = await page.evaluate(async (b64) => {
      const blob = new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))]);
      const video = document.createElement('video');
      video.src = URL.createObjectURL(blob);
      await new Promise(resolve => { video.onloadedmetadata = resolve; });
      if (!Number.isFinite(video.duration)) {
        video.currentTime = 1e6;
        await new Promise(resolve => { video.ondurationchange = resolve; });
      }
      return video.duration;
    }, bytes.toString('base64'));
    expect(seconds).toBeGreaterThan(0.6);
    expect(seconds).toBeLessThan(1.6);
    await expect(dialog).toBeHidden();
  } finally {
    await context.close();
    server.close();
    await rm(profile, { recursive: true, force: true });
  }
});
