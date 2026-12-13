import type { AlignItemsMode, GridConfiguration, JustifyContentMode, LayoutMode } from '../types';

export interface StageDevice {
  id: string;
  width: number;
  height: number;
  position?: { x: number; y: number };
}

export interface StageItem extends StageDevice {
  x: number;
  y: number;
}

export interface StageLayout {
  items: StageItem[];
  width: number;
  height: number;
}

export interface StageOptions {
  mode: LayoutMode;
  spacing?: number;
  padding?: number;
  grid?: GridConfiguration;
  alignItems?: AlignItemsMode;
  justifyContent?: JustifyContentMode;
}

export const MIN_CANVAS_ZOOM = 0.1;
export const MAX_CANVAS_ZOOM = 2;

export function clampCanvasZoom(zoom: number): number {
  return Number.isFinite(zoom) ? Math.min(MAX_CANVAS_ZOOM, Math.max(MIN_CANVAS_ZOOM, zoom)) : 1;
}

const alignedOffset = (available: number, actual: number, mode: AlignItemsMode | JustifyContentMode = 'flex-start') => {
  const remaining = Math.max(0, available - actual);
  if (mode === 'center') return remaining / 2;
  if (mode === 'flex-end') return remaining;
  return 0;
};

/** Computes unscaled, stable coordinates. Width/height include all visible device chrome. */
export function calculateStageLayout(devices: StageDevice[], options: StageOptions): StageLayout {
  const spacing = Math.max(0, options.spacing ?? 24);
  const padding = Math.max(0, options.padding ?? 24);
  if (!devices.length) return { items: [], width: padding * 2, height: padding * 2 };
  const safe = devices.map(device => ({
    ...device,
    width: Math.max(1, device.width),
    height: Math.max(1, device.height),
  }));

  if (options.mode === 'free') {
    const items = safe.map((device, index) => ({
      ...device,
      x: Math.max(0, device.position?.x ?? padding + (index % 3) * 32),
      y: Math.max(0, device.position?.y ?? padding + (index % 3) * 32),
    }));
    return {
      items,
      width: Math.max(padding * 2, ...items.map(item => item.x + item.width + padding)),
      height: Math.max(padding * 2, ...items.map(item => item.y + item.height + padding)),
    };
  }

  if (options.mode === 'row' || options.mode === 'col') {
    const horizontal = options.mode === 'row';
    const cross = Math.max(...safe.map(device => horizontal ? device.height : device.width));
    let main = padding;
    const items = safe.map(device => {
      const item = {
        ...device,
        x: horizontal ? main : padding + alignedOffset(cross, device.width, options.justifyContent),
        y: horizontal ? padding + alignedOffset(cross, device.height, options.alignItems) : main,
      };
      main += (horizontal ? device.width : device.height) + spacing;
      return item;
    });
    return {
      items,
      width: horizontal ? main - spacing + padding : cross + padding * 2,
      height: horizontal ? cross + padding * 2 : main - spacing + padding,
    };
  }

  const count = safe.length;
  const configuredRows = options.grid?.rows;
  const columns = Math.max(1, Math.min(count, configuredRows ? Math.ceil(count / configuredRows) : options.grid?.columns ?? Math.ceil(Math.sqrt(count))));
  const rows = Math.ceil(count / columns);
  const columnWidths = Array.from({ length: columns }, (_, column) => Math.max(...safe.filter((_, index) => index % columns === column).map(device => device.width)));
  const rowHeights = Array.from({ length: rows }, (_, row) => Math.max(...safe.filter((_, index) => Math.floor(index / columns) === row).map(device => device.height)));
  const xOffsets = columnWidths.map((_, index) => padding + columnWidths.slice(0, index).reduce((sum, width) => sum + width + spacing, 0));
  const yOffsets = rowHeights.map((_, index) => padding + rowHeights.slice(0, index).reduce((sum, height) => sum + height + spacing, 0));
  const items = safe.map((device, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    return {
      ...device,
      x: xOffsets[column]! + alignedOffset(columnWidths[column]!, device.width, options.justifyContent),
      y: yOffsets[row]! + alignedOffset(rowHeights[row]!, device.height, options.alignItems),
    };
  });
  return {
    items,
    width: columnWidths.reduce((sum, width) => sum + width, 0) + spacing * (columns - 1) + padding * 2,
    height: rowHeights.reduce((sum, height) => sum + height, 0) + spacing * (rows - 1) + padding * 2,
  };
}

export function calculateSmartFit(layout: StageLayout, available: { width: number; height: number }, margin = 24): { zoom: number; pan: { x: number; y: number } } {
  const width = Math.max(1, available.width - margin * 2);
  const height = Math.max(1, available.height - margin * 2);
  const zoom = clampCanvasZoom(Math.min(width / Math.max(1, layout.width), height / Math.max(1, layout.height)));
  return {
    zoom,
    pan: {
      x: Math.round((available.width - layout.width * zoom) / 2),
      y: Math.round((available.height - layout.height * zoom) / 2),
    },
  };
}

export function zoomCanvasAtPoint(
  current: { zoom: number; pan: { x: number; y: number } },
  nextZoom: number,
  point: { x: number; y: number },
): { zoom: number; pan: { x: number; y: number } } {
  const zoom = clampCanvasZoom(nextZoom);
  const ratio = zoom / current.zoom;
  return {
    zoom,
    pan: {
      x: point.x - (point.x - current.pan.x) * ratio,
      y: point.y - (point.y - current.pan.y) * ratio,
    },
  };
}

export function automaticLayoutsOverlap(items: StageItem[]): boolean {
  return items.some((a, index) => items.slice(index + 1).some(b =>
    a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
  ));
}
