/**
 * Page side of the device overlay. Runs in the content script's isolated world of the top frame.
 *
 * The visible UI lives in an extension page (overlay.html) inside a closed shadow root, so neither the
 * page's CSS nor its scripts can reach the controls. This host only positions that frame. Messages from
 * the overlay page are accepted only from our extension origin and only from that exact frame.
 */

export interface OverlayHostOptions {
  nonce: string;
  position: { x: number; y: number } | null;
  extensionOrigin: string;
  overlayUrl: string;
  title: string;
  onPosition(position: { x: number; y: number }): void;
}

const HOST_TAG = 'viewgrid-device-overlay';
const MARGIN = 16;
const MIN_VISIBLE = 96;

const HOST_CSS = `
:host {
  all: initial !important;
  display: block !important;
  position: fixed !important;
  inset: 0 !important;
  width: auto !important;
  height: auto !important;
  max-width: none !important;
  max-height: none !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
  overflow: visible !important;
  pointer-events: none !important;
  z-index: 2147483647 !important;
}
.box {
  position: absolute;
  left: calc(var(--vg-x) * 1px);
  top: calc(var(--vg-y) * 1px);
  width: calc(var(--vg-w) * 1px);
  height: calc(var(--vg-h) * 1px);
  pointer-events: auto;
  opacity: 0;
}
.box.ready { opacity: 1; }
.frame {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  background: transparent;
  color-scheme: normal;
}
@media (prefers-reduced-motion: no-preference) {
  .box { transition: opacity 180ms ease-out; }
}
`;

let current: { dispose(): void } | null = null;

export function unmountOverlayHost() {
  current?.dispose();
  current = null;
}

export function mountOverlayHost(options: OverlayHostOptions) {
  unmountOverlayHost();
  const host = document.createElement(HOST_TAG);
  const shadow = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = HOST_CSS;
  // Position and size live in a stylesheet of their own inside the closed shadow root.
  const geometry = document.createElement('style');
  const box = document.createElement('div');
  box.className = 'box';
  const frame = document.createElement('iframe');
  frame.className = 'frame';
  frame.title = options.title;
  frame.setAttribute('allow', 'clipboard-write');
  // The nonce travels in the fragment: it is never sent to a server and the page cannot read it.
  frame.src = `${options.overlayUrl}#${options.nonce}`;
  box.append(frame);
  shadow.append(style, geometry, box);

  let size = { width: 440, height: 780 };
  let position = options.position ?? { x: window.innerWidth - size.width - MARGIN * 2, y: MARGIN };

  // Keep the whole overlay on screen when it fits; a larger one keeps at least a handle visible.
  const clampAxis = (value: number, length: number, viewport: number) => (length <= viewport
    ? Math.min(Math.max(0, value), viewport - length)
    : Math.min(Math.max(MIN_VISIBLE - length, value), viewport - MIN_VISIBLE));
  const clamp = () => {
    position = {
      x: Math.round(clampAxis(position.x, size.width, window.innerWidth)),
      y: Math.round(Math.max(0, clampAxis(position.y, size.height, window.innerHeight))),
    };
  };
  const render = () => {
    clamp();
    geometry.textContent = `.box{--vg-x:${position.x};--vg-y:${position.y};--vg-w:${size.width};--vg-h:${size.height}}`;
  };
  const postGeometry = () => {
    frame.contentWindow?.postMessage({
      type: 'vg-overlay/geometry',
      x: position.x,
      y: position.y,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    }, options.extensionOrigin);
  };

  const onMessage = (event: MessageEvent) => {
    if (event.source !== frame.contentWindow || event.origin !== options.extensionOrigin) return;
    const data = event.data as Record<string, unknown> | null;
    if (!data || typeof data.type !== 'string') return;
    if (data.type === 'vg-overlay/size' && typeof data.width === 'number' && typeof data.height === 'number') {
      const initial = !box.classList.contains('ready');
      size = {
        width: Math.round(Math.min(6000, Math.max(120, data.width))),
        height: Math.round(Math.min(6000, Math.max(80, data.height))),
      };
      if (initial && !options.position) position = { x: window.innerWidth - size.width - MARGIN, y: MARGIN };
      render();
      box.classList.add('ready');
      postGeometry();
    } else if (data.type === 'vg-overlay/drag' && typeof data.dx === 'number' && typeof data.dy === 'number') {
      position = { x: position.x + data.dx, y: position.y + data.dy };
      render();
      if (data.phase === 'end') {
        postGeometry();
        options.onPosition(position);
      }
    } else if (data.type === 'vg-overlay/request-geometry') {
      postGeometry();
    }
  };
  const onResize = () => { render(); postGeometry(); };

  window.addEventListener('message', onMessage);
  window.addEventListener('resize', onResize);
  render();
  (document.documentElement || document).appendChild(host);
  // The top layer keeps the device above page dialogs and popovers.
  if ('showPopover' in host && typeof (host as HTMLElement & { showPopover(): void }).showPopover === 'function') {
    host.setAttribute('popover', 'manual');
    try { (host as HTMLElement & { showPopover(): void }).showPopover(); } catch { host.removeAttribute('popover'); }
  }

  current = {
    dispose() {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('resize', onResize);
      host.remove();
    },
  };
}
