import { describe, expect, it } from 'vitest';
import { createCaptureGate } from '../../src/core/capture/gate';

describe('createCaptureGate', () => {
  it('spaces task starts by the minimum gap and keeps order', async () => {
    let t = 0;
    const starts: number[] = [];
    const gate = createCaptureGate(550, () => t, async (ms) => { t += ms; });
    const results = await Promise.all([1, 2, 3].map((n) => gate(async () => { starts.push(t); return n; })));
    expect(results).toEqual([1, 2, 3]);
    expect(starts).toEqual([0, 550, 1100]);
  });

  it('keeps running after a failed task', async () => {
    let t = 0;
    const gate = createCaptureGate(100, () => t, async (ms) => { t += ms; });
    await expect(gate(async () => { throw new Error('quota'); })).rejects.toThrow('quota');
    await expect(gate(async () => 'ok')).resolves.toBe('ok');
    expect(t).toBe(100);
  });
});
