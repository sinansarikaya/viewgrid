import { requestCapture } from './bridge';
import { captureTiles } from '../../core/capture/tiles';
import { computeMockupLayout, renderMockupToCanvas } from '../../core/capture/mockup';
import type { DeviceProfile, Orientation } from '../../core/types';

/** Thrown when the user presses Escape during a tiled capture. */
export class CaptureCancelledError extends Error {
  constructor() {
    super('Capture cancelled');
    this.name = 'CaptureCancelledError';
  }
}
let busy = false;
export function isCapturing() { return busy; }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });
}
/** Capture the full logical iframe viewport without moving/reloading its DOM node. */
export async function captureViewport(content: HTMLElement): Promise<Blob> {
  if (busy) throw new Error('A capture is already running');
  const frame = content.querySelector('iframe');
  if (!frame) throw new Error('Viewport is not loaded');
  // Logical CSS dimensions remain unchanged by the displayed transform scale.
  // They can originate from a stylesheet rather than an inline style.
  const frameStyle = getComputedStyle(frame);
  const width = parseFloat(frameStyle.width), height = parseFloat(frameStyle.height);
  const screenW = window.innerWidth, screenH = window.innerHeight;
  const tiles = captureTiles(width, height, screenW, screenH);
  const restored = new Map<HTMLElement, string | null>();
  let ancestor: HTMLElement | null = frame;
  while (ancestor) { restored.set(ancestor, ancestor.getAttribute('style')); ancestor = ancestor.parentElement; }
  const sheet = document.createElement('style');
  // Transitions outrank !important in the cascade, so a `transition: all` control would stay visible
  // while it animates to hidden and leak into the capture. Disable transitions and animations first.
  sheet.textContent = 'body[data-viewgrid-capture] * { visibility:hidden !important; transition:none !important; animation:none !important; } body[data-viewgrid-capture] iframe[data-viewgrid-capture-frame] { visibility:visible !important; }';
  document.head.appendChild(sheet);
  busy = true;
  const cancel = { value: false };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') cancel.value = true; };
  window.addEventListener('keydown', onKey, true);
  try {
    document.body.dataset.viewgridCapture = 'true';
    for (const el of restored.keys()) {
      // Neutralise every ancestor property that either becomes the containing block of the fixed frame
      // (transform, will-change, container-type, ...) or clips its painting (overflow, clip-path, masks);
      // otherwise the capture shows the workspace canvas instead of the page.
      for (const [k, v] of Object.entries({ overflow: 'visible', transform: 'none', filter: 'none', 'backdrop-filter': 'none', perspective: 'none', contain: 'none', 'container-type': 'normal', 'will-change': 'auto', 'clip-path': 'none', mask: 'none', '-webkit-mask-image': 'none', 'border-radius': '0' })) el.style.setProperty(k, v, 'important');
    }
    document.documentElement.style.setProperty('overflow', 'hidden', 'important');
    document.body.style.setProperty('overflow', 'hidden', 'important');
    frame.dataset.viewgridCaptureFrame = 'true';
    for (const [k, v] of Object.entries({ position: 'fixed', left: '0', top: '0', margin: '0', border: '0', width: `${width}px`, height: `${height}px`, 'z-index': '2147483647', 'transform-origin': 'top left' })) frame.style.setProperty(k, v, 'important');
    const canvas = document.createElement('canvas');
    let scale = 1;
    for (const tile of tiles) {
      if (cancel.value) throw new CaptureCancelledError();
      if (window.innerWidth !== screenW || window.innerHeight !== screenH) throw new Error('Window resized during capture. Please retry.');
      frame.style.setProperty('transform', `translate(${-tile.x}px, ${-tile.y}px)`, 'important');
      await wait(550); // Chrome captureVisibleTab permits at most two captures/second.
      const img = await loadImage(await requestCapture());
      if (tile.x === 0 && tile.y === 0) {
        scale = img.naturalWidth / screenW;
        if (width * height * scale * scale > 32_000_000) throw new Error('Capture exceeds the 32 megapixel limit');
        canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
      }
      const x = Math.round(tile.x * scale), y = Math.round(tile.y * scale);
      const w = Math.round((tile.x + tile.width) * scale) - x, h = Math.round((tile.y + tile.height) * scale) - y;
      canvas.getContext('2d')!.drawImage(img, 0, 0, w, h, x, y, w, h);
    }
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png'));
  } finally {
    for (const [el, style] of restored) { if (style === null) el.removeAttribute('style'); else el.setAttribute('style', style); }
    delete frame.dataset.viewgridCaptureFrame; delete document.body.dataset.viewgridCapture;
    sheet.remove(); window.removeEventListener('keydown', onKey, true); busy = false;
  }
}

/** Wraps an already captured viewport PNG blob inside a high-resolution device frame mockup. */
export async function composeFramedMockup(
  screenBlob: Blob,
  profile: Pick<DeviceProfile, 'id' | 'category' | 'deviceFrame'>,
  orientation: Orientation,
  finish?: string,
): Promise<Blob> {
  const url = URL.createObjectURL(screenBlob);
  try {
    const img = await loadImage(url);
    const layout = computeMockupLayout({
      screenWidth: img.naturalWidth,
      screenHeight: img.naturalHeight,
      profile,
      orientation,
    });
    const canvas = document.createElement('canvas');
    canvas.width = layout.canvasWidth;
    canvas.height = layout.canvasHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    renderMockupToCanvas(ctx, img, layout, finish);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))), 'image/png'),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Captures a viewport and composites it inside its device mockup frame. */
export async function captureFramedViewport(
  content: HTMLElement,
  profile: Pick<DeviceProfile, 'id' | 'category' | 'deviceFrame'>,
  orientation: Orientation,
  finish?: string,
): Promise<Blob> {
  const raw = await captureViewport(content);
  return composeFramedMockup(raw, profile, orientation, finish);
}
