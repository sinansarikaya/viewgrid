import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Icon } from '../common/Icon';
import s from './styles.module.css';
import { useStore } from './store';
import type { ViewportState } from '../../core/types';
import { DEFAULT_VIEWPORT_APPEARANCE, ZOOM_PRESETS } from '../../core/types';
import { clampZoom, effectiveSize } from '../../core/workspace/layout';
import { DeviceFrame } from './DeviceFrame';
import { getTranslation } from './i18n';
import { getDeviceCategoryIconName } from './utils';
import { preparePreview, sendAgentCmd } from './bridge';
import { Button } from '../common/Button';
import { useGeometryClass } from '../common/useGeometryClass';
import { b } from '../../platform/browser';
import cardStyles from './ViewportCard.module.css';
import { Select } from '../common/Select';

interface Props {
  vp: ViewportState;
  index: number;
  canvasZoom?: number;
  isDragging?: boolean;
  isDropTarget?: boolean;
  isReordering?: boolean;
  onPointerReorder?: (id: string, event: React.PointerEvent<HTMLButtonElement>) => void;
  isFreeLayout?: boolean;
  onRegister: (id: string, el: HTMLElement | null) => void;
  onShot: () => void;
  onInjected: () => void;
  onDragStartCard?: (id: string) => void;
  onDragEndCard?: () => void;
  onDragOverCard?: (idx: number, pos?: 'before' | 'after') => void;
  onDropCard?: (idx: number, pos?: 'before' | 'after') => void;
  onFreeDrag?: (id: string, e: React.MouseEvent<HTMLDivElement>) => void;
}

export function ViewportCard({
  vp,
  index,
  canvasZoom = 1,
  isDragging,
  isDropTarget,
  isReordering,
  onPointerReorder,
  isFreeLayout,
  onRegister,
  onShot,
  onInjected,
  onDragStartCard,
  onDragEndCard,
  onDragOverCard,
  onDropCard,
  onFreeDrag,
}: Props) {
  const st = useStore();
  const t = getTranslation(st.language);
  const cardText = {
    tr: {
      reorder: 'Sürükleyip sıralayın',
      settings: 'Cihaz ayarları',
      expandRail: 'Araç çubuğunu genişlet',
      collapseRail: 'Araç çubuğunu daralt',
      inspector: 'Denetleyiciyi aç',
      openBrowser: 'Tarayıcıda aç',
      setPrimary: 'Birincil cihaz yap',
      focus: 'Odak modu',
      reload: 'Görünümü yenile',
      resetZoom: 'Zoom sıfırla',
      zoomIn: 'Cihazı yakınlaştır',
      zoomOut: 'Cihazı uzaklaştır',
      preparing: 'Önizleme hazırlanıyor…',
      retry: 'Tekrar dene',
    },
    en: {
      reorder: 'Drag to reorder',
      settings: 'Device settings',
      expandRail: 'Expand action toolbar',
      collapseRail: 'Collapse action toolbar',
      inspector: 'Open Inspector',
      openBrowser: 'Open in browser',
      setPrimary: 'Set as primary device',
      focus: 'Focus mode',
      reload: 'Reload viewport',
      resetZoom: 'Reset zoom',
      zoomIn: 'Zoom device in',
      zoomOut: 'Zoom device out',
      preparing: 'Preparing preview…',
      retry: 'Retry',
    },
    no: {
      reorder: 'Dra for å endre rekkefølge',
      settings: 'Enhetsinnstillinger',
      expandRail: 'Utvid verktøylinje',
      collapseRail: 'Skjul verktøylinje',
      inspector: 'Åpne inspektør',
      openBrowser: 'Åpne i nettleser',
      setPrimary: 'Sett som hovedenhet',
      focus: 'Fokusmodus',
      reload: 'Last visningen på nytt',
      resetZoom: 'Tilbakestill zoom',
      zoomIn: 'Zoom enhet inn',
      zoomOut: 'Zoom enhet ut',
      preparing: 'Forbereder forhåndsvisning…',
      retry: 'Prøv igjen',
    },
  }[st.language];

  const profile = st.profileOf(vp);
  const appearance = { ...DEFAULT_VIEWPORT_APPEARANCE, ...vp.appearance };
  const logical = effectiveSize(profile, vp.orientation);
  const fitted = st.fitZooms[vp.id] !== undefined;
  const deviceZoom = fitted ? vp.zoom : clampZoom(vp.zoom);
  const effectiveScale = Math.max(0.08, deviceZoom * canvasZoom);
  const display = {
    width: Math.max(1, Math.round(logical.width * effectiveScale)),
    height: Math.max(1, Math.round(logical.height * effectiveScale)),
  };
  const contentRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = React.useId();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [railExpanded, setRailExpanded] = React.useState(false);
  const [menuPlacement, setMenuPlacement] = React.useState({ above: false, maxHeight: 480, shift: 0 });

  useLayoutEffect(() => {
    if (!menuOpen) return;
    const positionMenu = () => {
      const anchor = menuRef.current?.getBoundingClientRect();
      const body = menuRef.current?.querySelector<HTMLElement>('[aria-hidden]');
      if (!anchor || !body) return;
      const below = Math.max(0, window.innerHeight - anchor.bottom - 8);
      const above = Math.max(0, anchor.top - 8);
      const opensAbove = below < Math.min(body.scrollHeight + 22, 480) && above > below;
      const width = body.getBoundingClientRect().width;
      const desiredLeft = anchor.right - width;
      const left = Math.max(8, Math.min(window.innerWidth - width - 8, desiredLeft));
      setMenuPlacement({ above: opensAbove, maxHeight: Math.max(24, opensAbove ? above : below), shift: left - desiredLeft });
    };
    positionMenu();
    window.addEventListener('resize', positionMenu);
    window.addEventListener('scroll', positionMenu, true);
    return () => {
      window.removeEventListener('resize', positionMenu);
      window.removeEventListener('scroll', positionMenu, true);
    };
  }, [menuOpen, menuId]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setMenuOpen(false);
      menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    };
    const closeOnFrameFocus = () => {
      if (document.activeElement instanceof HTMLIFrameElement) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('keydown', closeEscape, true);
    window.addEventListener('blur', closeOnFrameFocus);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('keydown', closeEscape, true);
      window.removeEventListener('blur', closeOnFrameFocus);
    };
  }, [menuOpen]);

  const gripPointerRef = useRef(false);
  const [attempt, setAttempt] = React.useState(0);
  const [preview, setPreview] = React.useState<{ url: string; generation: number; ready: boolean; error?: string }>({ url: '', generation: -1, ready: false });
  const previewReady = preview.ready && preview.url === vp.url && preview.generation === st.previewGeneration;

  useEffect(() => {
    let canceled = false;
    const current = { url: vp.url, generation: st.previewGeneration };
    setPreview({ ...current, ready: false });
    if (!vp.url) {
      setPreview({ ...current, ready: true });
      return;
    }
    void preparePreview(vp.url)
      .then(() => {
        if (!canceled) setPreview({ ...current, ready: true });
      })
      .catch((error: Error) => {
        if (!canceled) setPreview({ ...current, ready: false, error: error.message });
      });
    return () => {
      canceled = true;
    };
  }, [vp.url, st.previewGeneration, attempt]);

  const [touchPos, setTouchPos] = React.useState<{ x: number; y: number; active: boolean; visible: boolean }>({
    x: 0,
    y: 0,
    active: false,
    visible: false,
  });

  useEffect(() => {
    onRegister(vp.id, contentRef.current);
    return () => onRegister(vp.id, null);
  }, [vp.id, onRegister]);

  useEffect(() => {
    const el = iframeRef.current;
    if (!el?.contentWindow) return;
    const scheme = vp.colorScheme || 'auto';
    el.contentWindow.postMessage({ type: 'vg/agent-do', cmd: 'setColorScheme', scheme }, '*');
    sendAgentCmd([vp.id], 'setColorScheme', undefined, { scheme });
  }, [vp.id, vp.url, vp.colorScheme]);

  useEffect(() => {
    const el = iframeRef.current;
    if (!el?.contentWindow) return;
    const enabled = !!st.model.touchCursor && !!profile.touchSupport;
    el.contentWindow.postMessage({ type: 'vg/agent-do', cmd: 'setTouchCursor', enabled }, '*');
    sendAgentCmd([vp.id], 'setTouchCursor', undefined, { enabled });
  }, [vp.id, vp.url, st.model.touchCursor, profile.touchSupport]);

  useEffect(() => {
    const el = iframeRef.current;
    if (!el) return;
    const onLoad = () => {
      onInjected();
      el.contentWindow?.postMessage({ type: 'vg/agent-do', cmd: 'setColorScheme', scheme: vp.colorScheme || 'auto' }, '*');
      el.contentWindow?.postMessage(
        {
          type: 'vg/agent-do',
          cmd: 'setTouchCursor',
          enabled: !!st.model.touchCursor && !!profile.touchSupport,
        },
        '*',
      );
    };
    el.addEventListener('load', onLoad);
    return () => el.removeEventListener('load', onLoad);
  }, [onInjected, vp.url, previewReady, st.previewGeneration, vp.colorScheme, st.model.touchCursor, profile.touchSupport]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!st.model.touchCursor || !profile.touchSupport) return;
    const rect = contentRef.current?.getBoundingClientRect();
    if (rect) {
      setTouchPos((p) => ({
        ...p,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        visible: true,
      }));
    }
  };

  const openInBrowser = () => {
    if (!vp.url) return;
    try {
      void b.tabs?.create?.({ url: vp.url });
    } catch {
      window.open(vp.url, '_blank', 'noopener,noreferrer');
    }
  };

  const geometryClass = useGeometryClass({
    '--vg-display-width': display.width,
    '--vg-display-height': display.height,
    '--vg-logical-width': logical.width,
    '--vg-logical-height': logical.height,
    '--vg-menu-max-height': menuPlacement.maxHeight,
    '--vg-menu-shift': menuPlacement.shift,
    '--vg-scale': effectiveScale,
    '--vg-touch-x': touchPos.x,
    '--vg-touch-y': touchPos.y,
  });

  const isNarrow = display.width < 195;
  const isTiny = display.width < 76;
  const isCompactRail = !railExpanded && display.height < 214;
  const isMiniRail = !railExpanded && display.height < 160;
  const isSelected = st.focusedId === vp.id;
  const frameEnabled = Boolean(st.model.frames && appearance.frame);
  const railModeClass =
    appearance.toolbar === 'hidden'
      ? cardStyles.actionRailHidden
      : appearance.toolbar === 'hover'
      ? cardStyles.actionRailHover
      : '';

  return (
    <div
      data-viewport-id={vp.id}
      className={`${s.card} ${cardStyles.cardRoot} ${geometryClass} ${st.focusedId === vp.id ? s.cardFocused : ''} ${isDragging ? s.cardDragging : ''} ${isDropTarget ? s.cardDropTarget : ''} ${menuOpen && !isDragging ? cardStyles.cardMenuOpen : ''}`}
      onDragOver={(e) => {
        if (!isReordering) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const rect = e.currentTarget.getBoundingClientRect();
        const isAfter = e.clientX - rect.left > rect.width / 2;
        onDragOverCard?.(index, isAfter ? 'after' : 'before');
      }}
      onDrop={(e) => {
        if (!isReordering) return;
        e.preventDefault();
        const rect = e.currentTarget.getBoundingClientRect();
        const isAfter = e.clientX - rect.left > rect.width / 2;
        onDropCard?.(index, isAfter ? 'after' : 'before');
      }}
      onMouseDown={() => st.focus(vp.id)}
    >
      {isDropTarget && (
        <div className={s.dropTargetBadge}>
          <Icon name="arrowDown" />
          <span>{t.dropHere}</span>
        </div>
      )}

      <div className={cardStyles.deviceStack}>
        <div
          className={`${s.cardHeader} ${cardStyles.header} ${isSelected ? cardStyles.headerSelected : ''} ${isNarrow ? cardStyles.headerNarrow : ''} ${isTiny ? cardStyles.headerTiny : ''} ${vp.minimized ? cardStyles.headerCompact : ''}`}
          draggable={!isFreeLayout}
          title={`${profile.name} · ${logical.width}×${logical.height} · ${Math.round(vp.zoom * 100)}%`}
          onPointerDownCapture={(e) => {
            gripPointerRef.current = e.target instanceof Element && Boolean(e.target.closest('[data-reorder-grip]'));
          }}
          onMouseDown={(e) => {
            if (isFreeLayout && onFreeDrag) {
              e.preventDefault();
              e.stopPropagation();
              onFreeDrag(vp.id, e);
            }
          }}
          onDragStart={(e) => {
            if (isFreeLayout) return;
            if (gripPointerRef.current) {
              e.preventDefault();
              return;
            }
            e.dataTransfer.setData('text/viewgrid-card-id', vp.id);
            e.dataTransfer.setData('text/plain', vp.id);
            e.dataTransfer.effectAllowed = 'move';
            onDragStartCard?.(vp.id);
          }}
          onDragEnd={() => {
            if (isFreeLayout) return;
            onDragEndCard?.();
          }}
        >
          <div className={cardStyles.deviceInfo}>
            <Button
              iconOnly
              data-reorder-grip=""
              className={cardStyles.drag}
              aria-label={`${cardText.reorder}: ${profile.name}`}
              title={`${cardText.reorder} · Alt+↑ / Alt+↓`}
              onPointerDown={isFreeLayout ? undefined : (event) => onPointerReorder?.(vp.id, event)}
              onKeyDown={(event) => {
                if (!event.altKey || !['ArrowUp', 'ArrowDown', 'Home', 'End', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
                event.preventDefault();
                event.stopPropagation();
                if (isFreeLayout) {
                  const pos = vp.position ?? { x: 24, y: 24 };
                  st.beginPositionHistory?.();
                  st.setPosition?.(vp.id, {
                    x: Math.max(0, pos.x + (event.key === 'ArrowLeft' ? -20 : event.key === 'ArrowRight' ? 20 : 0)),
                    y: Math.max(0, pos.y + (event.key === 'ArrowUp' ? -20 : event.key === 'ArrowDown' ? 20 : 0)),
                  });
                  return;
                }
                const list = st.visibleViewports?.() ?? [];
                const idx = list.findIndex((item) => item.id === vp.id);
                const target =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                    ? list.length - 1
                    : Math.max(0, Math.min(list.length - 1, idx + (event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1)));
                if (list[target]) st.reorderById?.(vp.id, list[target]!.id);
              }}
            >
              <Icon name="grip" size={13} />
            </Button>
            <span className={s.deviceIcon}>
              <Icon name={getDeviceCategoryIconName(profile.category)} size={14} />
            </span>
            {appearance.showName && !isTiny && <strong className={cardStyles.deviceNameText}>{profile.name}</strong>}
            {appearance.showViewport && !isNarrow && (
              <span className={cardStyles.dimLabel}>
                {logical.width} × {logical.height}
              </span>
            )}
          </div>

          <div className={cardStyles.headerControls} onMouseDown={(e) => e.stopPropagation()} draggable={false}>
            {!isNarrow ? (
              <Select
                className={cardStyles.headerZoomSelect}
                value={vp.zoom}
                onChange={(e) => st.setZoom(vp.id, Number(e.target.value))}
                title={t.zoomPresets}
                aria-label={
                  st.language === 'tr'
                    ? 'Gösterim zoom’u (CSS ölçüsü değişmez)'
                    : st.language === 'no'
                    ? 'Visningszoom (CSS-størrelse uendret)'
                    : 'Display zoom (CSS size unchanged)'
                }
              >
                {[...ZOOM_PRESETS, vp.zoom]
                  .filter((z, i, a) => a.indexOf(z) === i)
                  .sort((a, b) => a - b)
                  .map((z) => (
                    <option key={z} value={z} disabled={fitted && !ZOOM_PRESETS.includes(z)}>
                      {fitted && !ZOOM_PRESETS.includes(z) ? 'Fit ' : ''}
                      {Math.round(z * 100)}%
                    </option>
                  ))}
              </Select>
            ) : (
              !isTiny && (
                <Button
                  className={cardStyles.zoomPill}
                  onClick={() => setMenuOpen((open) => !open)}
                  title={t.zoomPresets}
                >
                  {Math.round(vp.zoom * 100)}%
                </Button>
              )
            )}

            <div ref={menuRef} className={cardStyles.menu}>
              <Button
                tooltip={cardText.settings}
                iconOnly
                className={cardStyles.menuTrigger}
                aria-label={profile.name + ' ' + cardText.settings}
                aria-expanded={menuOpen}
                aria-controls={menuId}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <Icon name="moreVertical" size={14} />
              </Button>
              <div
                id={menuId}
                className={`${cardStyles.menuBody} ${menuOpen ? cardStyles.menuOpen : ''} ${menuPlacement.above ? cardStyles.menuAbove : ''}`}
                aria-hidden={!menuOpen}
                {...(!menuOpen ? { inert: '' } : {})}
              >
                <span
                  className={s.dprChip}
                  title={
                    st.language === 'tr'
                      ? 'DPR: cihaz bilgisi, gerçek cihaz emülasyonu değildir'
                      : st.language === 'no'
                      ? 'DPR: enhetsmetadata, ikke ekte enhetsemulering'
                      : 'DPR: device metadata, not real device emulation'
                  }
                >
                  {logical.width}×{logical.height} · DPR {profile.devicePixelRatio}x
                </span>

                {isNarrow && (
                  <label className={cardStyles.menuZoomRow}>
                    <span>{st.language === 'tr' ? 'Ölçek' : st.language === 'no' ? 'Skala' : 'Scale'}</span>
                    <Select
                      className={cardStyles.zoomSelect}
                      value={vp.zoom}
                      onChange={(e) => st.setZoom(vp.id, Number(e.target.value))}
                      title={t.zoomPresets}
                      aria-label={
                        st.language === 'tr'
                          ? 'Gösterim zoom’u (CSS ölçüsü değişmez)'
                          : st.language === 'no'
                          ? 'Visningszoom (CSS-størrelse uendret)'
                          : 'Display zoom (CSS size unchanged)'
                      }
                    >
                      {[...ZOOM_PRESETS, vp.zoom]
                        .filter((z, i, a) => a.indexOf(z) === i)
                        .sort((a, b) => a - b)
                        .map((z) => (
                          <option key={z} value={z} disabled={fitted && !ZOOM_PRESETS.includes(z)}>
                            {fitted && !ZOOM_PRESETS.includes(z) ? 'Fit ' : ''}
                            {Math.round(z * 100)}%
                          </option>
                        ))}
                    </Select>
                  </label>
                )}

                <Button
                  title={cardText.inspector}
                  onClick={() => {
                    st.openInspector?.(vp.id);
                    setMenuOpen(false);
                  }}
                >
                  <Icon name="sliders" size={13} /> {cardText.inspector}
                </Button>

                <Button
                  title={t.orientation}
                  aria-label={t.orientation}
                  onClick={() => st.toggleOrientation?.(vp.id)}
                >
                  <Icon name="orientation" size={13} /> {t.orientation}
                </Button>

                <Button
                  onClick={() => void sendAgentCmd([vp.id], 'reload')}
                  title={cardText.reload}
                >
                  <Icon name="refresh" size={13} /> {cardText.reload}
                </Button>

                <Button
                  className={s.iconBtn}
                  aria-label={vp.colorScheme === 'dark' ? t.colorSchemeDark : vp.colorScheme === 'light' ? t.colorSchemeLight : t.colorSchemeAuto}
                  title={vp.colorScheme === 'dark' ? t.colorSchemeDark : vp.colorScheme === 'light' ? t.colorSchemeLight : t.colorSchemeAuto}
                  onClick={() => {
                    const next = vp.colorScheme === 'dark' ? 'light' : vp.colorScheme === 'light' ? 'auto' : 'dark';
                    st.setColorScheme?.(vp.id, next);
                    iframeRef.current?.contentWindow?.postMessage({ type: 'vg/agent-do', cmd: 'setColorScheme', scheme: next }, '*');
                    sendAgentCmd([vp.id], 'setColorScheme', undefined, { scheme: next });
                  }}
                >
                  <Icon name={vp.colorScheme === 'dark' ? 'moon' : vp.colorScheme === 'light' ? 'sun' : 'halfMoon'} size={13} />{' '}
                  {vp.colorScheme === 'dark' ? t.colorSchemeDark : vp.colorScheme === 'light' ? t.colorSchemeLight : t.colorSchemeAuto}
                </Button>

                {(profile.id.includes('iphone-15') || profile.category === 'laptop') && (
                  <Select
                    className={cardStyles.finish}
                    value={vp.frameFinish || 'default'}
                    onChange={(e) => st.setFrameFinish?.(vp.id, e.target.value)}
                    title={t.finish}
                  >
                    {profile.id.includes('iphone-15') ? (
                      <>
                        <option value="natural">Titanium</option>
                        <option value="black">Black</option>
                        <option value="white">Silver</option>
                      </>
                    ) : (
                      <>
                        <option value="space-gray">Space Gray</option>
                        <option value="silver">Silver</option>
                        <option value="midnight">Midnight</option>
                      </>
                    )}
                  </Select>
                )}

                <Button
                  title={cardText.openBrowser}
                  onClick={() => {
                    openInBrowser();
                    setMenuOpen(false);
                  }}
                >
                  <Icon name="externalLink" size={13} /> {cardText.openBrowser}
                </Button>

                <Button
                  title={cardText.setPrimary}
                  onClick={() => {
                    st.setPrimaryViewport?.(vp.id);
                    setMenuOpen(false);
                  }}
                >
                  <Icon name="star" size={13} /> {cardText.setPrimary}
                </Button>

                <Button className={s.iconBtn} title={t.duplicate} onClick={() => st.duplicate?.(vp.id)}>
                  <Icon name="copy" size={13} /> {t.duplicate}
                </Button>

                <Button className={s.iconBtn} title={vp.minimized ? t.restore : t.minimize} onClick={() => st.toggleMinimized?.(vp.id)}>
                  <Icon name={vp.minimized ? 'square' : 'minus'} size={13} /> {vp.minimized ? t.restore : t.minimize}
                </Button>

                <Button className={s.iconBtn} title={t.hide} onClick={() => st.toggleHidden?.(vp.id)}>
                  <Icon name="eyeOff" size={13} /> {t.hide}
                </Button>

                <Button variant="danger" title={t.remove} onClick={() => st.removeViewport?.(vp.id)}>
                  <Icon name="close" size={13} /> {t.remove}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {vp.minimized ? (
          <div className={s.minimizedBody}>
            {profile.name} {t.minimized}
          </div>
        ) : (
          <div className={`${s.deviceFrameWrapper} ${!appearance.shadow ? cardStyles.noShadow : ''}`}>
            <DeviceFrame
              profile={profile}
              orientation={vp.orientation}
              zoom={effectiveScale}
              enabled={frameEnabled}
              finish={vp.frameFinish}
            >
              <div
                ref={contentRef}
                className={`${s.content} ${cardStyles.content} ${st.model.touchCursor && profile.touchSupport ? s.touchCursorArea : ''}`}
                onPointerMove={handlePointerMove}
                onPointerDown={() => setTouchPos((p) => ({ ...p, active: true }))}
                onPointerUp={() => setTouchPos((p) => ({ ...p, active: false }))}
                onPointerLeave={() => setTouchPos((p) => ({ ...p, visible: false, active: false }))}
              >
                <iframe
                  ref={iframeRef}
                  key={`${vp.id}:${vp.url}:${st.previewGeneration}:${attempt}:${previewReady}`}
                  className={`${s.iframe} ${cardStyles.preview}`}
                  tabIndex={-1}
                  name={`viewgrid:${vp.id}`}
                  src={previewReady ? vp.url || 'about:blank' : 'about:blank'}
                  title={`${profile.name} viewport`}
                  onLoad={onInjected}
                />
                {!previewReady && (
                  <div role={preview.error ? 'alert' : 'status'} className={cardStyles.loading}>
                    <p>{preview.error || cardText.preparing}</p>
                    {preview.error && <Button onClick={() => setAttempt((value) => value + 1)}>{cardText.retry}</Button>}
                  </div>
                )}
                {st.model.touchCursor && profile.touchSupport && touchPos.visible && (
                  <div className={`${s.touchDot} ${cardStyles.touch} ${touchPos.active ? s.touchDotActive : ''}`} />
                )}
              </div>
            </DeviceFrame>
          </div>
        )}
      </div>

      {/* Collapsible vertical action toolbar beside the device */}
      {!vp.minimized && (
        <div
          className={`${cardStyles.actionRail} ${railExpanded ? cardStyles.actionRailExpanded : ''} ${isCompactRail ? cardStyles.actionRailCompact : ''} ${railModeClass}`}
          data-action-rail=""
          data-rail-mode={appearance.toolbar}
          data-rail-expanded={railExpanded}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <Button
            iconOnly={!railExpanded}
            className={cardStyles.railBtn}
            onClick={() => setRailExpanded((v) => !v)}
            title={railExpanded ? cardText.collapseRail : cardText.expandRail}
            aria-label={railExpanded ? cardText.collapseRail : cardText.expandRail}
            tooltipPlacement="left"
          >
            <Icon name={railExpanded ? 'chevronLeft' : 'chevronRight'} size={13} />
            {railExpanded && <span>{profile.name}</span>}
          </Button>

          {railExpanded && (
            <>
              <div className={cardStyles.railMeta}>
                {logical.width}×{logical.height} · {Math.round(vp.zoom * 100)}%
              </div>
              <div className={cardStyles.railZoomRow}>
                <Button
                  iconOnly
                  className={cardStyles.railZoomBtn}
                  onClick={() => st.setZoom(vp.id, clampZoom(Math.round((vp.zoom - 0.1) * 100) / 100))}
                  title={cardText.zoomOut}
                  aria-label={cardText.zoomOut}
                >
                  <Icon name="minus" size={12} />
                </Button>
                <Button
                  className={cardStyles.railBtn}
                  onClick={() => st.setZoom(vp.id, 1)}
                  title={cardText.resetZoom}
                >
                  100%
                </Button>
                <Button
                  iconOnly
                  className={cardStyles.railZoomBtn}
                  onClick={() => st.setZoom(vp.id, clampZoom(Math.round((vp.zoom + 0.1) * 100) / 100))}
                  title={cardText.zoomIn}
                  aria-label={cardText.zoomIn}
                >
                  <Icon name="plus" size={12} />
                </Button>
              </div>
              <div className={cardStyles.railDivider} />
            </>
          )}

          <Button
            iconOnly={!railExpanded}
            className={cardStyles.railBtn}
            onClick={onShot}
            title={t.shotOne}
            aria-label={t.shotOne}
            tooltipPlacement="left"
          >
            <Icon name="camera" size={14} />
            {railExpanded && <span>{t.shotOne}</span>}
          </Button>

          {!isMiniRail && (
            <>
              <Button
                iconOnly={!railExpanded}
                className={cardStyles.railBtn}
                onClick={() => void sendAgentCmd([vp.id], 'reload')}
                title={cardText.reload}
                aria-label={cardText.reload}
                tooltipPlacement="left"
              >
                <Icon name="refresh" size={14} />
                {railExpanded && <span>{cardText.reload}</span>}
              </Button>

              <Button
                iconOnly={!railExpanded}
                className={cardStyles.railBtn}
                onClick={() => st.toggleOrientation?.(vp.id)}
                title={t.orientation}
                aria-label={t.orientation}
                tooltipPlacement="left"
              >
                <Icon name="orientation" size={14} />
                {railExpanded && <span>{t.orientation}</span>}
              </Button>

              <Button
                iconOnly={!railExpanded}
                className={`${cardStyles.railBtn} ${st.focusMode && st.focusedId === vp.id ? cardStyles.railBtnActive : ''}`}
                onClick={() => {
                  st.focus(vp.id);
                  st.toggleFocusMode?.();
                }}
                title={cardText.focus}
                aria-label={cardText.focus}
                tooltipPlacement="left"
              >
                <Icon name="focus" size={14} />
                {railExpanded && <span>{cardText.focus}</span>}
              </Button>

              <Button
                iconOnly={!railExpanded}
                className={cardStyles.railBtn}
                onClick={() => st.openInspector?.(vp.id)}
                title={cardText.inspector}
                aria-label={cardText.inspector}
                tooltipPlacement="left"
              >
                <Icon name="sliders" size={14} />
                {railExpanded && <span>{cardText.inspector}</span>}
              </Button>
            </>
          )}

          {railExpanded && (
            <>
              <div className={cardStyles.railDivider} />
              <Button
                className={cardStyles.railBtn}
                onClick={openInBrowser}
                title={cardText.openBrowser}
                aria-label={cardText.openBrowser}
              >
                <Icon name="externalLink" size={13} />
                <span>{cardText.openBrowser}</span>
              </Button>
              <Button
                className={cardStyles.railBtn}
                onClick={() => st.duplicate?.(vp.id)}
                title={t.duplicate}
                aria-label={t.duplicate}
              >
                <Icon name="copy" size={13} />
                <span>{t.duplicate}</span>
              </Button>
              <Button
                className={cardStyles.railBtn}
                onClick={() => st.setPrimaryViewport?.(vp.id)}
                title={cardText.setPrimary}
                aria-label={cardText.setPrimary}
              >
                <Icon name="star" size={13} />
                <span>{cardText.setPrimary}</span>
              </Button>
              <Button
                className={cardStyles.railBtn}
                onClick={() => st.toggleHidden?.(vp.id)}
                title={t.hide}
                aria-label={t.hide}
              >
                <Icon name="eyeOff" size={13} />
                <span>{t.hide}</span>
              </Button>
              <Button
                variant="danger"
                className={cardStyles.railBtn}
                onClick={() => st.removeViewport?.(vp.id)}
                title={t.remove}
                aria-label={t.remove}
              >
                <Icon name="close" size={13} />
                <span>{t.remove}</span>
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
