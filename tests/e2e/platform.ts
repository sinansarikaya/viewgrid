/** Linux desktops need an explicit X11 session; Windows and macOS run headed Chromium natively. */
export const headedChromiumArgs = process.platform === 'linux' ? ['--ozone-platform=x11'] : [];

/**
 * VIEWGRID_E2E_CHROME points at an existing Chrome or Chromium executable, which avoids
 * downloading the Playwright-managed browser. Without it the managed `chromium` channel is used.
 */
export const chromiumOptions = process.env.VIEWGRID_E2E_CHROME
  ? { executablePath: process.env.VIEWGRID_E2E_CHROME }
  : { channel: 'chromium' as const };

/** Only Linux needs DISPLAY; headed tests still never fall back to headless. */
export function requireHeadedDisplay(): void {
  if (process.platform === 'linux' && !process.env.DISPLAY) {
    throw new Error('Headed QA on Linux requires DISPLAY; no headless fallback.');
  }
}
