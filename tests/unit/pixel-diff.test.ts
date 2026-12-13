import { describe, expect, it } from 'vitest';
import { comparePixels } from '../../src/core/compare/pixel-diff';

const solid = (width: number, height: number, [r, g, b]: [number, number, number]) => {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) buf.set([r, g, b, 255], i * 4);
  return buf;
};

describe('comparePixels', () => {
  it('reports zero change for identical images', () => {
    const a = solid(4, 3, [10, 20, 30]);
    const result = comparePixels(a, solid(4, 3, [10, 20, 30]), 4, 3);
    expect(result.changedPixels).toBe(0);
    expect(result.changedPercent).toBe(0);
    expect(result.totalPixels).toBe(12);
  });

  it('counts a single changed pixel and marks it red in the diff image', () => {
    const a = solid(2, 2, [0, 0, 0]);
    const b = solid(2, 2, [0, 0, 0]);
    b.set([200, 0, 0, 255], 4);
    const result = comparePixels(a, b, 2, 2);
    expect(result.changedPixels).toBe(1);
    expect(result.changedPercent).toBe(25);
    expect(Array.from(result.rgba.slice(4, 8))).toEqual([220, 38, 38, 255]);
  });

  it('ignores differences within the tolerance', () => {
    const a = solid(2, 1, [100, 100, 100]);
    const b = solid(2, 1, [110, 95, 100]);
    expect(comparePixels(a, b, 2, 1, 16).changedPixels).toBe(0);
    expect(comparePixels(a, b, 2, 1, 4).changedPixels).toBe(2);
  });

  it('fades unchanged pixels to show the context without the changes', () => {
    const a = solid(1, 1, [50, 60, 70]);
    const result = comparePixels(a, solid(1, 1, [50, 60, 70]), 1, 1);
    expect(Array.from(result.rgba)).toEqual([50, 60, 70, 64]);
  });

  it('rejects dimensions that do not match the buffers', () => {
    const a = solid(2, 2, [0, 0, 0]);
    expect(() => comparePixels(a, a, 3, 2)).toThrow(RangeError);
    expect(() => comparePixels(a, a, 0, 2)).toThrow(RangeError);
    expect(() => comparePixels(a, a, 1.5, 2)).toThrow(RangeError);
  });
});
