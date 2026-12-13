import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CANVAS_VIEW, DEFAULT_GRID_CONFIGURATION, type ViewportState } from '../../core/types';
import { calculateSnapGuides, clampZoom, effectiveSize, gridColumns, type Bounds, type GuideLine } from '../../core/workspace/layout';
import { calculateStageLayout, clampCanvasZoom, zoomCanvasAtPoint, type StageDevice } from '../../core/workspace/stage';
import { Button } from '../common/Button';
import { useGeometryClass } from '../common/useGeometryClass';
import { Minimap } from './Minimap';
import { getTranslation } from './i18n';
import { useStore } from './store';
import { ViewportCard } from './ViewportCard';
import cs from './WorkspaceCanvas.module.css';

type ViewportStage = HTMLDivElement & {
  moveBefore?: (node: Element, reference: Element | null) => void;
};

interface Props {
  canvasRef: React.RefObject<HTMLElement>;
  visible: ViewportState[];
  panMode: boolean;
  fitRequest: number;
  onRegisterContent: (id: string, el: HTMLElement | null) => void;
  onShot: (id: string) => void;
  onInjected: () => void;
}

export function WorkspaceCanvas({
  canvasRef,
  visible,
  panMode,
  fitRequest,
  onRegisterContent,
  onShot,
  onInjected,
}: Props) {
  const st = useStore();
  const t = getTranslation(st.language);
  const canvas = st.model.canvas ?? DEFAULT_CANVAS_VIEW;
  const grid = st.model.grid ?? DEFAULT_GRID_CONFIGURATION;

  const stageRef = useRef<ViewportStage>(null);
  const slotRefs = useRef(new Map<string, HTMLDivElement>());
  const canMoveSlots = typeof (Element.prototype as ViewportStage).moveBefore === 'function';
  const slots = visible.map((viewport, index) => ({ viewport, index }));
  // Keep React's keyed order stable. Reorder the connected slots after commit
  // so the browser can preserve each preview document and its current input.
  if (canMoveSlots) slots.sort((a, b) => a.viewport.id.localeCompare(b.viewport.id));

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage?.moveBefore) return;
    let reference: HTMLElement | null = null;
    for (const viewport of [...visible].reverse()) {
      const slot = slotRefs.current.get(viewport.id);
      if (!slot || slot.parentElement !== stage) continue;
      if (slot.nextElementSibling !== reference) stage.moveBefore(slot, reference);
      reference = slot;
    }
  }, [visible]);
  const [measuredSizes, setMeasuredSizes] = useState<Record<string, { width: number; height: number }>>({});
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [activeGuides, setActiveGuides] = useState<GuideLine[]>([]);

  const [dragState, setDragState] = useState<{ draggingId: string | null; targetIndex: number | null }>({
    draggingId: null,
    targetIndex: null,
  });
  const dragRef = useRef(dragState);
  const pointerCleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => pointerCleanup.current?.(), []);

  // Observe available canvas area (updates Smart Fit when window or sidebars resize)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const update = () => {
      const nextW = el.clientWidth;
      const nextH = el.clientHeight;
      setViewportSize((prev) => (prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [canvasRef]);

  // Observe each device slot's rendered offsetWidth / offsetHeight (1:1 chrome + scaled device frame)
  const visibleIdsKey = visible.map((v) => `${v.id}:${v.zoom}:${v.orientation}:${v.minimized}:${v.appearance?.frame}:${v.appearance?.toolbar}`).join('|');
  useEffect(() => {
    const measureAll = () => {
      setMeasuredSizes((prev) => {
        let changed = false;
        const next: Record<string, { width: number; height: number }> = { ...prev };
        for (const v of visible) {
          const el = slotRefs.current.get(v.id);
          if (!el) continue;
          const w = el.offsetWidth;
          const h = el.offsetHeight;
          if (w > 0 && h > 0 && (prev[v.id]?.width !== w || prev[v.id]?.height !== h)) {
            next[v.id] = { width: w, height: h };
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    };
    measureAll();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measureAll);
    for (const v of visible) {
      const el = slotRefs.current.get(v.id);
      if (el) ro.observe(el);
    }
    return () => ro.disconnect();
  }, [visible, visibleIdsKey, canvas.zoom]);

  const estimateDeviceBox = useCallback(
    (v: ViewportState, z: number) => {
      const profile = st.profileOf(v);
      const logical = effectiveSize(profile, v.orientation);
      const deviceZoom = st.fitZooms[v.id] !== undefined ? v.zoom : clampZoom(v.zoom);
      const eff = Math.max(0.08, deviceZoom * z);
      const frameOn = Boolean(st.model.frames && (v.appearance?.frame ?? true));
      const railOn = !v.minimized && (v.appearance?.toolbar ?? 'always') !== 'hidden';
      const headerH = 42;
      if (v.minimized) return { width: 220, height: 68 };
      const displayW = Math.max(1, Math.round(logical.width * eff));
      const displayH = Math.max(1, Math.round(logical.height * eff));
      const compactRail = displayH < 214;
      const miniRail = displayH < 160;
      const railW = railOn ? (compactRail ? 40 : 48) : 0;
      const railMinH = railOn ? (miniRail ? 102 : compactRail ? 206 : 256) : 0;
      const frameW = frameOn ? (profile.category === 'laptop' ? Math.max(20, Math.round(44 * eff)) : Math.max(8, Math.round(20 * eff))) : 0;
      const frameH = frameOn
        ? profile.category === 'desktop'
          ? Math.max(48, Math.round(108 * eff))
          : profile.category === 'laptop'
          ? Math.max(24, Math.round(46 * eff))
          : Math.max(8, Math.round(22 * eff))
        : 0;
      return {
        width: displayW + frameW + railW,
        height: Math.max(displayH + frameH + headerH, railMinH),
      };
    },
    [st],
  );

  // Compute stage layout using measured rendered sizes (1:1 crisp chrome + scaled frames)
  const stageLayout = useMemo(() => {
    const devices: StageDevice[] = visible.map((v) => {
      const measured = measuredSizes[v.id];
      if (measured && measured.width > 0 && measured.height > 0) {
        return { id: v.id, width: measured.width, height: measured.height, position: v.position };
      }
      const est = estimateDeviceBox(v, canvas.zoom);
      return {
        id: v.id,
        width: est.width,
        height: est.height,
        position: v.position,
      };
    });
    return calculateStageLayout(devices, {
      mode: st.model.layout,
      spacing: canvas.spacing,
      padding: 24,
      grid,
      alignItems: st.model.alignItems ?? 'center',
      justifyContent: st.model.justifyContent ?? 'center',
    });
  }, [visible, measuredSizes, estimateDeviceBox, canvas.zoom, st.model.layout, canvas.spacing, grid, st.model.alignItems, st.model.justifyContent]);

  // Smart Fit: solve optimal uniform global scale with 1:1 crisp chrome and center the stage
  const lastFitRequest = useRef(fitRequest);
  const lastFitKey = useRef('');
  const fitStepCount = useRef(0);
  useEffect(() => {
    const forced = fitRequest !== lastFitRequest.current;
    if (forced) lastFitRequest.current = fitRequest;
    if (!forced && !canvas.autoFit) {
      lastFitKey.current = '';
      fitStepCount.current = 0;
      return;
    }
    if (visible.length === 0 || viewportSize.width < 40 || viewportSize.height < 40) return;

    const rulerOffset = canvas.rulers ? 22 : 0;
    const focusTopOffset = st.focusMode ? 44 : 0;
    const availW = Math.max(1, viewportSize.width - rulerOffset);
    const availH = Math.max(1, viewportSize.height - rulerOffset - focusTopOffset);

    const layoutAt = (z: number) =>
      calculateStageLayout(
        visible.map((v) => ({ id: v.id, ...estimateDeviceBox(v, z), position: v.position })),
        {
          mode: st.model.layout,
          spacing: canvas.spacing,
          padding: 24,
          grid,
          alignItems: st.model.alignItems ?? 'center',
          justifyContent: st.model.justifyContent ?? 'center',
        },
      );

    const fitKey = [
      fitRequest,
      viewportSize.width,
      viewportSize.height,
      st.model.layout,
      st.focusMode,
      canvas.rulers,
      canvas.spacing,
      grid.columns ?? '',
      grid.rows ?? '',
      st.model.alignItems ?? '',
      st.model.justifyContent ?? '',
      visibleIdsKey,
    ].join('|');

    if (forced || fitKey !== lastFitKey.current) {
      lastFitKey.current = fitKey;
      fitStepCount.current = 0;
      const targetW = Math.max(1, availW - 16);
      const targetH = Math.max(1, availH - 16);
      // Binary search for exact optimal zoom with fixed 1:1 chrome (calculateStageLayout includes 24px padding on all sides)
      let lo = 0.1;
      let hi = 1.5;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        const box = layoutAt(mid);
        if (box.width <= targetW && box.height <= targetH) lo = mid;
        else hi = mid;
      }
      const fitZoom = clampCanvasZoom(Math.floor(lo * 100) / 100);
      const fittedBox = layoutAt(fitZoom);
      const allMeasuredNow = visible.every((v) => {
        const m = measuredSizes[v.id];
        return Boolean(m && m.width > 0 && m.height > 0);
      });
      const centerBox = allMeasuredNow && Math.abs(fitZoom - canvas.zoom) <= 0.005 ? stageLayout : fittedBox;
      const targetPan = {
        x: Math.round((availW - centerBox.width) / 2) + rulerOffset,
        y: Math.round((availH - centerBox.height) / 2) + rulerOffset + focusTopOffset,
      };
      const zoomDiff = Math.abs(fitZoom - canvas.zoom);
      const panDiff = Math.abs(targetPan.x - canvas.pan.x) + Math.abs(targetPan.y - canvas.pan.y);
      if (zoomDiff > 0.015 || panDiff > 2 || (forced && !canvas.autoFit)) {
        useStore.getState().setCanvasState({ zoom: fitZoom, pan: targetPan, autoFit: true });
      }
      return;
    }

    // Same fit context after DOM measurement: only step down if actual cards (stage minus 24px*2 padding) would clip the canvas
    const allMeasured = visible.every((v) => {
      const m = measuredSizes[v.id];
      return Boolean(m && m.width > 0 && m.height > 0);
    });
    if (!allMeasured) return;

    const cardsW = Math.max(1, stageLayout.width - 48);
    const cardsH = Math.max(1, stageLayout.height - 48);
    if ((cardsW > availW - 4 || cardsH > availH - 4) && canvas.zoom > 0.1 && fitStepCount.current < 3) {
      const ratio = Math.min((availW - 4) / cardsW, (availH - 4) / cardsH);
      const scaled = clampCanvasZoom(Math.floor(canvas.zoom * ratio * 100) / 100);
      const nextZoom = scaled < canvas.zoom ? scaled : clampCanvasZoom(Math.round((canvas.zoom - 0.01) * 100) / 100);
      if (nextZoom < canvas.zoom) {
        fitStepCount.current += 1;
        const nextBox = layoutAt(nextZoom);
        const targetPan = {
          x: Math.round((availW - nextBox.width) / 2) + rulerOffset,
          y: Math.round((availH - nextBox.height) / 2) + rulerOffset + focusTopOffset,
        };
        useStore.getState().setCanvasState({ zoom: nextZoom, pan: targetPan, autoFit: true });
        return;
      }
    }

    const targetPan = {
      x: Math.round((availW - stageLayout.width) / 2) + rulerOffset,
      y: Math.round((availH - stageLayout.height) / 2) + rulerOffset + focusTopOffset,
    };
    const panDiff = Math.abs(targetPan.x - canvas.pan.x) + Math.abs(targetPan.y - canvas.pan.y);
    if (panDiff > 2) {
      useStore.getState().setCanvasState({ pan: targetPan, autoFit: true });
    }
  }, [fitRequest, st.focusMode, st.model.layout, st.model.alignItems, st.model.justifyContent, canvas.autoFit, canvas.rulers, canvas.spacing, canvas.zoom, canvas.pan.x, canvas.pan.y, grid, estimateDeviceBox, viewportSize, visible, visibleIdsKey, measuredSizes, stageLayout]);

  // Spacebar pan mode listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      setSpacePressed(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    const onBlur = () => setSpacePressed(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Cursor-centered Ctrl/Cmd + wheel zoom & normal canvas pan with wheel on background
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const point = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        const current = useStore.getState().model.canvas ?? DEFAULT_CANVAS_VIEW;
        const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
        const next = zoomCanvasAtPoint({ zoom: current.zoom, pan: current.pan }, current.zoom * factor, point);
        useStore.getState().setCanvasState({ zoom: next.zoom, pan: next.pan, autoFit: false });
        return;
      }
      // If wheel happens on empty canvas (not inside an iframe), allow smooth canvas panning
      if (!(e.target instanceof HTMLIFrameElement)) {
        const current = useStore.getState().model.canvas ?? DEFAULT_CANVAS_VIEW;
        useStore.getState().setCanvasState({
          pan: { x: Math.round(current.pan.x - e.deltaX), y: Math.round(current.pan.y - e.deltaY) },
          autoFit: false,
        });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [canvasRef]);

  // Pan via Space+drag, middle mouse button, or explicit Pan tool
  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      const shouldPan = e.button === 1 || ((spacePressed || panMode) && e.button === 0);
      if (!shouldPan) return;
      e.preventDefault();
      setIsPanning(true);
      const startX = e.clientX;
      const startY = e.clientY;
      const startPan = (useStore.getState().model.canvas ?? DEFAULT_CANVAS_VIEW).pan;
      const onMove = (moveEvent: MouseEvent) => {
        useStore.getState().setCanvasState({
          pan: {
            x: Math.round(startPan.x + (moveEvent.clientX - startX)),
            y: Math.round(startPan.y + (moveEvent.clientY - startY)),
          },
          autoFit: false,
        });
      };
      const onUp = () => {
        setIsPanning(false);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [spacePressed, panMode],
  );

  // Reorder handlers (preserved for pointer-capture and native DnD)
  const handleDragStart = useCallback((id: string) => {
    dragRef.current = { draggingId: id, targetIndex: null };
    setDragState(dragRef.current);
  }, []);

  const handleDragEnd = useCallback(() => {
    dragRef.current = { draggingId: null, targetIndex: null };
    setDragState(dragRef.current);
  }, []);

  const handleDragOverCard = useCallback((idx: number) => {
    if (dragRef.current.targetIndex === idx) return;
    dragRef.current = { ...dragRef.current, targetIndex: idx };
    setDragState(dragRef.current);
  }, []);

  const handleDropCard = useCallback(
    (idx: number) => {
      const state = useStore.getState();
      const target = state.visibleViewports()[idx];
      if (state.model.layout !== 'free' && target && dragRef.current.draggingId && target.id !== dragRef.current.draggingId) {
        state.reorderById(dragRef.current.draggingId, target.id);
      }
      handleDragEnd();
    },
    [handleDragEnd],
  );

  const handlePointerReorder = useCallback(
    (id: string, event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      pointerCleanup.current?.();
      const handle = event.currentTarget;
      const start = { x: event.clientX, y: event.clientY };
      handle.setPointerCapture(event.pointerId);
      let moving = false;
      const move = (pointer: PointerEvent) => {
        if (pointer.pointerId !== event.pointerId) return;
        if (!moving && Math.hypot(pointer.clientX - start.x, pointer.clientY - start.y) < 6) return;
        if (!moving) {
          moving = true;
          handleDragStart(id);
        }
        const cards = [...document.querySelectorAll<HTMLElement>('main [data-viewport-id]')];
        const index = cards.findIndex((card) => {
          const b = card.getBoundingClientRect();
          return pointer.clientX >= b.left && pointer.clientX <= b.right && pointer.clientY >= b.top && pointer.clientY <= b.bottom;
        });
        handleDragOverCard(index);
      };
      const cleanup = () => {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', cancel);
        document.removeEventListener('keydown', key);
        if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
        pointerCleanup.current = null;
      };
      const up = (pointer: PointerEvent) => {
        if (pointer.pointerId !== event.pointerId) return;
        cleanup();
        if (moving) handleDropCard(dragRef.current.targetIndex ?? -1);
      };
      const abort = () => {
        cleanup();
        handleDragEnd();
      };
      const cancel = (pointer: PointerEvent) => {
        if (pointer.pointerId === event.pointerId) abort();
      };
      const key = (keyboard: KeyboardEvent) => {
        if (keyboard.key === 'Escape') abort();
      };
      pointerCleanup.current = cleanup;
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', cancel);
      document.addEventListener('keydown', key);
    },
    [handleDragStart, handleDragOverCard, handleDropCard, handleDragEnd],
  );

  // Freeform drag in stage coordinates (dividing deltas by global canvas zoom)
  const handleFreeDrag = useCallback(
    (id: string, startEvent: React.MouseEvent<HTMLDivElement>) => {
      const sState = useStore.getState();
      const targetItem = stageLayout.items.find((item) => item.id === id);
      if (!targetItem) return;
      sState.beginPositionHistory();

      const snapEnabled = (sState.model.canvas ?? DEFAULT_CANVAS_VIEW).snap;
      const initialX = targetItem.x;
      const initialY = targetItem.y;
      const startMouseX = startEvent.clientX;
      const startMouseY = startEvent.clientY;

      const otherBounds: Bounds[] = stageLayout.items
        .filter((item) => item.id !== id)
        .map((item) => ({ id: item.id, x: item.x, y: item.y, width: item.width, height: item.height }));

      const onMouseMove = (e: MouseEvent) => {
        const dx = e.clientX - startMouseX;
        const dy = e.clientY - startMouseY;
        const candX = Math.max(0, Math.round(initialX + dx));
        const candY = Math.max(0, Math.round(initialY + dy));

        if (snapEnabled) {
          const snapped = calculateSnapGuides({ x: candX, y: candY, width: targetItem.width, height: targetItem.height }, otherBounds, 12);
          useStore.getState().setPosition(id, { x: Math.round(snapped.x), y: Math.round(snapped.y) });
          setActiveGuides(snapped.guides);
        } else {
          useStore.getState().setPosition(id, { x: candX, y: candY });
          setActiveGuides([]);
        }
      };

      const onMouseUp = () => {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        setActiveGuides([]);
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    },
    [stageLayout.items],
  );

  // Compute ruler ticks when rulers are enabled
  const rulerTicks = useMemo(() => {
    if (!canvas.rulers) return { h: [] as { pos: number; label: number }[], v: [] as { pos: number; label: number }[] };
    const step = canvas.zoom < 0.4 ? 200 : canvas.zoom < 0.8 ? 100 : 50;
    const h: { pos: number; label: number }[] = [];
    const v: { pos: number; label: number }[] = [];
    const maxW = Math.max(viewportSize.width, 1200);
    const maxH = Math.max(viewportSize.height, 800);
    const startX = Math.floor(-canvas.pan.x / canvas.zoom / step) * step;
    for (let coord = startX; coord * canvas.zoom + canvas.pan.x < maxW; coord += step) {
      const pos = Math.round(coord * canvas.zoom + canvas.pan.x - 22);
      if (pos >= 0) h.push({ pos, label: coord });
    }
    const startY = Math.floor(-canvas.pan.y / canvas.zoom / step) * step;
    for (let coord = startY; coord * canvas.zoom + canvas.pan.y < maxH; coord += step) {
      const pos = Math.round(coord * canvas.zoom + canvas.pan.y - 20);
      if (pos >= 0) v.push({ pos, label: coord });
    }
    return { h, v };
  }, [canvas.rulers, canvas.pan.x, canvas.pan.y, canvas.zoom, viewportSize.width, viewportSize.height]);

  // Managed CSSOM stylesheet for slot positions, guides, and ruler ticks (zero inline styles)
  useLayoutEffect(() => {
    let styleEl = document.getElementById('viewgrid-stage-geometry') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'viewgrid-stage-geometry';
      document.head.appendChild(styleEl);
    }
    const rules: string[] = [];
    stageLayout.items.forEach((item) => {
      rules.push(`[data-stage-slot="${CSS.escape(item.id)}"] { --vg-slot-x: ${Math.round(item.x)}; --vg-slot-y: ${Math.round(item.y)}; }`);
    });
    activeGuides.forEach((g, i) => {
      if (!Number.isFinite(g.pos)) return;
      rules.push(
        g.type === 'v'
          ? `[data-guide-v="${i}"] { --vg-guide-pos: ${Math.round(g.pos)}; }`
          : `[data-guide-h="${i}"] { --vg-guide-pos: ${Math.round(g.pos)}; }`,
      );
    });
    rulerTicks.h.forEach((tick, i) => {
      rules.push(`[data-tick-h="${i}"] { --vg-tick-pos: ${tick.pos}; }`);
    });
    rulerTicks.v.forEach((tick, i) => {
      rules.push(`[data-tick-v="${i}"] { --vg-tick-pos: ${tick.pos}; }`);
    });
    styleEl.textContent = rules.join('\n');
    return () => {
      styleEl?.remove();
    };
  }, [stageLayout.items, activeGuides, rulerTicks]);

  const stageGeometryClass = useGeometryClass({
    '--vg-stage-w': Math.round(stageLayout.width),
    '--vg-stage-h': Math.round(stageLayout.height),
    '--vg-pan-x': Math.round(canvas.pan.x),
    '--vg-pan-y': Math.round(canvas.pan.y),
    '--vg-canvas-zoom': canvas.zoom,
  });

  const focusedViewport = st.focusMode ? visible.find((v) => v.id === st.focusedId) ?? visible[0] : null;
  const focusedProfile = focusedViewport ? st.profileOf(focusedViewport) : null;

  return (
    <main
      ref={canvasRef}
      className={[
        cs.canvas,
        canvas.dotted ? cs.canvasDotted : '',
        spacePressed || panMode ? cs.canvasPanReady : '',
        isPanning ? cs.canvasPanning : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-canvas-bg={canvas.background}
      onMouseDown={handleCanvasMouseDown}
    >
      {canvas.rulers && (
        <>
          <div className={cs.rulerCorner} aria-hidden="true" />
          <div className={cs.rulerTop} aria-hidden="true">
            {rulerTicks.h.map((tick, i) => (
              <span key={tick.label} data-tick-h={i} className={cs.rulerTickH}>
                {tick.label}
              </span>
            ))}
          </div>
          <div className={cs.rulerLeft} aria-hidden="true">
            {rulerTicks.v.map((tick, i) => (
              <span key={tick.label} data-tick-v={i} className={cs.rulerTickV}>
                {tick.label}
              </span>
            ))}
          </div>
        </>
      )}

      {st.focusMode && focusedProfile && (
        <div className={cs.focusBanner} role="status">
          <span className={cs.focusDot} aria-hidden="true" />
          <span>
            {st.language === 'tr' ? 'Odak modu:' : st.language === 'no' ? 'Fokusmodus:' : 'Focus Mode:'} <strong>{focusedProfile.name}</strong>
          </span>
          <Button variant="primary" onClick={() => st.toggleFocusMode()}>
            {st.language === 'tr' ? 'Odaktan çık' : st.language === 'no' ? 'Avslutt fokus' : 'Exit Focus'}
          </Button>
        </div>
      )}

      {visible.length === 0 ? (
        <div className={cs.empty}>
          <div>{t.noViewports}</div>
          <Button variant="primary" onClick={() => st.setPickerOpen(true)}>
            {t.addDeviceBtn}
          </Button>
          <div>{t.emptyHint}</div>
        </div>
      ) : (
        <div
          ref={stageRef}
          className={`${cs.stage} ${stageGeometryClass}`}
          data-layout={st.model.layout}
          data-reordering={Boolean(dragState.draggingId)}
          data-cols={grid.columns ?? gridColumns(visible.length, st.model.layout)}
          data-align={st.model.alignItems || 'flex-start'}
          data-justify={st.model.justifyContent || 'flex-start'}
        >
          {st.model.layout === 'free' &&
            activeGuides.map((g, i) => (
              <div
                key={i}
                data-guide-v={g.type === 'v' ? i : undefined}
                data-guide-h={g.type === 'h' ? i : undefined}
                className={g.type === 'v' ? cs.guideV : cs.guideH}
              />
            ))}

          {slots.map(({ viewport: v, index: idx }) => (
            <div
              key={v.id}
              data-stage-slot={v.id}
              ref={(el) => {
                if (el) slotRefs.current.set(v.id, el);
                else slotRefs.current.delete(v.id);
              }}
              className={`${cs.slot} ${st.model.layout === 'free' ? cs.slotFree : ''}`}
            >
              <ViewportCard
                vp={v}
                index={idx}
                canvasZoom={canvas.zoom}
                isFreeLayout={st.model.layout === 'free'}
                isDragging={dragState.draggingId === v.id}
                isDropTarget={Boolean(dragState.draggingId) && dragState.targetIndex === idx && v.id !== dragState.draggingId}
                isReordering={Boolean(dragState.draggingId)}
                onRegister={onRegisterContent}
                onShot={() => onShot(v.id)}
                onInjected={onInjected}
                onDragStartCard={handleDragStart}
                onDragEndCard={handleDragEnd}
                onDragOverCard={handleDragOverCard}
                onDropCard={handleDropCard}
                onPointerReorder={handlePointerReorder}
                onFreeDrag={handleFreeDrag}
              />
            </div>
          ))}
        </div>
      )}
      {canvas.minimap && visible.length > 0 && (
        <Minimap
          layout={stageLayout}
          viewport={viewportSize}
          pan={canvas.pan}
          language={st.language}
          onPan={(pan) => st.setCanvasState({ pan, autoFit: false })}
        />
      )}
    </main>
  );
}
