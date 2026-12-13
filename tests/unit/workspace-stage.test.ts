import { describe, expect, it } from 'vitest';
import { automaticLayoutsOverlap, calculateSmartFit, calculateStageLayout, clampCanvasZoom, zoomCanvasAtPoint } from '../../src/core/workspace/stage';

const devices = [
  { id: 'phone', width: 220, height: 500 },
  { id: 'tablet', width: 410, height: 590 },
  { id: 'desktop', width: 640, height: 400 },
];

describe('professional canvas stage', () => {
  it('does not overlap devices in automatic layouts and retains actual proportions', () => {
    for (const mode of ['grid', 'row', 'col'] as const) {
      const layout = calculateStageLayout(devices, { mode, spacing: 20 });
      expect(automaticLayoutsOverlap(layout.items)).toBe(false);
      expect(layout.items[0]).toMatchObject({ width: 220, height: 500 });
    }
  });

  it('honours explicit grid columns, rows, alignment and freeform positions', () => {
    const grid = calculateStageLayout(devices, { mode: 'grid', grid: { columns: 2, rows: 2 }, alignItems: 'center', justifyContent: 'center' });
    expect(grid.items.map(item => [item.x, item.y])).toEqual([[234, 69], [688, 24], [24, 638]]);
    const free = calculateStageLayout(devices, { mode: 'free' });
    expect(free.items[1]).toMatchObject({ x: 56, y: 56 });
  });

  it('fits the full measured stage with one global scale and centers it', () => {
    const layout = calculateStageLayout(devices, { mode: 'grid', grid: { columns: 2, rows: null } });
    const fit = calculateSmartFit(layout, { width: 900, height: 800 }, 20);
    expect(fit.zoom).toBeGreaterThan(0);
    expect(fit.zoom).toBeLessThanOrEqual(2);
    expect(fit.pan.x).toBe(Math.round((900 - layout.width * fit.zoom) / 2));
    expect(fit.pan.y).toBe(Math.round((800 - layout.height * fit.zoom) / 2));
  });

  it('keeps the pointed canvas coordinate stable while zooming', () => {
    const next = zoomCanvasAtPoint({ zoom: 0.5, pan: { x: 20, y: 30 } }, 1, { x: 200, y: 150 });
    expect(next).toEqual({ zoom: 1, pan: { x: -160, y: -90 } });
    expect(clampCanvasZoom(0)).toBe(0.1);
    expect(clampCanvasZoom(5)).toBe(2);
  });
});

