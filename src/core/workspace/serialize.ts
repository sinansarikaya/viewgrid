import type { WorkspaceModel, ViewportState, SyncFlags, LayoutMode, AlignItemsMode, JustifyContentMode, Orientation, DeviceProfile, ViewportAppearance, CanvasViewState, GridConfiguration, InspectorViewState } from '../types';
import { CANVAS_BACKGROUNDS, DEFAULT_SYNC, MAX_VIEWPORTS, DEFAULT_VIEWPORT_APPEARANCE, DEFAULT_CANVAS_VIEW, DEFAULT_GRID_CONFIGURATION, DEFAULT_INSPECTOR_VIEW } from '../types';
import { validateDeviceProfile } from '../devices/schema';
import { safeHttpUrl } from '../security/framing';
import { clampZoom } from './layout';

export interface ParseResult {
  ok: boolean;
  model?: WorkspaceModel;
  errors: string[];
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';
const finite = (v: unknown, fallback: number, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

function parseAppearance(value: unknown): ViewportAppearance | undefined {
  if (!isObj(value)) return undefined;
  return {
    frame: typeof value.frame === 'boolean' ? value.frame : DEFAULT_VIEWPORT_APPEARANCE.frame,
    showName: typeof value.showName === 'boolean' ? value.showName : DEFAULT_VIEWPORT_APPEARANCE.showName,
    showViewport: typeof value.showViewport === 'boolean' ? value.showViewport : DEFAULT_VIEWPORT_APPEARANCE.showViewport,
    toolbar: ['always', 'hover', 'hidden'].includes(String(value.toolbar)) ? value.toolbar as ViewportAppearance['toolbar'] : DEFAULT_VIEWPORT_APPEARANCE.toolbar,
    shadow: typeof value.shadow === 'boolean' ? value.shadow : DEFAULT_VIEWPORT_APPEARANCE.shadow,
  };
}

function parseCanvas(value: unknown): CanvasViewState {
  const v = isObj(value) ? value : {};
  const pan = isObj(v.pan) ? v.pan : {};
  return {
    zoom: finite(v.zoom, DEFAULT_CANVAS_VIEW.zoom, 0.1, 2),
    pan: { x: finite(pan.x, 0, -100000, 100000), y: finite(pan.y, 0, -100000, 100000) },
    autoFit: typeof v.autoFit === 'boolean' ? v.autoFit : DEFAULT_CANVAS_VIEW.autoFit,
    rulers: typeof v.rulers === 'boolean' ? v.rulers : DEFAULT_CANVAS_VIEW.rulers,
    snap: typeof v.snap === 'boolean' ? v.snap : DEFAULT_CANVAS_VIEW.snap,
    spacing: Math.round(finite(v.spacing, DEFAULT_CANVAS_VIEW.spacing, 0, 160)),
    dotted: typeof v.dotted === 'boolean' ? v.dotted : DEFAULT_CANVAS_VIEW.dotted,
    background: (CANVAS_BACKGROUNDS as readonly unknown[]).includes(v.background) ? v.background as CanvasViewState['background'] : DEFAULT_CANVAS_VIEW.background,
    minimap: typeof v.minimap === 'boolean' ? v.minimap : DEFAULT_CANVAS_VIEW.minimap,
  };
}

function parseGrid(value: unknown): GridConfiguration {
  const v = isObj(value) ? value : {};
  const dimension = (input: unknown) => input === null ? null : Math.round(finite(input, 1, 1, 16));
  return { columns: dimension(v.columns), rows: dimension(v.rows) };
}

function parseInspector(value: unknown): InspectorViewState {
  const v = isObj(value) ? value : {};
  const sections = { ...DEFAULT_INSPECTOR_VIEW.sections };
  if (isObj(v.sections)) Object.entries(v.sections).slice(0, 32).forEach(([key, enabled]) => {
    if (/^[a-z][a-z0-9-]{0,40}$/i.test(key) && typeof enabled === 'boolean') sections[key] = enabled;
  });
  return {
    open: typeof v.open === 'boolean' ? v.open : DEFAULT_INSPECTOR_VIEW.open,
    tab: v.tab === 'layout' ? 'layout' : 'inspector',
    width: Math.round(finite(v.width, DEFAULT_INSPECTOR_VIEW.width, 240, 480)),
    sections,
  };
}

function parseViewport(v: unknown, errors: string[], i: number): ViewportState | null {
  if (!isObj(v)) {
    errors.push(`viewports[${i}] not an object`);
    return null;
  }
  if (typeof v.id !== 'string' || !v.id.trim()) {
    errors.push(`viewports[${i}].id missing`);
    return null;
  }
  let custom: DeviceProfile | undefined;
  if (v.custom !== undefined) {
    if (!isObj(v.custom)) {
      errors.push(`viewports[${i}].custom invalid`);
      return null;
    }
    if (validateDeviceProfile(v.custom).length || !Number.isFinite(v.custom.width) || Number(v.custom.width) > 10000 || Number(v.custom.height) > 10000) { errors.push(`viewports[${i}].custom invalid`); return null; }
    custom = v.custom as unknown as DeviceProfile;
  }
  if (typeof v.url === 'string' && v.url && v.url !== 'about:blank' && !safeHttpUrl(v.url)) { errors.push(`viewports[${i}].url invalid`); return null; }
  const out: ViewportState = {
    id: v.id,
    deviceId: typeof v.deviceId === 'string' ? v.deviceId : 'custom',
    orientation: v.orientation === 'landscape' ? 'landscape' : 'portrait',
    zoom: clampZoom(typeof v.zoom === 'number' && Number.isFinite(v.zoom) ? v.zoom : 1),
    minimized: !!v.minimized,
    hidden: !!v.hidden,
    url: typeof v.url === 'string' ? v.url : '',
  };
  if (custom !== undefined) out.custom = custom;
  if (v.colorScheme === 'auto' || v.colorScheme === 'dark' || v.colorScheme === 'light') {
    out.colorScheme = v.colorScheme;
  }
  if (typeof v.emulateMobile === 'boolean') {
    out.emulateMobile = v.emulateMobile;
  }
  if (typeof v.frameFinish === 'string') {
    out.frameFinish = v.frameFinish;
  }
  const appearance = parseAppearance(v.appearance);
  if (appearance) out.appearance = appearance;
  const position = isObj(v.position) ? v.position : null;
  if (position && typeof position.x === 'number' && typeof position.y === 'number' && Number.isFinite(position.x) && Number.isFinite(position.y)) {
    out.position = { x: Math.round(position.x), y: Math.round(position.y) };
  }
  return out;
}

/** Validates + normalizes an untrusted object (import / storage). */
export function parseWorkspace(input: unknown): ParseResult {
  const errors: string[] = [];
  if (!isObj(input)) return { ok: false, errors: ['not an object'] };
  if (input.schemaVersion !== 1) errors.push(`unsupported schemaVersion: ${String(input.schemaVersion)}`);
  const viewports: ViewportState[] = [];
  if (Array.isArray(input.viewports)) {
    input.viewports.slice(0, MAX_VIEWPORTS).forEach((v, i) => {
      const vp = parseViewport(v, errors, i);
      if (vp && viewports.some(existing => existing.id === vp.id)) errors.push(`duplicate viewport id: ${vp.id}`);
      else if (vp) viewports.push(vp);
    });
  }
  if (typeof input.url === 'string' && input.url && input.url !== 'about:blank' && !safeHttpUrl(input.url)) errors.push('invalid workspace URL');
  const sync: SyncFlags = { ...DEFAULT_SYNC };
  const syncIn = input.sync;
  if (isObj(syncIn)) {
    (Object.keys(sync) as (keyof SyncFlags)[]).forEach((k) => {
      if (typeof syncIn[k] === 'boolean') sync[k] = syncIn[k] as boolean;
    });
  }
  const model: WorkspaceModel = {
    schemaVersion: 1,
    name: typeof input.name === 'string' ? input.name : 'Workspace',
    url: typeof input.url === 'string' ? input.url : '',
    viewports,
    layout: (['grid', 'row', 'col', 'free'] as LayoutMode[]).includes(input.layout as LayoutMode)
      ? (input.layout as LayoutMode)
      : 'grid',
    alignItems: (['flex-start', 'center', 'flex-end'] as AlignItemsMode[]).includes(input.alignItems as AlignItemsMode)
      ? (input.alignItems as AlignItemsMode)
      : 'flex-start',
    justifyContent: (['flex-start', 'center', 'flex-end', 'space-between'] as JustifyContentMode[]).includes(input.justifyContent as JustifyContentMode)
      ? (input.justifyContent as JustifyContentMode)
      : 'flex-start',
    sync,
    theme: input.theme === 'light' ? 'light' : 'dark',
    frames: input.frames !== false,
    touchCursor: !!input.touchCursor,
    canvas: parseCanvas(input.canvas),
    grid: parseGrid(input.grid),
    inspector: parseInspector(input.inspector),
  };
  return { ok: errors.length === 0, model, errors };
}

export function serializeWorkspace(model: WorkspaceModel): string {
  return JSON.stringify(model, null, 2);
}

export function deserializeWorkspace(json: string): ParseResult {
  try {
    return parseWorkspace(JSON.parse(json));
  } catch (e) {
    return { ok: false, errors: [`invalid JSON: ${(e as Error).message}`] };
  }
}

export function defaultWorkspace(url = ''): WorkspaceModel {
  return {
    schemaVersion: 1,
    name: 'Workspace',
    url,
    viewports: [],
    layout: 'grid',
    alignItems: 'center',
    justifyContent: 'center',
    sync: { ...DEFAULT_SYNC },
    theme: 'dark',
    frames: true,
    touchCursor: true,
    canvas: structuredClone(DEFAULT_CANVAS_VIEW),
    grid: { ...DEFAULT_GRID_CONFIGURATION },
    inspector: structuredClone(DEFAULT_INSPECTOR_VIEW),
  };
}

export type { Orientation };
