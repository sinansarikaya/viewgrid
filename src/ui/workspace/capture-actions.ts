/**
 * The most recent single capture waits here until the user chooses to download or copy it.
 * Multi-device captures keep saving directly, so a batch never stops for a prompt per image.
 */
export interface PendingCapture {
  blob: Blob;
  filename: string;
}

let current: PendingCapture | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function offerCapture(blob: Blob, filename: string): void {
  current = { blob, filename };
  emit();
}

export function getPendingCapture(): PendingCapture | null {
  return current;
}

export function dismissCapture(): void {
  if (!current) return;
  current = null;
  emit();
}

export function subscribeCapture(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Copies a PNG to the system clipboard. Throws when the browser or the page does not allow it. */
export async function copyCaptureToClipboard(blob: Blob): Promise<void> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    throw new Error('CLIPBOARD_UNSUPPORTED');
  }
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}
