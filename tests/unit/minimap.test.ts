import { describe, expect, it } from 'vitest';
import { minimapGeometry, panForMinimapPoint } from '../../src/core/workspace/minimap';
import { parseWorkspace } from '../../src/core/workspace/serialize';
import { DEFAULT_CANVAS_VIEW } from '../../src/core/types';

const layout = {
  width: 1000,
  height: 500,
  items: [
    { id: 'a', x: 0, y: 0, width: 400, height: 500 },
    { id: 'b', x: 600, y: 100, width: 400, height: 300 },
  ],
};

describe('workspace minimap', () => {
  it('fits the stage and the visible window into the box', () => {
    const map = minimapGeometry(layout, { width: 500, height: 250 }, { x: 0, y: 0 }, { width: 200, height: 120 })!;
    expect(map.scale).toBeCloseTo(0.2);
    expect(map.width).toBe(200);
    expect(map.height).toBe(100);
    expect(map.devices[1]).toEqual({ id: 'b', x: 120, y: 20, width: 80, height: 60 });
    expect(map.view).toEqual({ x: 0, y: 0, width: 100, height: 50 });
    expect(map.overflow).toBe(true);
    expect(minimapGeometry(layout, { width: 1000, height: 500 }, { x: 0, y: 0 }, { width: 200, height: 120 })!.overflow).toBe(false);
  });

  it('keeps a view panned away from the devices on the map', () => {
    const map = minimapGeometry(layout, { width: 500, height: 250 }, { x: 600, y: 0 }, { width: 200, height: 120 })!;
    expect(map.origin.x).toBe(-600);
    expect(map.view.x).toBe(0);
    expect(map.devices[0]!.x).toBeGreaterThan(map.view.x + map.view.width - 1);
  });

  it('centres the window on a clicked point', () => {
    const map = minimapGeometry(layout, { width: 500, height: 250 }, { x: 0, y: 0 }, { width: 200, height: 120 })!;
    // Map point (160, 50) is stage (800, 250); centring a 500 × 250 window there pans by (-550, -125).
    expect(panForMinimapPoint(map, { x: 160, y: 50 }, { width: 500, height: 250 })).toEqual({ x: -550, y: -125 });
  });

  it('returns nothing without devices', () => {
    expect(minimapGeometry({ width: 0, height: 0, items: [] }, { width: 500, height: 250 }, { x: 0, y: 0 }, { width: 200, height: 120 })).toBeNull();
  });

  it('persists background and minimap choices and rejects unknown backgrounds', () => {
    const base = { schemaVersion: 1, name: 'T', url: 'https://example.com', layout: 'grid', theme: 'dark', frames: true, sync: {}, viewports: [] };
    expect(parseWorkspace({ ...base, canvas: { background: 'sky', minimap: false } }).model?.canvas).toMatchObject({ background: 'sky', minimap: false });
    expect(parseWorkspace({ ...base, canvas: { background: 'url(javascript:1)' } }).model?.canvas?.background).toBe(DEFAULT_CANVAS_VIEW.background);
  });
});
