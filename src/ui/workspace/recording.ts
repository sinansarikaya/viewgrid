import {
  MIN_CLIP_SECONDS,
  nextRecordingState,
  pickRecordingMime,
  type RecordingState,
} from '../../core/capture/recording';

/** A finished recording waiting in the editor until the user saves or discards it. */
export interface PendingRecording {
  blob: Blob;
  mime: string;
  device: string;
  startedAt: Date;
  /** Wall-clock length; MediaRecorder WebM files often report an infinite duration. */
  seconds: number;
}
let pending: PendingRecording | null = null;

/**
 * Records the workspace tab through the browser's own screen-share picker (getDisplayMedia).
 * Chromium and Firefox both offer it, so this does not need tabCapture or an offscreen document.
 * The picker is the user's choice of surface; the recording never starts without it.
 */
let state: RecordingState = 'idle';
let choosingSource = false;
let recorder: MediaRecorder | null = null;
let stream: MediaStream | null = null;
let chunks: Blob[] = [];
let startupTimer: ReturnType<typeof setTimeout> | undefined;
let startupCancelled = false;
const STARTUP_TIMEOUT_MS = 8000;
const listeners = new Set<() => void>();

function setRecordingState(next: RecordingState): void {
  if (state === next) return;
  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeRecording(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getRecordingState(): RecordingState {
  return state;
}

export function isRecording(): boolean {
  return state !== 'idle';
}

export function getPendingRecording(): PendingRecording | null {
  return pending;
}

export function clearPendingRecording(): void {
  if (!pending) return;
  pending = null;
  listeners.forEach((listener) => listener());
}

const MESSAGES = {
  en: { unsupported: 'Recording is not supported by this browser', failed: (reason: string) => `Recording did not start: ${reason}` },
  tr: { unsupported: 'Bu tarayıcı kayıt desteklemiyor', failed: (reason: string) => `Kayıt başlatılamadı: ${reason}` },
  no: { unsupported: 'Denne nettleseren støtter ikke opptak', failed: (reason: string) => `Opptaket startet ikke: ${reason}` },
};

/** Starts recording. Returns a user-facing message for a failed start, or null when recording started or was cancelled. */
export async function startWorkspaceRecording(device: string, language: string): Promise<string | null> {
  const copy = MESSAGES[language as keyof typeof MESSAGES] ?? MESSAGES.en;
  if (state !== 'idle' || choosingSource || pending) return null;
  const mime = pickRecordingMime((candidate) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(candidate));
  if (!mime || !navigator.mediaDevices?.getDisplayMedia) return copy.unsupported;
  choosingSource = true;
  try {
    // Include the workspace itself in Chromium's picker alongside the other available surfaces.
    const options = { video: { displaySurface: 'browser' }, audio: false, selfBrowserSurface: 'include' } satisfies
      DisplayMediaStreamOptions & { selfBrowserSurface: 'include' };
    const captured = await navigator.mediaDevices.getDisplayMedia(options);
    stream = captured;
    const active = new MediaRecorder(captured, { mimeType: mime });
    recorder = active;
    const started = new Date();
    const startedAt = performance.now();
    active.ondataavailable = (event) => {
      if (event.data.size === 0) return;
      chunks.push(event.data);
      if (chunks.length === 1 && state === 'starting') {
        // The first chunk can contain just the initial frame. Keep preparing briefly before enabling Stop.
        clearTimeout(startupTimer);
        startupTimer = setTimeout(() => setRecordingState(nextRecordingState(state, 'ready')), MIN_CLIP_SECONDS * 1000);
      }
    };
    active.onstop = () => {
      if (!startupCancelled) {
        pending = { blob: new Blob(chunks, { type: mime }), mime, device, startedAt: started, seconds: (performance.now() - startedAt) / 1000 };
      }
      release();
      setRecordingState(nextRecordingState(state, 'ended'));
    };
    // If sharing ends in the browser, flush what was captured without waiting for another chunk.
    captured.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (recorder === active) finishRecording();
    }, { once: true });
    active.start(1000);
    setRecordingState(nextRecordingState(state, 'start'));
    startupTimer = setTimeout(finishRecording, STARTUP_TIMEOUT_MS);
    return null;
  } catch (error) {
    release();
    return (error as Error).name === 'NotAllowedError' ? null : copy.failed((error as Error).message);
  } finally {
    choosingSource = false;
  }
}

export function stopWorkspaceRecording(): void {
  if (state !== 'starting' && state !== 'recording') return;
  startupCancelled = state === 'starting';
  finishRecording();
}

function finishRecording() {
  clearTimeout(startupTimer);
  setRecordingState(nextRecordingState(state, 'stop'));
  if (recorder && recorder.state !== 'inactive') recorder.stop();
}

function release() {
  clearTimeout(startupTimer);
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  recorder = null;
  chunks = [];
  startupCancelled = false;
}
