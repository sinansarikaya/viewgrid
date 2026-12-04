import { describe, expect, it } from 'vitest';
import { fullPageScrollSteps } from '../../src/core/capture/fullpage';

describe('fullPageScrollSteps', () => {
  it('covers the document top to bottom and aligns the last tile to the bottom edge', () => {
    expect(fullPageScrollSteps(1000, 400)).toEqual([0, 400, 600]);
  });

  it('needs one tile when the page fits the viewport', () => {
    expect(fullPageScrollSteps(300, 400)).toEqual([0]);
    expect(fullPageScrollSteps(400, 400)).toEqual([0]);
  });

  it('starts a second tile when the page is just taller than the viewport', () => {
    expect(fullPageScrollSteps(800, 400)).toEqual([0, 400]);
  });

  it('never produces a step past the document end and never repeats an offset', () => {
    for (const [height, view] of [[5000, 812], [2001, 800], [1234, 300]] as const) {
      const steps = fullPageScrollSteps(height, view);
      expect(steps[0]).toBe(0);
      expect(steps[steps.length - 1]).toBe(height - view);
      expect(new Set(steps).size).toBe(steps.length);
      expect(steps.every((y) => y <= height - view)).toBe(true);
    }
  });

  it('falls back to a single tile for a non-positive viewport height', () => {
    expect(fullPageScrollSteps(1000, 0)).toEqual([0]);
  });
});
