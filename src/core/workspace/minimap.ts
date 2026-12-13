import type { StageLayout } from './stage';

export interface MinimapRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MinimapGeometry {
  /** Minimap pixels per stage pixel. */
  scale: number;
  width: number;
  height: number;
  devices: Array<MinimapRect & { id: string }>;
  /** The visible part of the canvas, clipped to the map. */
  view: MinimapRect;
  /** Map origin in stage coordinates: the map covers the stage and the current view together. */
  origin: { x: number; y: number };
  /** True when part of a device lies outside the visible window; otherwise the map adds nothing. */
  overflow: boolean;
}

/**
 * Scales the stage and the visible window into a box of at most `max` pixels. The map covers the union of
 * both, so a view panned far away from the devices is still shown as a rectangle next to them.
 */
export function minimapGeometry(
  layout: StageLayout,
  viewport: { width: number; height: number },
  pan: { x: number; y: number },
  max: { width: number; height: number },
): MinimapGeometry | null {
  if (!layout.items.length || viewport.width <= 0 || viewport.height <= 0) return null;
  // The stage is translated by `pan`; the window therefore shows stage coordinates starting at -pan.
  const viewX = -pan.x, viewY = -pan.y;
  const minX = Math.min(0, viewX), minY = Math.min(0, viewY);
  const maxX = Math.max(layout.width, viewX + viewport.width), maxY = Math.max(layout.height, viewY + viewport.height);
  const spanW = Math.max(1, maxX - minX), spanH = Math.max(1, maxY - minY);
  const scale = Math.min(max.width / spanW, max.height / spanH);
  const map = (x: number, y: number, w: number, h: number): MinimapRect => ({
    x: Math.round((x - minX) * scale * 10) / 10,
    y: Math.round((y - minY) * scale * 10) / 10,
    width: Math.max(1, Math.round(w * scale * 10) / 10),
    height: Math.max(1, Math.round(h * scale * 10) / 10),
  });
  return {
    scale,
    width: Math.round(spanW * scale),
    height: Math.round(spanH * scale),
    devices: layout.items.map(item => ({ id: item.id, ...map(item.x, item.y, item.width, item.height) })),
    view: map(viewX, viewY, viewport.width, viewport.height),
    origin: { x: minX, y: minY },
    overflow: layout.items.some(item => item.x < viewX || item.y < viewY || item.x + item.width > viewX + viewport.width || item.y + item.height > viewY + viewport.height),
  };
}

/** Pan that centres the window on a point of the map. */
export function panForMinimapPoint(
  geometry: Pick<MinimapGeometry, 'scale' | 'origin'>,
  point: { x: number; y: number },
  viewport: { width: number; height: number },
): { x: number; y: number } {
  const stageX = geometry.origin.x + point.x / geometry.scale;
  const stageY = geometry.origin.y + point.y / geometry.scale;
  return { x: Math.round(viewport.width / 2 - stageX), y: Math.round(viewport.height / 2 - stageY) };
}
