import { describe, expect, it } from 'vitest';
import {
  exportedSeconds,
  formatElapsed,
  needsReencode,
  normalizeTrim,
  pickExportMime,
  nextRecordingState,
  pickRecordingMime,
  recordingFileName,
} from '../../src/core/capture/recording';

describe('recording helpers', () => {
  it('prefers VP9 WebM, falls back to VP8, and reports null when nothing is supported', () => {
    expect(pickRecordingMime(() => true)).toBe('video/webm;codecs=vp9');
    expect(pickRecordingMime((m) => m === 'video/webm;codecs=vp8')).toBe('video/webm;codecs=vp8');
    expect(pickRecordingMime(() => false)).toBeNull();
  });

  it('formats the timer as mm:ss and adds hours only past one hour', () => {
    expect(formatElapsed(0)).toBe('00:00');
    expect(formatElapsed(65_900)).toBe('01:05');
    expect(formatElapsed(3_600_000)).toBe('1:00:00');
    expect(formatElapsed(-5)).toBe('00:00');
  });

  it('builds a recording filename from the device and start time, with unsafe characters removed', () => {
    const name = recordingFileName({ device: 'Galaxy S23 / Ultra', startedAt: new Date(2026, 9, 27, 8, 5, 9), ext: 'webm' });
    expect(name).toBe('viewgrid_Galaxy-S23-Ultra_recording_20261027-080509.webm');
    expect(recordingFileName({ device: '///', startedAt: new Date(2026, 0, 1, 0, 0, 0), ext: 'webm' })).toMatch(/^viewgrid_workspace_recording_/);
  });

  it('only moves between states in the allowed order', () => {
    expect(nextRecordingState('idle', 'start')).toBe('starting');
    expect(nextRecordingState('starting', 'ready')).toBe('recording');
    expect(nextRecordingState('recording', 'start')).toBe('recording');
    expect(nextRecordingState('idle', 'stop')).toBe('idle');
    expect(nextRecordingState('recording', 'stop')).toBe('stopping');
    expect(nextRecordingState('stopping', 'ended')).toBe('idle');
    expect(nextRecordingState('recording', 'ended')).toBe('idle');
  });
});

describe('recording editor helpers', () => {
  it('picks native MP4 where the browser writes it and reports null otherwise', () => {
    expect(pickExportMime('mp4', (m) => m === 'video/mp4;codecs=avc1')).toBe('video/mp4;codecs=avc1');
    expect(pickExportMime('mp4', (m) => m.startsWith('video/webm'))).toBeNull();
    expect(pickExportMime('webm', () => true)).toBe('video/webm;codecs=vp9');
  });

  it('clamps the trim range and rejects clips shorter than the minimum', () => {
    expect(normalizeTrim(-3, 99, 12.34)).toEqual({ start: 0, end: 12.3 });
    expect(normalizeTrim(4, 4.2, 10)).toBeNull();
    expect(normalizeTrim(6, 2, 10)).toBeNull();
    expect(normalizeTrim(0, 5, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('keeps the original file unless trim, speed or container change', () => {
    const base = { start: 0, end: 10, speed: 1 as const, format: 'webm' as const };
    expect(needsReencode(base, 10, 'webm')).toBe(false);
    expect(needsReencode({ ...base, start: 1 }, 10, 'webm')).toBe(true);
    expect(needsReencode({ ...base, speed: 2 }, 10, 'webm')).toBe(true);
    expect(needsReencode({ ...base, format: 'mp4' }, 10, 'webm')).toBe(true);
    expect(exportedSeconds({ start: 2, end: 8, speed: 1.5 })).toBe(4);
  });
});
