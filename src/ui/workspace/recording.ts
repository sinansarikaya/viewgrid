import {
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
let recorder: MediaRecorder | null = null;
let stream: MediaStream | null = null;
let chunks: Blob[] = [];
let startedAt = 0;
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
  if (state !== 'idle') return null;
  const mime = pickRecordingMime((candidate) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(candidate));
  if (!mime || !navigator.mediaDevices?.getDisplayMedia) return copy.unsupported;
  let captured: MediaStream;
  try {
    captured = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'browser' }, audio: false });
  } catch (error) {
    return (error as Error).name === 'NotAllowedError' ? null : copy.failed((error as Error).message);
  }
  stream = captured;
  chunks = [];
  const started = new Date();
  recorder = new MediaRecorder(captured, { mimeType: mime });
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  recorder.onstop = () => {
    pending = { blob: new Blob(chunks, { type: mime }), mime, device, startedAt: started, seconds: (Date.now() - startedAt) / 1000 };
    release();
    setRecordingState(nextRecordingState(state, 'ended'));
  };
  // Stopping from the browser's own "Stop sharing" control must still save what was captured.
  captured.getVideoTracks()[0]?.addEventListener('ended', () => stopWorkspaceRecording());
  startedAt = Date.now();
  recorder.start(1000);
  setRecordingState(nextRecordingState(state, 'start'));
  return null;
}

export function stopWorkspaceRecording(): void {
  if (state !== 'recording' || !recorder) return;
  setRecordingState(nextRecordingState(state, 'stop'));
  if (recorder.state !== 'inactive') recorder.stop();
}

function release() {
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  recorder = null;
  chunks = [];
}
