import { captureFileName, cropToImageData, rectOf, requestCapture } from './bridge';
import { offerCapture } from './capture-actions';
import { requestAgent, type AgentMeasure } from './agent-request';
import { fullPageScrollSteps } from '../../core/capture/fullpage';

const settle = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Captures a whole preview from top to bottom. The page is scrolled to each offset, the visible tab is
 * captured, and the preview's rectangle is cropped at native resolution and pasted into one tall PNG.
 * The device frame must be fully on screen: the visible-tab capture cannot read past the window edge.
 */
export async function captureFullPage(frame: HTMLIFrameElement): Promise<{ blob: Blob; width: number; height: number }> {
  frame.scrollIntoView({ block: 'center' });
  await settle(200);
  const frameRect = rectOf(frame);
  if (frameRect.height <= 0 || frameRect.width <= 0) throw new Error('PREVIEW_NOT_VISIBLE');

  const original = await requestAgent<AgentMeasure>(frame, { cmd: 'measure' });
  const steps = fullPageScrollSteps(original.scrollHeight, original.clientHeight);
  const tiles: { y: number; data: ImageData }[] = [];
  try {
    for (const y of steps) {
      await requestAgent<AgentMeasure>(frame, { cmd: 'scrollTo', y });
      await settle(160);
      const dataUrl = await requestCapture('png');
      tiles.push({ y, data: await cropToImageData(dataUrl, rectOf(frame)) });
    }
  } finally {
    await requestAgent(frame, { cmd: 'scrollTo', y: original.scrollY }).catch(() => undefined);
  }

  const first = tiles[0]!.data;
  const scale = first.width / frameRect.width;
  const canvas = document.createElement('canvas');
  canvas.width = first.width;
  canvas.height = Math.round(original.scrollHeight * scale);
  const ctx = canvas.getContext('2d')!;
  for (const tile of tiles) ctx.putImageData(tile.data, 0, Math.round(tile.y * scale));
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/png');
  });
  return { blob, width: canvas.width, height: canvas.height };
}

export async function saveFullPageCapture(frame: HTMLIFrameElement, device: string): Promise<{ width: number; height: number }> {
  const result = await captureFullPage(frame);
  offerCapture(result.blob, captureFileName({ device: `${device}-fullpage`, w: result.width, h: result.height, ext: 'png' }));
  return { width: result.width, height: result.height };
}
