// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/platform/browser', () => ({
  b: {
    storage: { local: { get: vi.fn().mockResolvedValue({}), set: vi.fn().mockResolvedValue(undefined) } },
    runtime: { getManifest: () => ({ version: '1.0.4' }), sendMessage: vi.fn() },
    tabs: { create: vi.fn() },
  },
}));

import { BUILTIN_DEVICES } from '../../src/core/devices/builtin';
import { defaultWorkspace } from '../../src/core/workspace/serialize';
import { useStore } from '../../src/ui/workspace/store';
import { isRecording, subscribeRecording } from '../../src/ui/workspace/recording';

describe('redesign workspace store and recording state', () => {
  beforeEach(() => {
    useStore.setState({
      model: defaultWorkspace(),
      customDevices: [],
      savedWorkspaces: {},
      focusedId: null,
      focusMode: false,
      focusSnapshot: null,
      historyPast: [],
      historyFuture: [],
      fitZooms: {},
    });
    useStore.getState().addDevice(BUILTIN_DEVICES[0]!);
    useStore.getState().addDevice(BUILTIN_DEVICES[1]!);
  });

  it('supports undo and redo for layout, grid, and orientation changes', () => {
    const store = useStore.getState();
    const firstId = store.model.viewports[0]!.id;
    store.setLayout('row');
    expect(useStore.getState().model.layout).toBe('row');
    store.setGridConfiguration({ columns: 3, rows: 2 });
    store.toggleOrientation(firstId);
    const oriented = useStore.getState().model.viewports[0]!.orientation;

    useStore.getState().undo();
    expect(useStore.getState().model.viewports[0]!.orientation).not.toBe(oriented);
    useStore.getState().redo();
    expect(useStore.getState().model.viewports[0]!.orientation).toBe(oriented);
  });

  it('restores layout, zoom, and pan when exiting Focus Mode', () => {
    const store = useStore.getState();
    const targetId = store.model.viewports[1]!.id;
    store.setLayout('row');
    store.setCanvasState({ zoom: 0.75, pan: { x: 42, y: 18 }, autoFit: false });
    store.focus(targetId);

    store.toggleFocusMode();
    expect(useStore.getState().focusMode).toBe(true);
    expect(useStore.getState().visibleViewports().map((v) => v.id)).toEqual([targetId]);

    useStore.getState().setCanvasState({ zoom: 1.4, pan: { x: 100, y: 50 }, autoFit: true });
    useStore.getState().toggleFocusMode();
    expect(useStore.getState().focusMode).toBe(false);
    expect(useStore.getState().model.layout).toBe('row');
    expect(useStore.getState().model.canvas?.zoom).toBe(0.75);
    expect(useStore.getState().model.canvas?.pan).toEqual({ x: 42, y: 18 });
  });

  it('updates device properties, applies presets, and resets device to default', () => {
    const store = useStore.getState();
    const id = store.model.viewports[0]!.id;
    store.updateViewportDevice(id, { name: 'Custom Phone', width: 412, height: 915, devicePixelRatio: 3 });
    const updated = useStore.getState().profileOf(useStore.getState().model.viewports[0]!);
    expect(updated.name).toBe('Custom Phone');
    expect(updated.width).toBe(412);
    expect(updated.height).toBe(915);
    expect(updated.devicePixelRatio).toBe(3);

    store.setViewportAppearance(id, { frame: false, shadow: false, toolbar: 'hover' });
    expect(useStore.getState().model.viewports[0]!.appearance?.toolbar).toBe('hover');

    store.resetViewportToDefault(id);
    expect(useStore.getState().model.viewports[0]!.appearance?.frame).toBe(true);
    expect(useStore.getState().model.viewports[0]!.appearance?.toolbar).toBe('always');

    store.applyViewportPreset(id, BUILTIN_DEVICES[2]!.id);
    expect(useStore.getState().model.viewports[0]!.deviceId).toBe(BUILTIN_DEVICES[2]!.id);
  });

  it('saves, renames, duplicates, and deletes layout presets', () => {
    const store = useStore.getState();
    store.saveAs('Mobile Suite');
    expect(Object.keys(useStore.getState().savedWorkspaces)).toContain('Mobile Suite');

    store.duplicateSaved('Mobile Suite');
    expect(Object.keys(useStore.getState().savedWorkspaces)).toContain('Mobile Suite copy');

    store.renameSaved('Mobile Suite', 'Responsive QA');
    expect(Object.keys(useStore.getState().savedWorkspaces)).toContain('Responsive QA');
    expect(Object.keys(useStore.getState().savedWorkspaces)).not.toContain('Mobile Suite');

    store.deleteSaved('Responsive QA');
    expect(Object.keys(useStore.getState().savedWorkspaces)).not.toContain('Responsive QA');
  });

  it('exposes a reactive subscription for recording state', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeRecording(listener);
    expect(isRecording()).toBe(false);
    unsubscribe();
  });
});
