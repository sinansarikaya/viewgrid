import { b } from '../../platform/browser';
import { cropRectInImage, imageScale } from '../../core/capture/crop';
import type { Rect } from '../../core/types';
import { requestCapture } from '../workspace/bridge';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image decode failed'));
    img.src = src;
  });
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))), 'image/png'));
}

/** The visible tab as one PNG: the page with the device on top. */
export async function captureWholeView(): Promise<Blob> {
  const img = await loadImage(await requestCapture('png'));
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d')!.drawImage(img, 0, 0);
  return canvasBlob(canvas);
}

/**
 * Crops the device screen out of the visible tab. `screen` is in page CSS pixels and must be fully on
 * screen; the result has the displayed resolution of the device, so a smaller device gives fewer pixels.
 */
export async function captureDeviceScreen(screen: Rect, pageViewportWidth: number): Promise<Blob> {
  const img = await loadImage(await requestCapture('png'));
  const scale = imageScale(img.naturalWidth, pageViewportWidth);
  const crop = cropRectInImage(img.naturalWidth, img.naturalHeight, screen, scale);
  const expectedW = Math.round(screen.width * scale), expectedH = Math.round(screen.height * scale);
  if (!crop || Math.abs(crop.width - expectedW) > 1 || Math.abs(crop.height - expectedH) > 1) {
    throw new Error('OFFSCREEN');
  }
  const canvas = document.createElement('canvas');
  canvas.width = crop.width;
  canvas.height = crop.height;
  canvas.getContext('2d')!.drawImage(img, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
  return canvasBlob(canvas);
}

/**
 * Downloads through the extension API: a download started from a frame inside another site's page
 * can be blocked as a cross-origin iframe download once the click's activation has expired.
 */
export async function saveBlob(blob: Blob, filename: string): Promise<void> {
  const url = URL.createObjectURL(blob);
  try {
    if (!b.downloads) throw new Error('DOWNLOADS_UNAVAILABLE');
    await b.downloads.download({ url, filename, saveAs: false });
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}
