import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearPendingRecording,
  getPendingRecording,
  getRecordingState,
  isRecording,
  startWorkspaceRecording,
  stopWorkspaceRecording,
} from '../../src/ui/workspace/recording';

class TestRecorder {
  static isTypeSupported = () => true;
  static latest: TestRecorder;

  state = 'inactive';
  ondataavailable?: (event: { data: Blob }) => void;
  onstop?: () => void;

  constructor() {
    TestRecorder.latest = this;
  }

  start() {
    this.state = 'recording';
  }

  stop = vi.fn(() => {
    this.state = 'inactive';
    this.onstop?.();
  });

  emitChunk(chunk: Blob) {
    this.ondataavailable?.({ data: chunk });
  }
}

describe('workspace recording', () => {
  const track = Object.assign(new EventTarget(), { stop: vi.fn() });
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  const getDisplayMedia = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('MediaRecorder', TestRecorder);
    vi.stubGlobal('navigator', { mediaDevices: { getDisplayMedia } });
    getDisplayMedia.mockReset().mockResolvedValue(stream);
    track.stop.mockClear();
  });

  afterEach(() => {
    if (isRecording()) track.dispatchEvent(new Event('ended'));
    clearPendingRecording();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('offers the current tab and enables Stop only after the encoder is ready', async () => {
    expect(await startWorkspaceRecording('Desktop', 'en')).toBeNull();
    expect(getDisplayMedia).toHaveBeenCalledWith({
      video: { displaySurface: 'browser' }, audio: false, selfBrowserSurface: 'include',
    });
    TestRecorder.latest.emitChunk(new Blob());
    expect(getRecordingState()).toBe('starting');
    TestRecorder.latest.emitChunk(new Blob(['video data']));
    expect(getRecordingState()).toBe('starting');
    await vi.runOnlyPendingTimersAsync();
    expect(getRecordingState()).toBe('recording');
    stopWorkspaceRecording();
    expect(getPendingRecording()?.blob.size).toBe(10);
    expect(isRecording()).toBe(false);
    expect(track.stop).toHaveBeenCalledOnce();
  });

  it('ends sharing if the source never produces video data', async () => {
    await startWorkspaceRecording('Desktop', 'en');
    await vi.runOnlyPendingTimersAsync();
    expect(getPendingRecording()?.blob.size).toBe(0);
    expect(isRecording()).toBe(false);
    expect(track.stop).toHaveBeenCalledOnce();
  });

  it('cancels preparation immediately without opening an empty editor', async () => {
    await startWorkspaceRecording('Desktop', 'en');
    stopWorkspaceRecording();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(getPendingRecording()).toBeNull();
    expect(isRecording()).toBe(false);
  });

  it('opens one picker at a time and allows retry after cancellation', async () => {
    let cancel: (reason: Error) => void = () => {};
    getDisplayMedia.mockImplementationOnce(() => new Promise((_resolve, reject) => { cancel = reject; }));
    const first = startWorkspaceRecording('Desktop', 'en');
    await startWorkspaceRecording('Desktop', 'en');
    expect(getDisplayMedia).toHaveBeenCalledOnce();
    cancel(new DOMException('Cancelled', 'NotAllowedError'));
    expect(await first).toBeNull();
    await startWorkspaceRecording('Desktop', 'en');
    expect(getDisplayMedia).toHaveBeenCalledTimes(2);
    expect(isRecording()).toBe(true);
  });
});
