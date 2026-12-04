export type RecordingFormat = 'webm' | 'mp4';

/** Container preference order. WebM is the one MediaRecorder writes in both Chromium and Firefox. */
export const RECORDING_MIME_CANDIDATES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'] as const;

/** Returns the first supported container, or null when the browser cannot record at all. */
export function pickRecordingMime(isSupported: (mime: string) => boolean): string | null {
  return RECORDING_MIME_CANDIDATES.find((mime) => isSupported(mime)) ?? null;
}

/** mm:ss for the recording timer; hours appear only past one hour. */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/** Filename in the same pattern as screenshots, with the container extension of the recording. */
export function recordingFileName(parts: { device: string; startedAt: Date; ext: RecordingFormat }): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const d = parts.startedAt;
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const safe = parts.device.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'workspace';
  return `viewgrid_${safe}_recording_${stamp}.${parts.ext}`;
}

export type RecordingState = 'idle' | 'recording' | 'stopping';

/** Pure transition table so the UI cannot start a second recording or stop an idle one. */
export function nextRecordingState(state: RecordingState, event: 'start' | 'stop' | 'ended'): RecordingState {
  if (state === 'idle' && event === 'start') return 'recording';
  if (state === 'recording' && event === 'stop') return 'stopping';
  if ((state === 'recording' || state === 'stopping') && event === 'ended') return 'idle';
  return state;
}

/** MP4 is written natively by recent Chromium (H.264); Firefox's MediaRecorder offers WebM only. */
export const MP4_MIME_CANDIDATES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'] as const;

export function pickExportMime(format: RecordingFormat, isSupported: (mime: string) => boolean): string | null {
  const candidates: readonly string[] = format === 'mp4' ? MP4_MIME_CANDIDATES : RECORDING_MIME_CANDIDATES;
  return candidates.find((mime) => isSupported(mime)) ?? null;
}

export const RECORDING_SPEEDS = [1, 1.5, 2] as const;
export type RecordingSpeed = (typeof RECORDING_SPEEDS)[number];
/** Shortest clip the editor exports, in seconds. */
export const MIN_CLIP_SECONDS = 0.5;

export interface RecordingEdit {
  start: number;
  end: number;
  speed: RecordingSpeed;
  format: RecordingFormat;
}

/** Clamps a trim range to the recording; null when the range is shorter than the minimum clip. */
export function normalizeTrim(start: number, end: number, duration: number): { start: number; end: number } | null {
  if (![start, end, duration].every(Number.isFinite) || duration <= 0) return null;
  const s = Math.min(Math.max(0, start), duration);
  const e = Math.min(Math.max(0, end), duration);
  return e - s >= MIN_CLIP_SECONDS ? { start: Math.round(s * 10) / 10, end: Math.round(e * 10) / 10 } : null;
}

/** Length of the exported clip in seconds. */
export function exportedSeconds(edit: Pick<RecordingEdit, 'start' | 'end' | 'speed'>): number {
  return Math.max(0, (edit.end - edit.start) / edit.speed);
}

/** The original file is kept byte for byte unless the user trimmed, sped up or changed the container. */
export function needsReencode(edit: RecordingEdit, duration: number, sourceFormat: RecordingFormat): boolean {
  return edit.format !== sourceFormat || edit.speed !== 1 || edit.start > 0.05 || edit.end < duration - 0.05;
}
