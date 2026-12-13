import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '../common/Icon';
import { Button } from '../common/Button';
import { useStore } from './store';
import { getTranslation } from './i18n';
import { compareText } from './compare-i18n';
import { effectiveSize } from '../../core/workspace/layout';
import type { Orientation } from '../../core/types';
import {
  captureFileName,
  cropToBlob,
  cropToImageData,
  downloadBlob,
  imageDataToBlob,
  rectOf,
  requestCapture,
} from './bridge';
import { comparePixels } from '../../core/compare/pixel-diff';
import { AnnotationEditor } from './AnnotationEditor';
import s from './CompareModal.module.css';
import { getDeviceCategoryIconName } from './utils';
import { Select } from '../common/Select';
import { Slider } from '../common/Slider';
import { FileButton } from '../common/FileButton';
import { useGeometryClass } from '../common/useGeometryClass';

function pixelDiffLabel(language: string): string {
  return language === 'tr' ? 'Piksel farkı' : language === 'no' ? 'Pikselforskjell' : 'Pixel diff';
}

function annotateLabel(language: string): string {
  return language === 'tr' ? 'İşaretle' : language === 'no' ? 'Merk' : 'Annotate';
}

function pixelDiffToast(language: string, changedPercent: number): string {
  if (language === 'tr') return `Piksel farkı indirildi: %${changedPercent} değişti`;
  if (language === 'no') return `Pikselforskjell lastet ned: ${changedPercent} % endret`;
  return `Pixel diff downloaded: ${changedPercent}% changed`;
}

export function CompareModal() {
  const st = useStore();
  const t = getTranslation(st.language);
  const c = compareText(st.language);
  const viewports = st.visibleViewports();

  const [idA, setIdA] = useState<string>(viewports[0]?.id || '');
  const [idB, setIdB] = useState<string>(viewports[1]?.id || viewports[0]?.id || '');
  const [mode, setMode] = useState<'split' | 'curtain' | 'side-by-side' | 'figma'>(st.compareMode || 'split');
  const [annotateSrc, setAnnotateSrc] = useState<string | null>(null);
  const annotateButton = useRef<HTMLButtonElement | null>(null);
  const [splitPercent, setSplitPercent] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [figmaSrc, setFigmaSrc] = useState<string>('');
  const [figmaOpacity, setFigmaOpacity] = useState<number>(50);
  const [figmaBlend, setFigmaBlend] = useState<'normal' | 'difference' | 'overlay'>('normal');
  const readDesignImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => setFigmaSrc(reader.result as string);
    reader.onerror = () => st.showToast(t.screenshotFailed);
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (st.compareMode) setMode(st.compareMode);
  }, [st.compareMode]);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 1100,
    height: 650,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const splitRef = useRef<HTMLDivElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const sideRef = useRef<HTMLDivElement>(null);

  const vpA = viewports.find((v) => v.id === idA) || viewports[0];
  const vpB = viewports.find((v) => v.id === idB) || viewports[1] || viewports[0];

  const [orientA, setOrientA] = useState<Orientation>(vpA?.orientation || 'portrait');
  const [orientB, setOrientB] = useState<Orientation>(vpB?.orientation || 'portrait');

  useEffect(() => {
    if (vpA?.orientation) setOrientA(vpA.orientation);
  }, [vpA?.id, vpA?.orientation]);

  useEffect(() => {
    if (vpB?.orientation) setOrientB(vpB.orientation);
  }, [vpB?.id, vpB?.orientation]);

  const profA = vpA ? st.profileOf(vpA) : null;
  const profB = vpB ? st.profileOf(vpB) : null;

  const sizeA = profA ? effectiveSize(profA, orientA) : { width: 375, height: 667 };
  const sizeB = profB ? effectiveSize(profB, orientB) : { width: 1024, height: 768 };

  // Observe viewer container dimensions dynamically without feedback loop
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 50 && height > 50) {
          setStageSize({ width: Math.round(width), height: Math.round(height) });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keyboard shortcut: Esc to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') st.setCompareOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [st]);

  // —— Sizing Calculations ——
  // 1. Dual-Split Mode
  const availStageW = Math.max(300, stageSize.width);
  const availStageH = Math.max(200, stageSize.height);

  const paneWidthA = (availStageW * splitPercent) / 100;
  const paneWidthB = (availStageW * (100 - splitPercent)) / 100;

  const usableWA = Math.max(50, paneWidthA - 32);
  const usableWB = Math.max(50, paneWidthB - 32);
  const usableH = Math.max(50, availStageH - 74);

  const splitScaleA = Math.min(1, Math.max(0.1, usableWA / sizeA.width), Math.max(0.1, usableH / sizeA.height));
  const splitScaleB = Math.min(1, Math.max(0.1, usableWB / sizeB.width), Math.max(0.1, usableH / sizeB.height));

  // 2. Proportional Overlay Curtain Mode (Narrow phone on left, wide laptop on right, 100% full vertical height)
  const totalCurtainW = sizeA.width + sizeB.width;
  const maxCurtainStageH = Math.max(sizeA.height, sizeB.height, 800);
  const curtainFitScale = Math.min(
    1,
    Math.max(0.2, (availStageW - 32) / totalCurtainW),
    Math.max(0.2, (availStageH - 80) / maxCurtainStageH),
  );
  const curtainStageW = Math.round(totalCurtainW * curtainFitScale);
  const curtainStageH = Math.round(maxCurtainStageH * curtainFitScale);

  // Natural device width ratio (e.g. 24% for phone vs 76% for laptop)
  const naturalRatioA = Math.max(15, Math.min(85, Math.round((sizeA.width / totalCurtainW) * 100)));

  // Auto-snap curtain split to natural device ratio on device or mode change
  useEffect(() => {
    if (mode === 'curtain') {
      setSplitPercent(naturalRatioA);
    }
  }, [mode, idA, idB, orientA, orientB, naturalRatioA]);

  // —— Draggable Split / Curtain Divider Handlers ——
  const handleDividerPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);

    const activeStage = mode === 'curtain' ? curtainRef.current : splitRef.current;
    if (!activeStage) return;

    const onMove = (moveEv: PointerEvent) => {
      const rect = activeStage.getBoundingClientRect();
      const x = moveEv.clientX - rect.left;
      const minPct = mode === 'curtain' ? 10 : 12;
      const maxPct = mode === 'curtain' ? 90 : 88;
      const pct = Math.max(minPct, Math.min(maxPct, (x / rect.width) * 100));
      setSplitPercent(pct);
    };

    const onUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Snapping helpers
  const snapTo50 = () => setSplitPercent(50);
  const snapFocusA = () => setSplitPercent(75);
  const snapFocusB = () => setSplitPercent(25);
  const snapToNatural = () => setSplitPercent(naturalRatioA);

  // 3. Side-by-Side Mode (Two distinct device cards filling the stage comfortably)
  const sideUsableW = Math.max(100, (availStageW - 48) / 2 - 24);
  const sideUsableH = Math.max(100, availStageH - 64);
  const sideScaleA = Math.min(1, Math.max(0.15, sideUsableW / sizeA.width), Math.max(0.15, sideUsableH / sizeA.height));
  const sideScaleB = Math.min(1, Math.max(0.15, sideUsableW / sizeB.width), Math.max(0.15, sideUsableH / sizeB.height));

  // —— Screenshot Capture ——
  const handleTakeScreenshot = async () => {
    const targetEl = containerRef.current;
    if (!targetEl) return;
    try {
      const dataUrl = await requestCapture('png');
      const rect = rectOf(targetEl);
      const blob = await cropToBlob(dataUrl, rect, 'png');
      const nameA = (profA?.name || 'A').replace(/\s+/g, '-');
      const nameB = (profB?.name || 'B').replace(/\s+/g, '-');
      downloadBlob(
        blob,
        captureFileName({
          device: `compare-${mode}-${nameA}-vs-${nameB}`,
          w: Math.round(rect.width),
          h: Math.round(rect.height),
          ext: 'png',
        }),
      );
      st.showToast(t.screenshotSaved);
    } catch (e) {
      st.showToast(`${t.screenshotFailed}: ${(e as Error).message}`);
    }
  };

  // —— Annotate: captures the compare area and opens the annotation editor on it ——
  const handleAnnotate = async (event: React.MouseEvent<HTMLButtonElement>) => {
    annotateButton.current = event.currentTarget;
    const targetEl = containerRef.current;
    if (!targetEl) return;
    try {
      const dataUrl = await requestCapture('png');
      const blob = await cropToBlob(dataUrl, rectOf(targetEl), 'png');
      setAnnotateSrc(URL.createObjectURL(blob));
    } catch (e) {
      st.showToast(`${t.screenshotFailed}: ${(e as Error).message}`);
    }
  };

  useEffect(() => {
    if (annotateSrc) return () => URL.revokeObjectURL(annotateSrc);
  }, [annotateSrc]);

  const closeAnnotate = () => {
    setAnnotateSrc(null);
    requestAnimationFrame(() => annotateButton.current?.focus());
  };

  // —— Pixel diff: crops both rendered panes from one capture and compares them pixel by pixel ——
  const handlePixelDiff = async () => {
    const [bodyA, bodyB] = Array.from(splitRef.current?.querySelectorAll<HTMLElement>(`:scope > .${s.splitPane} .${s.paneBody}`) ?? []);
    if (!bodyA || !bodyB) return;
    try {
      const dataUrl = await requestCapture('png');
      const rectA = rectOf(bodyA);
      const rectB = rectOf(bodyB);
      const target = {
        width: Math.round(Math.min(rectA.width, rectB.width)),
        height: Math.round(Math.min(rectA.height, rectB.height)),
      };
      const [imageA, imageB] = await Promise.all([
        cropToImageData(dataUrl, rectA, target),
        cropToImageData(dataUrl, rectB, target),
      ]);
      const diff = comparePixels(imageA.data, imageB.data, target.width, target.height);
      const blob = await imageDataToBlob(diff);
      const nameA = (profA?.name || 'A').replace(/\s+/g, '-');
      const nameB = (profB?.name || 'B').replace(/\s+/g, '-');
      downloadBlob(blob, captureFileName({ device: `pixel-diff-${nameA}-vs-${nameB}`, w: target.width, h: target.height, ext: 'png' }));
      st.showToast(pixelDiffToast(st.language, diff.changedPercent));
    } catch (e) {
      st.showToast(`${t.screenshotFailed}: ${(e as Error).message}`);
    }
  };

  // Every size and ratio of the three compare views reaches the stylesheet as numeric custom properties.
  const geometry = useGeometryClass({
    '--vg-split': splitPercent,
    '--vg-a-w': sizeA.width, '--vg-a-h': sizeA.height, '--vg-b-w': sizeB.width, '--vg-b-h': sizeB.height,
    '--vg-split-scale-a': splitScaleA, '--vg-split-scale-b': splitScaleB,
    '--vg-side-scale-a': sideScaleA, '--vg-side-scale-b': sideScaleB,
    '--vg-curtain-w': curtainStageW, '--vg-curtain-h': curtainStageH, '--vg-curtain-scale': curtainFitScale,
    '--vg-figma-opacity': figmaOpacity / 100,
  });

  if (!vpA || !vpB) return null;

  return (
    <div
      className={`${s.overlay} ${geometry}`}
      data-dragging={isDragging}
      data-blend={figmaBlend}
      onClick={(e) => {
        if (e.target === e.currentTarget) st.setCompareOpen(false);
      }}
    >
      {annotateSrc && (
        <AnnotationEditor src={annotateSrc} language={st.language} onClose={closeAnnotate} />
      )}
      <div className={s.modal} role="dialog" aria-modal="true" aria-labelledby="vg-compare-title"
        aria-hidden={annotateSrc ? true : undefined} {...(annotateSrc ? { inert: '' } : {})}>
        {/* Top Header */}
        <div className={s.header}>
          <div className={s.headerTitle}>
            <Icon name="scale" />
            <span id="vg-compare-title">{t.compareTitle}</span>
          </div>

          <div className={s.controls}>
            {/* View Mode Toggle: Dual Split, Curtain Overlay, Side by Side */}
            <div className={s.modeToggle}>
              <Button
                type="button"
                className={`${s.modeBtn} ${mode === 'split' ? s.modeBtnActive : ''}`}
                onClick={() => setMode('split')}
                title={t.compareSplit}
              >
                <Icon name="splitHorizontal" /> {t.compareSplit}
              </Button>
              <Button
                type="button"
                className={`${s.modeBtn} ${mode === 'curtain' ? s.modeBtnActive : ''}`}
                onClick={() => setMode('curtain')}
                title={t.compareCurtain}
              >
                <Icon name="curtain" /> {t.compareCurtain}
              </Button>
              <Button
                type="button"
                className={`${s.modeBtn} ${mode === 'side-by-side' ? s.modeBtnActive : ''}`}
                onClick={() => setMode('side-by-side')}
                title={t.compareSideBySide}
              >
                <Icon name="columns" /> {t.compareSideBySide}
              </Button>
              <Button
                type="button"
                className={`${s.modeBtn} ${mode === 'figma' ? s.modeBtnActive : ''}`}
                onClick={() => setMode('figma')}
                title={c.designOverlayTitle}
              >
                <Icon name="palette" /> {c.designOverlay}
              </Button>
            </div>

            {/* Select Device A */}
            <div className={s.selectGroup}>
              <span>A:</span>
              <Select value={idA} onChange={(e) => setIdA(e.target.value)} aria-label={c.device('A')}>
                {viewports.map((v) => (
                  <option key={v.id} value={v.id}>
                    {st.profileOf(v).name}
                  </option>
                ))}
              </Select>
            </div>

            {/* Select Device B */}
            <div className={s.selectGroup}>
              <span>B:</span>
              <Select value={idB} onChange={(e) => setIdB(e.target.value)} aria-label={c.device('B')}>
                {viewports.map((v) => (
                  <option key={v.id} value={v.id}>
                    {st.profileOf(v).name}
                  </option>
                ))}
              </Select>
            </div>

            {/* Reset / Equalize Split Button (Split or Curtain Mode) */}
            {mode !== 'side-by-side' && mode !== 'figma' && (
              <Button
                type="button"
                className={s.actionBtn}
                onClick={mode === 'curtain' ? snapToNatural : snapTo50}
                title={mode === 'curtain' ? c.naturalRatioTitle : t.resetSplit}
              >
                <Icon name="target" /> {mode === 'curtain' ? c.naturalRatio(c.pct(naturalRatioA)) : t.resetSplit}
              </Button>
            )}

            {/* Screenshot Button */}
            <Button
              type="button"
              className={s.actionBtn}
              onClick={handleTakeScreenshot}
              title={t.shotOne}
            >
              <Icon name="camera" /> {t.shotOne.split(' ')[0]}
            </Button>

            <Button type="button" className={s.actionBtn} onClick={handleAnnotate} title={annotateLabel(st.language)}>
              {annotateLabel(st.language)}
            </Button>

            {mode === 'split' && (
              <Button
                type="button"
                className={s.actionBtn}
                onClick={handlePixelDiff}
                title={pixelDiffLabel(st.language)}
              >
                <Icon name="refresh" /> {pixelDiffLabel(st.language)}
              </Button>
            )}

            {/* Close Button */}
            <Button
              type="button"
              className={s.closeBtn}
              onClick={() => st.setCompareOpen(false)}
              title={c.close}
            >
              <Icon name="close" />
            </Button>
          </div>
        </div>

        {/* Comparison Stage Viewer */}
        <div ref={containerRef} className={s.viewerContainer}>
          {mode === 'figma' ? (
            <div className={s.figmaStage}>
              <div className={s.figmaControlsBar}>
                <div className={s.figmaControlItem}>
                  <strong className={s.accentText}>{c.designImage}</strong>
                  <FileButton accept="image/*" onFile={readDesignImage}>
                    <Icon name="folder" size={12} /> {figmaSrc ? c.change : c.chooseFile}
                  </FileButton>
                </div>
                {figmaSrc && (
                  <>
                    <div className={s.figmaControlItem}>
                      <span>{c.opacity}: {c.pct(figmaOpacity)}</span>
                      <Slider
                        min="0"
                        max="100"
                        value={figmaOpacity}
                        onChange={(e) => setFigmaOpacity(Number(e.target.value))}
                        className={s.figmaSlider}
                      />
                    </div>
                    <div className={s.figmaControlItem}>
                      <span>{c.blend}</span>
                      <Select
                        value={figmaBlend}
                        onChange={(e) => setFigmaBlend(e.target.value as typeof figmaBlend)}
                      >
                        <option value="normal">{c.blendNormal}</option>
                        <option value="difference">{c.blendDifference}</option>
                        <option value="overlay">{c.blendOverlay}</option>
                      </Select>
                    </div>
                    <Button
                      type="button"
                      className={s.actionBtn}
                      onClick={() => setFigmaSrc('')}
                    >
                      {c.removeDesign}
                    </Button>
                  </>
                )}
              </div>

              {figmaSrc ? (
                <div
                  className={`${s.figmaStageBox} ${s.figmaBox}`}
                >
                  <iframe
                    key={`figma-a-${vpA.id}-${orientA}`}
                    src={vpA.url || 'about:blank'}
                    className={`${s.liveFrame} ${s.frameSideA}`}
                    title={c.liveFrame}
                  />
                  <img
                    src={figmaSrc}
                    alt={c.designOverlay}
                    className={`${s.figmaOverlayImg} ${s.figmaOverlayFill}`}
                  />
                </div>
              ) : (
                <div className={s.figmaDropzone}>
                  <Icon name="palette" size={40} />
                  <h4 className={s.dropTitle}>{c.dropTitle}</h4>
                  <p className={s.dropText}>
                    {c.dropText(profA?.name || c.deviceFallback)}
                  </p>
                  <FileButton variant="primary" accept="image/*" onFile={readDesignImage}>
                    {c.chooseFileFormats}
                  </FileButton>
                </div>
              )}
            </div>
          ) : mode === 'split' ? (
            /* =========================================================
               1. DUAL-SPLIT RESIZABLE VIEW
               Both devices render 100% complete and scale smoothly!
               ========================================================= */
            <div ref={splitRef} className={s.splitDualStage}>
              {/* Left Pane (Device A - Completely Rendered) */}
              <div
                className={`${s.splitPane} ${s.paneA}`}
              >
                <div className={s.paneHeader}>
                  <div className={s.paneTitle}>
                    <span><Icon name={getDeviceCategoryIconName(profA?.category)} /></span>
                    <span>A: {profA?.name}</span>
                  </div>
                  <div className={s.paneMeta}>
                    <span>
                      {sizeA.width}×{sizeA.height} ({c.pct(Math.round(splitScaleA * 100))})
                    </span>
                    <Button
                      type="button"
                      className={s.paneActionBtn}
                      onClick={() => setOrientA((o) => (o === 'portrait' ? 'landscape' : 'portrait'))}
                      title={c.rotate}
                    >
                      <Icon name="refresh" />
                    </Button>
                  </div>
                </div>

                <div className={s.paneBody}>
                  <div
                    className={`${s.deviceFrame} ${s.splitBoxA}`}
                  >
                    <iframe
                      key={`dual-split-a-${vpA.id}-${orientA}`}
                      src={vpA.url || 'about:blank'}
                      className={`${s.liveFrame} ${s.frameSplitA}`}
                      title="Compare Device A"
                    />
                  </div>
                </div>
              </div>

              {/* Right Pane (Device B - Completely Rendered) */}
              <div
                className={`${s.splitPane} ${s.paneB}`}
              >
                <div className={s.paneHeader}>
                  <div className={s.paneTitle}>
                    <span><Icon name={getDeviceCategoryIconName(profB?.category)} /></span>
                    <span>B: {profB?.name}</span>
                  </div>
                  <div className={s.paneMeta}>
                    <span>
                      {sizeB.width}×{sizeB.height} ({c.pct(Math.round(splitScaleB * 100))})
                    </span>
                    <Button
                      type="button"
                      className={s.paneActionBtn}
                      onClick={() => setOrientB((o) => (o === 'portrait' ? 'landscape' : 'portrait'))}
                      title={c.rotate}
                    >
                      <Icon name="refresh" />
                    </Button>
                  </div>
                </div>

                <div className={s.paneBody}>
                  <div
                    className={`${s.deviceFrame} ${s.splitBoxB}`}
                  >
                    <iframe
                      key={`dual-split-b-${vpB.id}-${orientB}`}
                      src={vpB.url || 'about:blank'}
                      className={`${s.liveFrame} ${s.frameSplitB}`}
                      title="Compare Device B"
                    />
                  </div>
                </div>
              </div>

              {/* Center Draggable Divider */}
              <div
                className={`${s.splitDividerBar} ${s.dividerAt}`}
                onPointerDown={handleDividerPointerDown}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  snapTo50();
                }}
                title={c.dividerTitle}
              >
                <div
                  className={s.splitDividerHandle}
                  onPointerDown={handleDividerPointerDown}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    snapTo50();
                  }}
                >
                  <Icon name="arrowLeftRight" />
                </div>
              </div>

              {/* Bottom Quick-Snap Floating Pills */}
              <div className={s.bottomFloatingBar}>
                <Button
                  type="button"
                  className={`${s.snapPill} ${splitPercent >= 65 ? s.snapPillActive : ''}`}
                  onClick={snapFocusA}
                  title={c.focusDevice('A')}
                >
                  <Icon name="chevronLeft" /> {profA?.name} ({c.pct(Math.round(splitPercent))})
                </Button>
                <Button
                  type="button"
                  className={`${s.snapPill} ${Math.abs(splitPercent - 50) < 3 ? s.snapPillActive : ''}`}
                  onClick={snapTo50}
                  title={c.equalSplit}
                >
                  <Icon name="target" /> 50 / 50
                </Button>
                <Button
                  type="button"
                  className={`${s.snapPill} ${splitPercent <= 35 ? s.snapPillActive : ''}`}
                  onClick={snapFocusB}
                  title={c.focusDevice('B')}
                >
                  ({c.pct(Math.round(100 - splitPercent))}) {profB?.name} <Icon name="chevronRight" />
                </Button>
              </div>
            </div>
          ) : mode === 'curtain' ? (
            /* =========================================================
               2. PROPORTIONAL OVERLAY / CURTAIN VIEW
               Narrow phone on left, wide laptop on right, full 100% vertical height
               ========================================================= */
            <div
              ref={curtainRef}
              className={`${s.curtainProportionalStage} ${s.curtainSize}`}
              onClick={(e) => {
                if (!curtainRef.current) return;
                const rect = curtainRef.current.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const pct = Math.max(10, Math.min(90, (x / rect.width) * 100));
                setSplitPercent(pct);
              }}
            >
              {/* Left Pane: Device A (e.g. Phone - Narrow) */}
              <div
                className={`${s.curtainPaneA} ${s.paneA}`}
              >
                <div className={s.curtainHeaderA}>
                  <div className={s.curtainTitle}>
                    <Icon name={getDeviceCategoryIconName(profA?.category)} /> A: {profA?.name}
                  </div>
                  <span className={s.curtainBadgeDims}>
                    {sizeA.width}×{sizeA.height}
                  </span>
                </div>
                <div className={s.curtainFrameBox}>
                  <iframe
                    key={`curtain-a-${vpA.id}-${orientA}`}
                    src={vpA.url || 'about:blank'}
                    className={`${s.liveFrame} ${s.frameCurtainA}`}
                    title="Curtain Viewport A"
                  />
                </div>
              </div>

              {/* Right Pane: Device B (e.g. Laptop - Wide) */}
              <div
                className={`${s.curtainPaneB} ${s.paneB}`}
              >
                <div className={s.curtainHeaderB}>
                  <div className={s.curtainTitle}>
                    <Icon name={getDeviceCategoryIconName(profB?.category)} /> B: {profB?.name}
                  </div>
                  <span className={s.curtainBadgeDims}>
                    {sizeB.width}×{sizeB.height}
                  </span>
                </div>
                <div className={s.curtainFrameBox}>
                  <iframe
                    key={`curtain-b-${vpB.id}-${orientB}`}
                    src={vpB.url || 'about:blank'}
                    className={`${s.liveFrame} ${s.frameCurtainB}`}
                    title="Curtain Viewport B"
                  />
                </div>
              </div>

              {/* Draggable Divider Handle */}
              <div
                className={`${s.curtainDivider} ${s.dividerAt}`}
                onPointerDown={handleDividerPointerDown}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  snapToNatural();
                }}
                title={c.curtainDividerTitle}
              >
                <div className={s.curtainDividerTag}>
                  <Icon name="chevronLeft" /> {profA?.name} | {profB?.name} <Icon name="chevronRight" />
                </div>
                <div
                  className={s.curtainHandle}
                  onPointerDown={handleDividerPointerDown}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    snapToNatural();
                  }}
                >
                  <Icon name="arrowLeftRight" />
                </div>
              </div>

              {/* Bottom Badges & Controls */}
              <div className={s.bottomFloatingBar}>
                <Button
                  type="button"
                  className={s.paneActionBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOrientA((o) => (o === 'portrait' ? 'landscape' : 'portrait'));
                  }}
                  title={c.rotateDevice('A')}
                >
                  <Icon name="refresh" /> A
                </Button>
                <Button
                  type="button"
                  className={`${s.snapPill} ${Math.abs(splitPercent - naturalRatioA) < 2 ? s.snapPillActive : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    snapToNatural();
                  }}
                  title={c.physicalRatioTitle}
                >
                  <Icon name="deviceMobile" /> {c.naturalDeviceRatio(c.pct(naturalRatioA), c.pct(100 - naturalRatioA))}
                </Button>
                <Button
                  type="button"
                  className={`${s.snapPill} ${Math.abs(splitPercent - 50) < 2 ? s.snapPillActive : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    snapTo50();
                  }}
                  title={c.equalSplit}
                >
                  <Icon name="target" /> %50 / %50
                </Button>
                <Button
                  type="button"
                  className={s.paneActionBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOrientB((o) => (o === 'portrait' ? 'landscape' : 'portrait'));
                  }}
                  title={c.rotateDevice('B')}
                >
                  <Icon name="refresh" /> B
                </Button>
                <Button
                  type="button"
                  className={`${s.snapPill} ${s.snapPillActive}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMode('split');
                  }}
                  title={c.dualSplitHint(t.compareSplit)}
                >
                  <Icon name="splitHorizontal" /> {t.compareSplit}
                </Button>
              </div>
            </div>
          ) : (
            /* =========================================================
               3. SIDE-BY-SIDE VIEW
               ========================================================= */
            <div ref={sideRef} className={s.sideBySideStage}>
              {/* Card A */}
              <div className={s.sideCard}>
                <div className={s.sideCardHeader}>
                  <span>
                    <Icon name={getDeviceCategoryIconName(profA?.category)} /> A: {profA?.name}
                  </span>
                  <div className={s.inlineRow}>
                    <span>
                      {sizeA.width}×{sizeA.height} ({c.pct(Math.round(sideScaleA * 100))})
                    </span>
                    <Button
                      type="button"
                      className={s.paneActionBtn}
                      onClick={() => setOrientA((o) => (o === 'portrait' ? 'landscape' : 'portrait'))}
                      title={c.rotate}
                    >
                      <Icon name="refresh" />
                    </Button>
                  </div>
                </div>
                <div
                  className={`${s.sideFrame} ${s.sideBoxA}`}
                >
                  <iframe
                    key={`side-a-${vpA.id}-${orientA}`}
                    src={vpA.url || 'about:blank'}
                    className={`${s.liveFrame} ${s.frameSideA}`}
                    title="Side Viewport A"
                  />
                </div>
              </div>

              {/* Card B */}
              <div className={s.sideCard}>
                <div className={s.sideCardHeader}>
                  <span>
                    <Icon name={getDeviceCategoryIconName(profB?.category)} /> B: {profB?.name}
                  </span>
                  <div className={s.inlineRow}>
                    <span>
                      {sizeB.width}×{sizeB.height} ({c.pct(Math.round(sideScaleB * 100))})
                    </span>
                    <Button
                      type="button"
                      className={s.paneActionBtn}
                      onClick={() => setOrientB((o) => (o === 'portrait' ? 'landscape' : 'portrait'))}
                      title={c.rotate}
                    >
                      <Icon name="refresh" />
                    </Button>
                  </div>
                </div>
                <div
                  className={`${s.sideFrame} ${s.sideBoxB}`}
                >
                  <iframe
                    key={`side-b-${vpB.id}-${orientB}`}
                    src={vpB.url || 'about:blank'}
                    className={`${s.liveFrame} ${s.frameSideB}`}
                    title="Side Viewport B"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
