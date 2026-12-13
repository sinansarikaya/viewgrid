import { captureFileName } from './bridge';
import { canvasToPng, MAX_CANVAS_SIDE, withPinnedFrame } from './capture';
import { offerCapture } from './capture-actions';
import { requestAgent, type AgentMeasure } from './agent-request';
import { fullPageScrollSteps } from '../../core/capture/fullpage';

const settle = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Chromium refuses canvases above about 268 megapixels. */
const MAX_CANVAS_AREA = 268_000_000;
/** Hiding fixed elements walks the whole DOM, which can take a while on very large pages. */
const SCROLL_TIMEOUT_MS = 8000;

/** Scrolls back and shows hidden fixed elements; one retry, after which the agent's own watchdog restores them. */
async function restorePage(frame: HTMLIFrameElement, scrollY: number) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await requestAgent(frame, { cmd: 'scrollTo', y: scrollY, hideFixed: false }, SCROLL_TIMEOUT_MS);
      return;
    } catch (error) {
      if (attempt === 1) reportRestoreFailure(error);
    }
  }
}

function reportRestoreFailure(error: unknown) {
  // not fatal for the capture: the agent restores the page by itself after 30 seconds
  console.warn('[viewgrid] full-page restore did not answer', error);
}

/**
 * Captures a whole preview from top to bottom at its native size. The frame is pinned at its logical
 * CSS size (like a single screenshot), scrolled to each offset, and every viewport is pasted into one
 * tall PNG, so the result does not depend on the workspace zoom.
 */
export async function captureFullPage(frame: HTMLIFrameElement): Promise<{ blob: Blob; width: number; height: number }> {
  return withPinnedFrame(frame, async (grab, size) => {
    const original = await requestAgent<AgentMeasure>(frame, { cmd: 'measure' });
    const steps = fullPageScrollSteps(original.scrollHeight, original.clientHeight);
    let canvas: HTMLCanvasElement | null = null;
    let scale = 1;
    try {
      for (const [i, y] of steps.entries()) {
        const at = await requestAgent<AgentMeasure>(frame, { cmd: 'scrollTo', y, hideFixed: i > 0 }, SCROLL_TIMEOUT_MS);
        await settle(160);
        // scroll handlers that make a header fixed run after the scroll; hide those too before the grab
        if (i > 0) await requestAgent(frame, { cmd: 'scrollTo', hideFixed: true }, SCROLL_TIMEOUT_MS);
        const shot = await grab();
        if (!canvas) {
          scale = shot.width / size.width;
          const height = Math.round(original.scrollHeight * scale);
          // fail on the first slice instead of after scrolling the whole page
          if (height > MAX_CANVAS_SIDE || shot.width * height > MAX_CANVAS_AREA) throw new Error('Page too long to capture as one image');
          canvas = document.createElement('canvas');
          canvas.width = shot.width;
          canvas.height = height;
        }
        // place by where the page really scrolled to (scroll snap or clamping can differ from the request)
        canvas.getContext('2d')!.drawImage(shot, 0, Math.round(at.scrollY * scale));
        shot.width = 0; // release the slice's pixels now rather than at the next GC
      }
    } finally {
      await restorePage(frame, original.scrollY);
    }
    const blob = await canvasToPng(canvas!);
    return { blob, width: canvas!.width, height: canvas!.height };
  });
}

export async function saveFullPageCapture(frame: HTMLIFrameElement, device: string): Promise<{ width: number; height: number }> {
  const result = await captureFullPage(frame);
  offerCapture(result.blob, captureFileName({ device: `${device}-fullpage`, w: result.width, h: result.height, ext: 'png' }));
  return { width: result.width, height: result.height };
}
