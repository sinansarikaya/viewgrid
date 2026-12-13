import { create } from 'zustand';
import { localAnalysisUrlSchema } from '../../lib/validation/local-analysis';
import type { AnalysisBatch } from '../../core/analysis/schema';
import { summarizeAnalysis, type AnalysisFailureCounts, type AnalysisSectionStates } from '../../core/analysis/summary';
import {
  DEFAULT_SYNC,
  type DeviceProfile,
  type Issue,
  type LayoutMode,
  type AlignItemsMode,
  type JustifyContentMode,
  type ViewportState,
  type WorkspaceModel,
  MAX_VIEWPORTS,
  DEFAULT_CANVAS_VIEW,
  DEFAULT_GRID_CONFIGURATION,
  DEFAULT_INSPECTOR_VIEW,
  DEFAULT_VIEWPORT_APPEARANCE,
  type CanvasViewState,
  type GridConfiguration,
  type InspectorViewState,
  type ViewportAppearance,
} from '../../core/types';
import { BUILTIN_DEVICES, BUILTIN_PRESETS } from '../../core/devices/builtin';
import { mergeDeviceDb } from '../../core/devices/merge';
import { makeCustomDevice } from '../../core/devices/schema';
import {
  autoAlignPositions,
  canAddViewports,
  clampZoom,
  duplicateViewport,
  effectiveSize,
  gridColumns,
  moveViewport,
  nextHidden,
  nextMinimized,
  rotated,
  swapOrientation,
} from '../../core/workspace/layout';
import { defaultWorkspace, parseWorkspace } from '../../core/workspace/serialize';
import { uid } from '../../core/util/id';
import { b } from '../../platform/browser';
import { detectBrowserLanguage } from '../common/language';
import { hasHostAccess } from './bridge';
import { fitGridZooms, fitWorkspaceZoom } from '../../core/workspace/fit';
import { clampCanvasZoom } from '../../core/workspace/stage';
import { BEFORE_REORDER } from './reorder-events';
import {
  duplicateDeviceGroup as duplicateDeviceGroupCore,
  nextCopyName,
  renameDeviceGroup as renameDeviceGroupCore,
} from '../../core/devices/groups';

export interface StoreState {
  model: WorkspaceModel;
  customDevices: DeviceProfile[];
    favoriteDeviceIds: string[];
    recentDeviceIds: string[];
    deviceGroups: Record<string, string[]>;
    toggleDeviceFavorite(id: string): void;
    saveDeviceGroup(name: string, ids: string[]): void;
    deleteDeviceGroup(name: string): void;
    renameDeviceGroup(from: string, to: string): void;
    duplicateDeviceGroup(name: string): void;
  savedWorkspaces: Record<string, WorkspaceModel>;
  focusedId: string | null;
  focusMode: boolean;
  focusSnapshot: { layout: LayoutMode; canvas: CanvasViewState; focusedId: string | null } | null;
  historyPast: WorkspaceModel[];
  historyFuture: WorkspaceModel[];
  starterFitPending: boolean;
  fitZooms: Record<string, number>;
  issues: Issue[];
  scanning: boolean;
  scanId: string | null;
  scanCoverage: Record<string, number>;
  scanPending: string[];
  scanFailed: string[];
  scanFailureReasons: Record<string,'timeout'|'unreachable'|'message'|'measurement'>;
  scanNotice: 'no-target'|'permission'|'cancelled'|null;
  scanTruncated: string[];
  scannedAt: number | null;
  pickerOpen: boolean;
  drawerOpen: boolean;
  toast: string | null;
  granted: boolean;
  urlDraft: string;
  previewGeneration: number;
  analysisRevision: number;
  analysisSummary: { url: string; generation: number; counts: AnalysisFailureCounts; sections: AnalysisSectionStates } | null;
  setAnalysisSummary(batch: AnalysisBatch | null): void;
  language: 'tr' | 'en' | 'no';
  languageExplicitlySet?: boolean;

  // derived helpers
  profileOf(v: ViewportState): DeviceProfile;
  visibleViewports(): ViewportState[];

  // actions
  setLanguage(lang: 'tr' | 'en' | 'no'): void;
  fitToScreen(announce?: boolean): void;
  setAllZoom(zoom: number): void;
  hydrate(): Promise<void>;
  persist(): Promise<boolean>;
  setGranted(v: boolean): void;
  setUrlDraft(u: string): void;
  applyUrl(u: string): void;
  addDevice(profile: DeviceProfile, orientation?: ViewportState['orientation']): void;
  addPreset(name: string): void;
  addCustom(input: { name: string; width: number; height: number; dpr?: number }): void;
  removeViewport(id: string): void;
  duplicate(id: string): void;
  toggleHidden(id: string): void;
  toggleMinimized(id: string): void;
  toggleOrientation(id: string): void;
  setZoom(id: string, zoom: number): void;
  setLayout(mode: LayoutMode): void;
  setAlignItems(mode: AlignItemsMode): void;
  setJustifyContent(mode: JustifyContentMode): void;
  setPosition(id: string, pos: { x: number; y: number }): void;
  beginPositionHistory(): void;
  updateViewportDevice(id: string, patch: { name?: string; width?: number; height?: number; devicePixelRatio?: number }): void;
  applyViewportPreset(id: string, deviceId: string): void;
  resetViewportToDefault(id: string): void;
  resetLayout(): void;
  autoAlignAll(): void;
  reorder(from: number, to: number): void;
  reorderById(fromId: string, toId: string): void;
  focus(id: string | null): void;
  toggleFocusMode(): void;
  setCanvasZoom(zoom: number): void;
  setCanvasPan(pan: { x: number; y: number }): void;
  setCanvasState(patch: Partial<CanvasViewState>): void;
  setGridConfiguration(patch: Partial<GridConfiguration>): void;
  setInspectorState(patch: Partial<InspectorViewState>): void;
  openInspector(id?: string): void;
  setViewportAppearance(id: string, patch: Partial<ViewportAppearance>): void;
  setPrimaryViewport(id: string): void;
  undo(): void;
  redo(): void;
  renameSaved(from: string, to: string): void;
  duplicateSaved(name: string): void;
  setSync(channel: keyof WorkspaceModel['sync'], value: boolean): void;
  setAllSync(value: boolean): void;
  toggleTheme(): void;
  toggleFrames(): void;
  setIssues(issues: Issue[]): void;
  mergeScanResult(viewportId: string, issues: Omit<Issue, 'viewportId'>[]): void;
  clearIssues(): void;
  setScanning(v: boolean): void;
  setPickerOpen(v: boolean): void;
  setDrawerOpen(v: boolean): void;
  compareOpen: boolean;
  compareMode?: 'split' | 'curtain' | 'side-by-side' | 'figma';
  setCompareOpen(v: boolean, mode?: 'split' | 'curtain' | 'side-by-side' | 'figma'): void;
  setCompareMode(mode: 'split' | 'curtain' | 'side-by-side' | 'figma'): void;
  benchmarkOpen: boolean;
  setBenchmarkOpen(v: boolean): void;
  settingsOpen: boolean;
  setSettingsOpen(v: boolean): void;
  shortcuts: Record<string, string>;
  setShortcut(action: string, keyCombo: string): void;
  resetShortcuts(): void;
  bypassCacheOnLoad: boolean;
  setBypassCacheOnLoad(v: boolean): void;
  setColorScheme(id: string, scheme: 'auto' | 'dark' | 'light'): void;
  setEmulateMobile(id: string, enabled: boolean): void;
  setFrameFinish(id: string, finish: string): void;
  toggleTouchCursor(): void;
  showToast(msg: string): void;
  saveAs(name: string): Promise<void>;
  loadSaved(name: string): void;
  deleteSaved(name: string): void;
  setViewportUrl(id: string, url: string): void;
  reloadAllFrames(): void;
}

export const DEFAULT_SHORTCUTS: Record<string, string> = {
  openWorkspace: 'Alt+Shift+V',
  reloadAll: 'Shift+R',
  hardReload: 'Shift+B',
  addDevice: 'a',
  focusMode: 'f',
  toggleFrames: 'Shift+F',
  shotFocused: 'c',
  shotAll: 'Shift+C',
  compare: 'Shift+D',
};

const KEY = 'viewgrid.store.v1';

/** Shape of the stored record before validation; every field is checked where it is read. */
interface PersistedStore {
  model?: unknown;
  customDevices?: unknown;
  favoriteDeviceIds?: unknown;
  recentDeviceIds?: unknown;
  deviceGroups?: unknown;
  savedWorkspaces?: unknown;
  languageExplicitlySet?: unknown;
  language?: unknown;
  shortcuts?: unknown;
  bypassCacheOnLoad?: unknown;
}

export { detectBrowserLanguage };

function defaultLanguage(): 'tr' | 'en' | 'no' {
  return detectBrowserLanguage();
}

function persistPayload(s: StoreState) {
  return {
    model: s.model,
    customDevices: s.customDevices,
      favoriteDeviceIds: s.favoriteDeviceIds,
      recentDeviceIds: s.recentDeviceIds,
      deviceGroups: s.deviceGroups,
    savedWorkspaces: s.savedWorkspaces,
    language: s.language,
    languageExplicitlySet: s.languageExplicitlySet,
    shortcuts: s.shortcuts,
    bypassCacheOnLoad: s.bypassCacheOnLoad,
    granted: undefined, // permission state is queried, not persisted
  };
}

let saveTimer: number | undefined;
function schedulePersist(get: () => StoreState) {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => void get().persist(), 800);
}

function remember(state: StoreState) {
  const serialized = JSON.stringify(state.model);
  const previous = state.historyPast.at(-1);
  if (previous && JSON.stringify(previous) === serialized) return;
  useStore.setState({
    historyPast: [...state.historyPast, structuredClone(state.model)].slice(-50),
    historyFuture: [],
  });
}

export const useStore = create<StoreState>((set, get) => ({
  model: defaultWorkspace(),
  customDevices: [],
    favoriteDeviceIds: [],
    recentDeviceIds: [],
    deviceGroups: {},
  savedWorkspaces: {},
  focusedId: null,
  focusMode: false,
  focusSnapshot: null,
  historyPast: [],
  historyFuture: [],
  starterFitPending: false,
  fitZooms: {},
  issues: [],
  scanning: false,
  scanCoverage: {}, scanId: null, scanPending: [], scanFailed: [], scanTruncated: [], scannedAt: null,
  scanFailureReasons: {}, scanNotice:null,
  pickerOpen: false,
  drawerOpen: false,
  compareOpen: false,
  compareMode: 'split',
  benchmarkOpen: false,
  settingsOpen: false,
  shortcuts: { ...DEFAULT_SHORTCUTS },
  bypassCacheOnLoad: false,
  toast: null,
  granted: true,
  urlDraft: '',
  previewGeneration: 0,
  analysisRevision: 0,
  analysisSummary: null,
  setAnalysisSummary(batch) {
    const state = get();
    const current = localAnalysisUrlSchema.safeParse(state.model.url);
    const requested = batch ? localAnalysisUrlSchema.safeParse(batch.requestedUrl) : null;
    const result = batch && current.success && requested?.success && requested.data === current.data ? summarizeAnalysis(batch) : null;
    set({ analysisSummary: result ? { url: state.model.url, generation: state.previewGeneration, counts: result.counts, sections: result.sectionStates } : null });
  },
  language: defaultLanguage(),

  setSettingsOpen(v) {
    set({ settingsOpen: v });
  },
  setShortcut(action, keyCombo) {
    set((s) => ({ shortcuts: { ...s.shortcuts, [action]: keyCombo } }));
    schedulePersist(get);
  },
  resetShortcuts() {
    set({ shortcuts: { ...DEFAULT_SHORTCUTS } });
    schedulePersist(get);
  },
  setBypassCacheOnLoad(v) {
    set({ bypassCacheOnLoad: v });
    schedulePersist(get);
  },

  profileOf(v) {
    if (v.custom) return v.custom;
    const { devices } = mergeDeviceDb(get().customDevices);
    return devices.find((d) => d.id === v.deviceId) ?? BUILTIN_DEVICES[0]!;
  },

  visibleViewports() {
    const { model, focusMode, focusedId, fitZooms } = get();
    const visible = model.viewports.filter(viewport => !viewport.hidden && (!focusMode || !focusedId || viewport.id === focusedId));
    return visible.map(viewport => fitZooms[viewport.id] === undefined ? viewport : { ...viewport, zoom: fitZooms[viewport.id]! });
  },

  async hydrate() {
    let seeded = false;
    let model = defaultWorkspace();
    let customDevices: DeviceProfile[] = [];
      let favoriteDeviceIds: string[] = [];
      let recentDeviceIds: string[] = [];
      let deviceGroups: Record<string, string[]> = {};
    let savedWorkspaces: Record<string, WorkspaceModel> = {};
    let language: 'tr' | 'en' | 'no' = defaultLanguage();
    let languageExplicitlySet = false;
    let shortcuts: Record<string, string> = { ...DEFAULT_SHORTCUTS };
    let bypassCacheOnLoad = false;
    try {
      const raw = await b.storage!.local.get(KEY);
      const data = raw[KEY] as PersistedStore | undefined;
      if (data) {
        const parsed = parseWorkspace(data.model);
        if (parsed.ok && parsed.model) model = parsed.model;
        if (Array.isArray(data.customDevices)) customDevices = data.customDevices;
          const ids = (value: unknown): string[] => Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length < 120))].slice(0, 200) : [];
          favoriteDeviceIds = ids(data.favoriteDeviceIds);
          recentDeviceIds = ids(data.recentDeviceIds).slice(0, 12);
          if (data.deviceGroups && typeof data.deviceGroups === 'object') {
            deviceGroups = Object.fromEntries(Object.entries(data.deviceGroups).filter(([name]) => name.trim().length > 0 && name.length <= 60).slice(0, 20).map(([name, value]) => [name, ids(value).slice(0, 16)]));
          }
        // Saved layouts pass the same validation as the active workspace; damaged entries are dropped.
        if (data.savedWorkspaces && typeof data.savedWorkspaces === 'object') {
          savedWorkspaces = Object.fromEntries(Object.entries(data.savedWorkspaces).flatMap(([name, value]) => {
            const parsed = parseWorkspace(value);
            return parsed.ok && parsed.model ? [[name, parsed.model]] : [];
          }));
        }
        if (data.languageExplicitlySet && (data.language === 'tr' || data.language === 'en' || data.language === 'no')) {
          language = data.language;
          languageExplicitlySet = true;
        } else {
          language = defaultLanguage();
        }
        if (data.shortcuts && typeof data.shortcuts === 'object') {
          const stored = Object.entries(data.shortcuts).filter((entry): entry is [string, string] => typeof entry[1] === 'string');
          shortcuts = { ...DEFAULT_SHORTCUTS, ...Object.fromEntries(stored) };
        }
        if (typeof data.bypassCacheOnLoad === 'boolean') {
          bypassCacheOnLoad = data.bypassCacheOnLoad;
        }
      }
    } catch {
      /* first run */
    }
    // URL from query string (?url=)
    const qs = new URLSearchParams(location.search);
    const urlParam = qs.get('url');
    if (urlParam) {
      model = { ...model, url: urlParam, viewports: model.viewports.map((v) => ({ ...v, url: urlParam })) };
      if (model.viewports.length === 0) {
        seeded = true;
        // seed a sensible starter set on first launch with a URL
        model.viewports = ['iphone-15-pro', 'ipad-air', 'laptop-1280', 'desktop-1080p'].map((deviceId) => ({
          id: uid('vp'),
          deviceId,
          orientation: BUILTIN_DEVICES.find((d) => d.id === deviceId)!.defaultOrientation,
          zoom: 0.5,
          minimized: false,
          hidden: false,
          url: urlParam,
        }));
      }
    }
    let granted = true;
    try {
      const check = await hasHostAccess();
      if (typeof check === 'boolean') granted = check;
    } catch {
      granted = true;
    }
    set({
      model,
      analysisSummary: null,
      starterFitPending: seeded,
      fitZooms: {},
      customDevices,
        favoriteDeviceIds,
        recentDeviceIds,
        deviceGroups,
      savedWorkspaces,
      granted,
      urlDraft: model.url,
      language,
      languageExplicitlySet,
      shortcuts,
      bypassCacheOnLoad,
    });
    document.documentElement.dataset.theme = model.theme;
    // Only the new starter workspace is fitted automatically. Saved zooms remain untouched.
  },

  async persist() {
    try {
      await b.storage!.local.set({ [KEY]: persistPayload(get()) });
      return true;
    } catch {
      const message = {
        en: 'ViewGrid could not save changes to browser storage.',
        tr: 'ViewGrid değişiklikleri tarayıcı depolamasına kaydedemedi.',
        no: 'ViewGrid kunne ikke lagre endringene i nettleseren.',
      };
      get().showToast(message[get().language]);
      return false;
    }
  },

  setGranted(v) {
    set({ granted: v });
    void get().persist();
  },
  setLanguage(lang) {
    set({ language: lang, languageExplicitlySet: true });
    schedulePersist(get);
  },
  setAllZoom(zoom) {
    const z = clampZoom(zoom);
    set((s) => ({
      fitZooms: {},
      model: {
        ...s.model,
        viewports: s.model.viewports.map((v) => ({ ...v, zoom: z })),
      },
    }));
    schedulePersist(get);
  },
  fitToScreen(announce = true) {
    const { visibleViewports, profileOf } = get();
    const visible = visibleViewports();
    if (visible.length === 0) return;
    const canvas = document.querySelector('main');
    if (!canvas || canvas.clientWidth === 0 || canvas.clientHeight === 0) return;
    const sizes = visible.map((v) => effectiveSize(profileOf(v), v.orientation));
    if (get().model.layout === 'grid') {
      const chrome = visible.map(viewport => {
        const card = document.querySelector(`[data-viewport-id="${CSS.escape(viewport.id)}"]`);
        const header = card?.querySelector('[draggable]')?.getBoundingClientRect();
        const content = card?.querySelector('iframe')?.parentElement?.getBoundingClientRect();
        const frame = card?.querySelector('iframe')?.parentElement?.parentElement?.closest('[class*="frameContainer"]')?.getBoundingClientRect();
        return { fixedWidth: 20, fixedHeight: (header?.height ?? 40) + 26, scaledWidth: content && frame ? Math.max(0, frame.width - content.width) / viewport.zoom : 12, scaledHeight: content && frame ? Math.max(0, frame.height - content.height) / viewport.zoom : 24 };
      });
      const zooms = fitGridZooms(sizes, { width: canvas.clientWidth, height: canvas.clientHeight }, chrome);
      const byId = new Map(visible.map((viewport, index) => [viewport.id, zooms[index]!]));
      set({ fitZooms: Object.fromEntries(byId) });
      if (announce) get().showToast(get().language === 'tr' ? 'Görünümler sığdırıldı; kayıtlı zoom değişmedi.' : get().language === 'no' ? 'Visningene er tilpasset; lagret zoom er uendret.' : 'Viewports fitted; saved zoom is unchanged.');
      return;
    }
    const zoom = fitWorkspaceZoom(sizes, { width: canvas.clientWidth, height: canvas.clientHeight }, get().model.layout);
    set({ fitZooms: Object.fromEntries(visible.map(viewport => [viewport.id, zoom])) });
  },
  setUrlDraft(u) {
    set({ urlDraft: u });
  },

  applyUrl(u) {
    const url = normalizeUrl(u);
    set((s) => ({
      model: {
        ...s.model,
        url,
        viewports: s.model.viewports.map((v) => ({ ...v, url })),
      },
      previewGeneration: s.previewGeneration + 1,
      analysisSummary: null,
      urlDraft: url, issues: [], scanId: null, scanning: false, scannedAt: null,
      scanPending: [], scanFailed: [], scanTruncated: [], scanCoverage: {}, scanNotice: null, scanFailureReasons: {},
    }));
    schedulePersist(get);
  },

  reloadAllFrames() {
    const currentUrl = get().model.url;
    if (currentUrl) {
      get().applyUrl(currentUrl);
    }
  },

  addDevice(profile, orientation) {
    const { model } = get();
    const check = canAddViewports(model.viewports.length, 1);
    if (!check.ok) return get().showToast(check.reason!);
    const vp: ViewportState = {
      id: uid('vp'),
      deviceId: profile.custom ? profile.id : profile.id,
      custom: profile.custom ? profile : undefined,
      orientation: orientation ?? profile.defaultOrientation,
      zoom: 0.5,
      minimized: false,
      hidden: false,
      url: model.url,
    };
      set((s) => ({ model: { ...s.model, viewports: [...s.model.viewports, vp] }, focusedId: vp.id, recentDeviceIds: [profile.id, ...s.recentDeviceIds.filter(id => id !== profile.id)].slice(0, 12) }));
    if (check.warn) get().showToast(`More than 8 viewports — performance may drop`);
    schedulePersist(get);
  },

    toggleDeviceFavorite(id) {
      set(s => ({ favoriteDeviceIds: s.favoriteDeviceIds.includes(id) ? s.favoriteDeviceIds.filter(value => value !== id) : [...s.favoriteDeviceIds, id].slice(-200) }));
      schedulePersist(get);
    },
    saveDeviceGroup(name, ids) {
      const safeName = name.trim().slice(0, 60);
      if (!safeName) return;
      const known = new Set([...BUILTIN_DEVICES, ...get().customDevices].map(device => device.id));
      const selected = [...new Set(ids)].filter(id => known.has(id)).slice(0, 16);
      if (!selected.length) return;
      set(s => ({ deviceGroups: Object.fromEntries([...Object.entries(s.deviceGroups).filter(([key]) => key !== safeName), [safeName, selected]].slice(-20)) }));
      schedulePersist(get);
    },
    renameDeviceGroup(from, to) {
      const next = renameDeviceGroupCore(get().deviceGroups, from, to);
      if (next === get().deviceGroups) return;
      set({ deviceGroups: next });
      schedulePersist(get);
    },
    duplicateDeviceGroup(name) {
      const copy = nextCopyName(get().deviceGroups, name);
      const next = duplicateDeviceGroupCore(get().deviceGroups, name, copy);
      if (next === get().deviceGroups) return;
      set({ deviceGroups: next });
      schedulePersist(get);
    },
    deleteDeviceGroup(name) {
      set(s => ({ deviceGroups: Object.fromEntries(Object.entries(s.deviceGroups).filter(([key]) => key !== name)) }));
      schedulePersist(get);
    },

  addPreset(name) {
    const preset = BUILTIN_PRESETS.find((p) => p.name === name);
    if (!preset) return;
    const check = canAddViewports(0, preset.deviceIds.length);
    if (!check.ok) return get().showToast(check.reason!);
    const viewports: ViewportState[] = preset.deviceIds.map((deviceId) => {
      const d = BUILTIN_DEVICES.find((x) => x.id === deviceId) ?? BUILTIN_DEVICES[0]!;
      return {
        id: uid('vp'),
        deviceId,
        orientation: d.defaultOrientation,
        zoom: 0.4,
        minimized: false,
        hidden: false,
        url: get().model.url,
      };
    });
    set((s) => ({ model: { ...s.model, viewports }, issues: [], scanId: null, scannedAt: null }));
    schedulePersist(get);
  },

  addCustom(input) {
    const profile = makeCustomDevice(input);
    set((s) => ({ customDevices: [...s.customDevices, profile] }));
    get().addDevice(profile);
  },

  removeViewport(id) {
    set((s) => ({
      model: { ...s.model, viewports: s.model.viewports.filter((v) => v.id !== id) },
      focusedId: s.focusedId === id ? null : s.focusedId,
      issues: s.issues.filter(i => i.viewportId !== id),
    }));
    schedulePersist(get);
  },

  duplicate(id) {
    const list = get().model.viewports;
    const idx = list.findIndex((x) => x.id === id);
    if (idx === -1) return;
    const v = list[idx]!;
    const check = canAddViewports(list.length, 1);
    if (!check.ok) return get().showToast(check.reason!);
    const copy = duplicateViewport(v, uid('vp'));
    const nextList = [...list];
    nextList.splice(idx + 1, 0, copy);
    set((s) => ({ model: { ...s.model, viewports: nextList }, focusedId: copy.id }));
    schedulePersist(get);
  },

  toggleHidden(id) {
    set((s) => ({
      model: { ...s.model, viewports: s.model.viewports.map((v) => (v.id === id ? nextHidden(v) : v)) },
    }));
    schedulePersist(get);
  },

  toggleMinimized(id) {
    set((s) => ({
      model: { ...s.model, viewports: s.model.viewports.map((v) => (v.id === id ? nextMinimized(v) : v)) },
    }));
    schedulePersist(get);
  },

  toggleOrientation(id) {
    set((s) => {
      remember(s);
      return {
        model: { ...s.model, viewports: s.model.viewports.map((v) => (v.id === id ? rotated(v) : v)) },
      };
    });
    schedulePersist(get);
  },

  setZoom(id, zoom) {
    remember(get());
    set({ fitZooms: {} });
    const z = clampZoom(zoom);
    set((s) => ({
      model: { ...s.model, viewports: s.model.viewports.map((v) => (v.id === id ? { ...v, zoom: z } : v)) },
    }));
    schedulePersist(get);
  },

  setLayout(mode) {
    set((s) => { remember(s); return { model: { ...s.model, layout: mode } }; });
    schedulePersist(get);
  },

  setAlignItems(mode) {
    set((s) => { remember(s); return { model: { ...s.model, alignItems: mode } }; });
    schedulePersist(get);
  },

  setJustifyContent(mode) {
    set((s) => { remember(s); return { model: { ...s.model, justifyContent: mode } }; });
    schedulePersist(get);
  },

  setPosition(id, pos) {
    set((s) => ({
      model: {
        ...s.model,
        viewports: s.model.viewports.map((v) => (v.id === id ? { ...v, position: pos } : v)),
      },
    }));
    schedulePersist(get);
  },

  beginPositionHistory() {
    remember(get());
  },

  updateViewportDevice(id, patch) {
    const state = get();
    const target = state.model.viewports.find((v) => v.id === id);
    if (!target) return;
    remember(state);
    const base = state.profileOf(target);
    const clampDim = (val: number | undefined, fallback: number) =>
      val !== undefined && Number.isFinite(val) ? Math.max(120, Math.min(4096, Math.round(val))) : fallback;
    const clampDpr = (val: number | undefined, fallback: number) =>
      val !== undefined && Number.isFinite(val) ? Math.max(1, Math.min(4, Math.round(val * 10) / 10)) : fallback;
    const isLandscape = target.orientation === 'landscape';
    const nextWidth = patch.width !== undefined ? clampDim(patch.width, isLandscape ? base.height : base.width) : undefined;
    const nextHeight = patch.height !== undefined ? clampDim(patch.height, isLandscape ? base.width : base.height) : undefined;
    const portraitWidth = isLandscape ? (nextHeight ?? base.width) : (nextWidth ?? base.width);
    const portraitHeight = isLandscape ? (nextWidth ?? base.height) : (nextHeight ?? base.height);
    const nextName = patch.name !== undefined ? patch.name.trim().slice(0, 60) || base.name : base.name;
    const nextProfile: DeviceProfile = {
      ...base,
      name: nextName,
      width: portraitWidth,
      height: portraitHeight,
      devicePixelRatio: clampDpr(patch.devicePixelRatio, base.devicePixelRatio),
      custom: true,
    };
    set((s) => ({
      model: {
        ...s.model,
        viewports: s.model.viewports.map((v) => (v.id === id ? { ...v, custom: nextProfile } : v)),
      },
    }));
    schedulePersist(get);
  },

  applyViewportPreset(id, deviceId) {
    const state = get();
    const { devices } = mergeDeviceDb(state.customDevices);
    const preset = devices.find((d) => d.id === deviceId);
    if (!preset) return;
    remember(state);
    set((s) => ({
      model: {
        ...s.model,
        viewports: s.model.viewports.map((v) =>
          v.id === id
            ? {
                ...v,
                deviceId: preset.id,
                custom: preset.custom ? preset : undefined,
                orientation: preset.defaultOrientation,
              }
            : v,
        ),
      },
    }));
    schedulePersist(get);
  },

  resetViewportToDefault(id) {
    const state = get();
    const target = state.model.viewports.find((v) => v.id === id);
    if (!target) return;
    remember(state);
    const builtin = BUILTIN_DEVICES.find((d) => d.id === target.deviceId);
    set((s) => ({
      fitZooms: {},
      model: {
        ...s.model,
        viewports: s.model.viewports.map((v) =>
          v.id === id
            ? {
                ...v,
                custom: builtin ? undefined : v.custom,
                orientation: builtin ? builtin.defaultOrientation : v.orientation,
                zoom: 0.5,
                appearance: { ...DEFAULT_VIEWPORT_APPEARANCE },
                colorScheme: 'auto',
                emulateMobile: undefined,
              }
            : v,
        ),
      },
    }));
    schedulePersist(get);
  },

  resetLayout() {
    const state = get();
    remember(state);
    set((s) => ({
      fitZooms: {},
      model: {
        ...s.model,
        layout: 'grid',
        alignItems: 'center',
        justifyContent: 'center',
        grid: { ...DEFAULT_GRID_CONFIGURATION },
        canvas: { ...DEFAULT_CANVAS_VIEW },
        viewports: s.model.viewports.map((v) => ({ ...v, position: undefined })),
      },
    }));
    schedulePersist(get);
  },

  autoAlignAll() {
    const sState = get();
    const visible = sState.visibleViewports();
    if (visible.length === 0) return;
    remember(sState);

    const boundsList = visible.map((v) => {
      const p = sState.profileOf(v);
      const { width, height } = effectiveSize(p, v.orientation);
      const cardW = Math.round(width * v.zoom) + 24;
      const cardH = Math.round(height * v.zoom) + 60;
      return { id: v.id, width: cardW, height: cardH };
    });

    const cols = gridColumns(visible.length, 'grid');
    const posMap = autoAlignPositions(boundsList, cols, 40, 40, 24, 24);

    set((s) => ({
      model: {
        ...s.model,
        viewports: s.model.viewports.map((v) => {
          const pos = posMap.get(v.id);
          return pos ? { ...v, position: pos } : v;
        }),
      },
    }));
    schedulePersist(get);
  },

  reorder(from, to) {
    remember(get());
    if(typeof document!=='undefined')document.dispatchEvent(new Event(BEFORE_REORDER));
    set((s) => ({ model: { ...s.model, viewports: moveViewport(s.model.viewports, from, to) } }));
    schedulePersist(get);
  },

  reorderById(fromId, toId) {
    const list = get().model.viewports;
    const from = list.findIndex((v) => v.id === fromId);
    const to = list.findIndex((v) => v.id === toId);
    if (from !== -1 && to !== -1 && from !== to) {
      remember(get());
      if(typeof document!=='undefined')document.dispatchEvent(new Event(BEFORE_REORDER));
      set((s) => ({ model: { ...s.model, viewports: moveViewport(s.model.viewports, from, to) } }));
      schedulePersist(get);
    }
  },

  focus(id) {
    set({ focusedId: id });
  },
  toggleFocusMode() {
    const state = get();
    if (!state.focusMode) {
      const focusedId = state.focusedId ?? state.model.viewports.find(v => !v.hidden)?.id ?? null;
      if (!focusedId) return;
      set({
        focusSnapshot: { layout: state.model.layout, canvas: structuredClone(state.model.canvas ?? DEFAULT_CANVAS_VIEW), focusedId: state.focusedId },
        focusMode: true,
        focusedId,
        model: { ...state.model, canvas: { ...(state.model.canvas ?? DEFAULT_CANVAS_VIEW), autoFit: true } },
      });
    } else {
      const snapshot = state.focusSnapshot;
      set({
        focusMode: false,
        focusSnapshot: null,
        focusedId: snapshot?.focusedId ?? state.focusedId,
        model: snapshot ? { ...state.model, layout: snapshot.layout, canvas: structuredClone(snapshot.canvas) } : state.model,
      });
    }
    schedulePersist(get);
  },

  setCanvasZoom(zoom) {
    set(s => ({ model: { ...s.model, canvas: { ...(s.model.canvas ?? DEFAULT_CANVAS_VIEW), zoom: clampCanvasZoom(zoom), autoFit: false } } }));
    schedulePersist(get);
  },
  setCanvasPan(pan) {
    if (!Number.isFinite(pan.x) || !Number.isFinite(pan.y)) return;
    set(s => ({ model: { ...s.model, canvas: { ...(s.model.canvas ?? DEFAULT_CANVAS_VIEW), pan } } }));
    schedulePersist(get);
  },
  setCanvasState(patch) {
    set(s => ({ model: { ...s.model, canvas: { ...(s.model.canvas ?? DEFAULT_CANVAS_VIEW), ...patch, ...(patch.zoom !== undefined ? { zoom: clampCanvasZoom(patch.zoom) } : {}) } } }));
    schedulePersist(get);
  },
  setGridConfiguration(patch) {
    set(s => {
      remember(s);
      const current = s.model.grid ?? DEFAULT_GRID_CONFIGURATION;
      const clean = (value: number | null | undefined, fallback: number | null) => value === undefined ? fallback : value === null ? null : Math.max(1, Math.min(16, Math.round(value)));
      return { model: { ...s.model, grid: { columns: clean(patch.columns, current.columns), rows: clean(patch.rows, current.rows) } } };
    });
    schedulePersist(get);
  },
  setInspectorState(patch) {
    set(s => ({ model: { ...s.model, inspector: { ...(s.model.inspector ?? DEFAULT_INSPECTOR_VIEW), ...patch, width: Math.max(240, Math.min(480, patch.width ?? s.model.inspector?.width ?? DEFAULT_INSPECTOR_VIEW.width)) } } }));
    schedulePersist(get);
  },
  openInspector(id) {
    if (id) set({ focusedId: id });
    get().setInspectorState({ open: true });
  },
  setViewportAppearance(id, patch) {
    set(s => {
      remember(s);
      return { model: { ...s.model, viewports: s.model.viewports.map(v => v.id === id ? { ...v, appearance: { ...DEFAULT_VIEWPORT_APPEARANCE, ...v.appearance, ...patch } } : v) } };
    });
    schedulePersist(get);
  },
  setPrimaryViewport(id) {
    const index = get().model.viewports.findIndex(v => v.id === id);
    if (index < 0) return;
    if (index > 0) get().reorder(index, 0);
    set({ focusedId: id });
  },
  undo() {
    const state = get();
    const previous = state.historyPast.at(-1);
    if (!previous) return;
    set({
      historyPast: state.historyPast.slice(0, -1),
      historyFuture: [structuredClone(state.model), ...state.historyFuture].slice(0, 50),
      model: structuredClone(previous),
      fitZooms: {},
    });
    schedulePersist(get);
  },
  redo() {
    const state = get();
    const next = state.historyFuture[0];
    if (!next) return;
    set({
      historyPast: [...state.historyPast, structuredClone(state.model)].slice(-50),
      historyFuture: state.historyFuture.slice(1),
      model: structuredClone(next),
      fitZooms: {},
    });
    schedulePersist(get);
  },
  renameSaved(from, to) {
    const target = to.trim();
    const source = get().savedWorkspaces[from];
    if (!source || !target || target === from) return;
    set(s => ({ savedWorkspaces: { ...Object.fromEntries(Object.entries(s.savedWorkspaces).filter(([name]) => name !== from)), [target]: { ...structuredClone(source), name: target } } }));
    schedulePersist(get);
  },
  duplicateSaved(name) {
    const source = get().savedWorkspaces[name];
    if (!source) return;
    let index = 2;
    let copy = `${name} copy`;
    while (get().savedWorkspaces[copy]) copy = `${name} copy ${index++}`;
    get().saveAs(copy);
    set(s => ({ savedWorkspaces: { ...s.savedWorkspaces, [copy]: structuredClone(source) }, model: { ...s.model, name } }));
    schedulePersist(get);
  },

  setSync(channel, value) {
    set((s) => ({ model: { ...s.model, sync: { ...s.model.sync, [channel]: value } } }));
    schedulePersist(get);
  },
  setAllSync(value) {
    set((s) => ({
      model: {
        ...s.model,
        sync: Object.fromEntries(Object.keys(s.model.sync).map((k) => [k, value])) as unknown as WorkspaceModel['sync'],
      },
    }));
    schedulePersist(get);
  },

  toggleTheme() {
    set((s) => {
      const theme = s.model.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = theme;
      return { model: { ...s.model, theme } };
    });
    schedulePersist(get);
  },

  toggleFrames() {
    set((s) => ({ model: { ...s.model, frames: !s.model.frames } }));
    schedulePersist(get);
  },

  setIssues(issues) {
    set({ issues });
  },
  mergeScanResult(viewportId, issues) {
    set((s) => {
      const others = s.issues.filter((i) => i.viewportId !== viewportId);
      const added: Issue[] = issues.map((i) => ({ ...i, viewportId }));
      return { issues: [...others, ...added] };
    });
  },
  clearIssues() {
    set({ issues: [] });
  },
  setScanning(v) {
    set({ scanning: v });
  },
  setPickerOpen(v) {
    set({ pickerOpen: v });
  },
  setDrawerOpen(v) {
    set({ drawerOpen: v });
  },
  setCompareOpen(v, mode) {
    set((s) => ({ compareOpen: v, compareMode: mode || s.compareMode || 'split' }));
  },
  setCompareMode(mode) {
    set({ compareMode: mode });
  },
  setBenchmarkOpen(v) {
    set({ benchmarkOpen: v });
  },
  setColorScheme(id, scheme) {
    set((s) => ({
      model: {
        ...s.model,
        viewports: s.model.viewports.map((v) => (v.id === id ? { ...v, colorScheme: scheme } : v)),
      },
    }));
    schedulePersist(get);
  },
  setEmulateMobile(id, enabled) {
    set((s) => ({
      model: {
        ...s.model,
        viewports: s.model.viewports.map((v) => (v.id === id ? { ...v, emulateMobile: enabled } : v)),
      },
    }));
    schedulePersist(get);
  },
  setFrameFinish(id, finish) {
    set((s) => ({
      model: {
        ...s.model,
        viewports: s.model.viewports.map((v) => (v.id === id ? { ...v, frameFinish: finish } : v)),
      },
    }));
    schedulePersist(get);
  },
  toggleTouchCursor() {
    set((s) => ({
      model: { ...s.model, touchCursor: !s.model.touchCursor },
    }));
    schedulePersist(get);
  },

  showToast(msg) {
    set({ toast: msg || null });
  },

  async saveAs(name) {
    const key = name.trim() || 'Workspace';
    set((s) => ({ savedWorkspaces: { ...s.savedWorkspaces, [key]: structuredClone(s.model) }, model: { ...s.model, name: key } }));
    window.clearTimeout(saveTimer);
    if (!await get().persist()) return;
    const message = {
      en: `Saved "${key}"`,
      tr: `"${key}" kaydedildi`,
      no: `"${key}" ble lagret`,
    };
    get().showToast(message[get().language]);
  },
  loadSaved(name) {
    const m = get().savedWorkspaces[name];
    if (!m) return;
    const parsed = parseWorkspace(structuredClone(m));
    if (parsed.ok && parsed.model) {
      set({ model: { ...parsed.model, name }, urlDraft: parsed.model.url, fitZooms: {}, analysisSummary: null, previewGeneration: get().previewGeneration + 1 });
      schedulePersist(get);
      get().showToast(`Loaded "${name}"`);
    }
  },
  deleteSaved(name) {
    set((s) => {
      const next = { ...s.savedWorkspaces };
      delete next[name];
      return { savedWorkspaces: next };
    });
    schedulePersist(get);
  },

  setViewportUrl(id, url) {
    const u = normalizeUrl(url);
    set((s) => ({
      model: { ...s.model, viewports: s.model.viewports.map((v) => (v.id === id ? { ...v, url: u } : v)) },
    }));
    schedulePersist(get);
  },
}));

export function normalizeUrl(raw: string): string {
  const u = raw.trim();
  if (!u) return '';
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) return u;
  if (/^localhost(:\d+)?/i.test(u) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?/.test(u)) return `http://${u}`;
  if (u.includes('.') && !u.includes(' ')) return `https://${u}`;
  return `https://www.google.com/search?q=${encodeURIComponent(u)}`;
}

export { effectiveSize, swapOrientation, DEFAULT_SYNC, MAX_VIEWPORTS };

// Measurements describe a particular set of pages and dimensions, never a later layout.
useStore.subscribe((state, previous) => {
  if (state.model.viewports !== previous.model.viewports && (state.issues.length || state.scanId || state.scanNotice || state.scanFailed.length || Object.keys(state.scanCoverage).length)) {
    useStore.setState({ issues: [], scanId: null, scanning: false, scanPending: [], scanFailed: [], scanTruncated: [], scanCoverage: {}, scanNotice: null, scanFailureReasons: {}, scannedAt: null });
  }
});

// Zoom and card positioning only affect presentation, while these fields change measured pages.
function analysisPreviewKey(state: StoreState): string {
  return JSON.stringify({
    url: state.model.url,
    focused: state.focusMode ? state.focusedId : null,
    focusMode: state.focusMode,
    viewports: state.model.viewports.map(viewport => ({
      id: viewport.id, url: viewport.url, deviceId: viewport.deviceId, custom: viewport.custom,
      orientation: viewport.orientation, hidden: viewport.hidden, minimized: viewport.minimized, colorScheme: viewport.colorScheme,
    })),
  });
}
useStore.subscribe((state, previous) => {
  if (analysisPreviewKey(state) !== analysisPreviewKey(previous)) {
    useStore.setState({ analysisSummary: null, analysisRevision: state.analysisRevision + 1 });
  }
});
