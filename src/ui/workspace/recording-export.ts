import type { RecordingEdit } from '../../core/capture/recording';

function once(target: EventTarget, event: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new DOMException('Export cancelled', 'AbortError'));
    if (signal.aborted) { abort(); return; }
    target.addEventListener(event, () => resolve(), { once: true });
    target.addEventListener('error', () => reject(new Error('VIDEO_DECODE_FAILED')), { once: true });
    signal.addEventListener('abort', abort, { once: true });
  });
}

/**
 * Re-encodes a clip with the browser's own MediaRecorder: the source plays (muted) at the chosen speed,
 * each frame is drawn to a canvas, and the canvas stream is recorded in the target container. The work
 * runs in real time divided by the speed, and needs this tab to stay visible.
 */
export async function reencodeRecording(
  source: Blob,
  edit: Pick<RecordingEdit, 'start' | 'end' | 'speed'>,
  mime: string,
  onProgress: (ratio: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  // A separate copy with a plain container type: a second media element reading the same recorder blob
  // through another object URL failed with ERR_REQUEST_RANGE_NOT_SATISFIABLE in Chromium.
  const copy = new Blob([await source.arrayBuffer()], { type: source.type.split(';')[0] || 'video/webm' });
  const url = URL.createObjectURL(copy);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  let recorder: MediaRecorder | null = null;
  try {
    await once(video, 'loadeddata', signal);
    video.currentTime = edit.start;
    await once(video, 'seeked', signal);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context || !canvas.width || !canvas.height) throw new Error('VIDEO_DECODE_FAILED');
    context.drawImage(video, 0, 0);
    const chunks: Blob[] = [];
    const active = new MediaRecorder(canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: 8_000_000 });
    recorder = active;
    active.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
    const stopped = new Promise<void>((resolve) => { active.onstop = () => resolve(); });
    active.start(500);
    video.playbackRate = edit.speed;

    await new Promise<void>((resolve, reject) => {
      const finish = () => { video.pause(); resolve(); };
      const abort = () => { video.pause(); reject(new DOMException('Export cancelled', 'AbortError')); };
      signal.addEventListener('abort', abort, { once: true });
      const step = () => {
        if (signal.aborted) return;
        context.drawImage(video, 0, 0);
        onProgress(Math.min(1, (video.currentTime - edit.start) / (edit.end - edit.start)));
        if (video.currentTime >= edit.end || video.ended) { finish(); return; }
        // requestVideoFrameCallback never fires for a video that is not in the document.
        window.requestAnimationFrame(step);
      };
      video.addEventListener('ended', finish, { once: true });
      video.play().then(step, reject);
    });
    active.stop();
    await stopped;
    onProgress(1);
    return new Blob(chunks, { type: mime.split(';')[0] });
  } finally {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
