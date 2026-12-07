import { captureFileName } from './bridge';
import { canvasToPng, withPinnedFrame } from './capture';
import { offerCapture } from './capture-actions';
import { requestAgent, type AgentMeasure } from './agent-request';
import { fullPageScrollSteps } from '../../core/capture/fullpage';

const settle = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
        await requestAgent<AgentMeasure>(frame, { cmd: 'scrollTo', y, hideFixed: i > 0 });
        await settle(160);
        const shot = await grab();
        if (!canvas) {
          scale = shot.width / size.width;
          canvas = document.createElement('canvas');
          canvas.width = shot.width;
          canvas.height = Math.round(original.scrollHeight * scale);
        }
        canvas.getContext('2d')!.drawImage(shot, 0, Math.round(y * scale));
      }
    } finally {
      await requestAgent(frame, { cmd: 'scrollTo', y: original.scrollY, hideFixed: false }).catch(() => undefined);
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
