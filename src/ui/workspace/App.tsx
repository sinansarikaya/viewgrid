import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from '../common/Icon';
import { Tooltip } from '../common/Tooltip';
import s from './styles.module.css';
import { useStore } from './store';
import { DevicePicker } from './DevicePicker';
import { IssuesDrawer } from './IssuesDrawer';
import {
  captureFileName,
  downloadBlob,
  fullCaptureBlob,
  grantHostAccess,
  injectAgents,
  sendAgentCmd,
  workspaceHello,
  workspaceMessage,
} from './bridge';
import { startScan } from './scan';
import { groupIssues, primaryIssues } from '../../core/issues/report';
import { CaptureCancelledError, captureFramedViewport, captureViewport, isCapturing } from './capture';
import type { Translations } from './i18n';
import { getRecordingState, isRecording, startWorkspaceRecording, stopWorkspaceRecording, subscribeRecording } from './recording';
import { saveFullPageCapture } from './fullpage';
import { offerCapture } from './capture-actions';
import { CaptureActionBar } from './CaptureActionBar';
import { RecordingEditor } from './RecordingEditor';
import { LoopGuard } from '../../core/sync/protocol';
import { effectiveSize, canAutoAlignViewports } from '../../core/workspace/layout';
import {
  DEFAULT_CANVAS_VIEW,
  DEFAULT_GRID_CONFIGURATION,
  DEFAULT_INSPECTOR_VIEW,
  type AlignItemsMode,
  type JustifyContentMode,
} from '../../core/types';
import { clampCanvasZoom } from '../../core/workspace/stage';
import { getTranslation, type Language } from './i18n';
import { Toast } from './Toast';
import { SettingsModal } from './SettingsModal';
import { BenchmarkModal } from './BenchmarkModal';
import { CompareModal } from './CompareModal';
import { b } from '../../platform/browser';
import { safeHttpUrl } from '../../core/security/framing';
import { Button } from '../common/Button';
import { WorkspaceSidebar } from './WorkspaceSidebar';
import { WorkspaceActions } from './WorkspaceActions';
import { WorkspaceCanvas } from './WorkspaceCanvas';
import { InspectorPanel } from './InspectorPanel';
import { AnalysisPanel } from './AnalysisPanel';
import { AnimatedPresence } from '../common/AnimatedPresence';
import { sanitizeReportScreenshot, MAX_REPORT_SCREENSHOT_BYTES, type ReportScreenshot } from '../../core/reports/screenshots';
import { loadBuildFingerprint } from '../../lib/api/build-info';
import { BUILTIN_PRESETS } from '../../core/devices/builtin';
import { Select } from '../common/Select';
import { Slider } from '../common/Slider';
import { TextInput } from '../common/TextInput';

function matchesShortcut(e: KeyboardEvent, comboStr?: string): boolean {
  if (!comboStr) return false;
  const parts = comboStr.split('+').map((p) => p.trim().toLowerCase());
  const needsCtrl = parts.includes('ctrl');
  const needsAlt = parts.includes('alt');
  const needsShift = parts.includes('shift');
  const needsMeta = parts.includes('cmd') || parts.includes('command') || parts.includes('⌘');

  if (e.ctrlKey !== needsCtrl) return false;
  if (e.altKey !== needsAlt) return false;
  if (e.shiftKey !== needsShift) return false;
  if (e.metaKey !== needsMeta) return false;

  const mainKey = parts.find((p) => !['ctrl', 'alt', 'shift', 'cmd', 'command', '⌘'].includes(p));
  if (!mainKey) return false;
  return e.key.toLowerCase() === mainKey;
}

const QUICK_GRIDS: { label: string; columns: number; rows: number }[] = [
  { label: '2×2', columns: 2, rows: 2 },
  { label: '3×2', columns: 3, rows: 2 },
  { label: '4×2', columns: 4, rows: 2 },
  { label: '4×3', columns: 4, rows: 3 },
];


function captureErrorText(tr: Translations, e: unknown): string {
  return e instanceof CaptureCancelledError ? tr.captureCancelled : `${tr.screenshotFailed}: ${(e as Error).message}`;
}

export function App({ hub: _hub }: { hub: LoopGuard }) {
  const st = useStore();
  const t = getTranslation(st.language);
  const recordingState = useSyncExternalStore(subscribeRecording, getRecordingState);
  const recordingLabel = {
    en: { idle: 'Record video', starting: 'Preparing recording… Cancel', recording: 'Stop recording', stopping: 'Finishing recording…' },
    tr: { idle: 'Video kaydı', starting: 'Kayıt hazırlanıyor… İptal et', recording: 'Kaydı durdur', stopping: 'Kayıt tamamlanıyor…' },
    no: { idle: 'Videoopptak', starting: 'Forbereder opptak… Avbryt', recording: 'Stopp opptak', stopping: 'Fullfører opptak…' },
  }[st.language][recordingState];
  const captureMenuRef = useRef<HTMLDetailsElement>(null);
  // the capture menu is a <details>: close it after a choice, on Escape and on an outside click
  useEffect(() => {
    const close = (e: Event) => {
      const menu = captureMenuRef.current;
      if (!menu?.open) return;
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e.type === 'pointerdown' && e.target instanceof Node && menu.contains(e.target)) return;
      const hadFocus = menu.contains(document.activeElement);
      menu.open = false;
      if (e instanceof KeyboardEvent && hadFocus) menu.querySelector('summary')?.focus();
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    // clicks inside a preview iframe never reach this document; the window loses focus instead
    window.addEventListener('blur', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); window.removeEventListener('blur', close); };
  }, []);

  const canvasRef = useRef<HTMLElement>(null);
  const contentRefs = useRef(new Map<string, HTMLElement>());
  const [menuOpen, setMenuOpen] = useState(false);
  const [presetsMenuOpen, setPresetsMenuOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [panMode, setPanMode] = useState(false);
  const [fitRequest, setFitRequest] = useState(0);
  const [analysisSection, setAnalysisSection] = useState<'performance' | 'seo' | 'reports' | 'geo' | null>(null);
  const version = b.runtime.getManifest().version || 'unknown';
  const [build, setBuild] = useState('');

  const canvasState = st.model.canvas ?? DEFAULT_CANVAS_VIEW;
  const gridConfig = st.model.grid ?? DEFAULT_GRID_CONFIGURATION;
  const inspectorState = st.model.inspector ?? DEFAULT_INSPECTOR_VIEW;

  const requestFit = useCallback(() => {
    useStore.getState().setCanvasState({ autoFit: true });
    setFitRequest((n) => n + 1);
  }, []);

  React.useLayoutEffect(() => {
    if (!st.starterFitPending) return;
    setFitRequest((n) => n + 1);
    useStore.setState({ starterFitPending: false });
  }, [st.starterFitPending]);

  useEffect(() => {
    let mounted = true;
    void loadBuildFingerprint().then((fingerprint) => {
      if (mounted && fingerprint) setBuild(fingerprint);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const registerContent = useCallback((id: string, el: HTMLElement | null) => {
    if (el) contentRefs.current.set(id, el);
    else contentRefs.current.delete(id);
  }, []);

  const doScan = useCallback(() => {
    const state = useStore.getState();
    if (state.drawerOpen) state.setDrawerOpen(false);
    else if (state.scannedAt || state.scanning) state.setDrawerOpen(true);
    else void startScan();
  }, []);

  const captureReportViewport = useCallback(async (): Promise<ReportScreenshot> => {
    const state = useStore.getState();
    const visible = state.visibleViewports().filter((viewport) => !viewport.minimized);
    const viewport = visible.find((viewport) => viewport.id === state.focusedId) ?? visible[0];
    const content = viewport && contentRefs.current.get(viewport.id);
    if (!viewport || !content || isCapturing()) throw new Error('REPORT_SCREENSHOT_UNAVAILABLE');
    const device = state.profileOf(viewport);
    const size = effectiveSize(device, viewport.orientation);
    const configuredUrl = viewport.url || state.model.url;
    const blob = await captureViewport(content);
    if (blob.size > MAX_REPORT_SCREENSHOT_BYTES) throw new Error('REPORT_SCREENSHOT_TOO_LARGE');
    const pngDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('REPORT_SCREENSHOT_ENCODING_FAILED'));
      reader.onerror = () => reject(new Error('REPORT_SCREENSHOT_ENCODING_FAILED'));
      reader.readAsDataURL(blob);
    });
    return sanitizeReportScreenshot({
      viewportName: device.name,
      previewUrl: configuredUrl,
      cssWidth: size.width,
      cssHeight: size.height,
      capturedAt: new Date().toISOString(),
      pngDataUrl,
    });
  }, []);

  const shotOne = useCallback(async (viewportId: string) => {
    const state = useStore.getState();
    const tr = getTranslation(state.language);
    const v = state.model.viewports.find((vp) => vp.id === viewportId);
    const el = contentRefs.current.get(viewportId);
    if (!v || !el || isCapturing()) return;
    try {
      const blob = await captureViewport(el);
      const p = state.profileOf(v);
      const { width, height } = effectiveSize(p, v.orientation);
      offerCapture(blob, captureFileName({ device: p.name, w: width, h: height, ext: 'png' }));
      state.showToast(tr.screenshotSaved);
    } catch (e) {
      state.showToast(captureErrorText(tr, e));
    }
  }, []);

  const shotFramed = useCallback(async () => {
    const state = useStore.getState();
    const tr = getTranslation(state.language);
    const visible = state.visibleViewports().filter((vp) => !vp.minimized);
    const v = visible.find((vp) => vp.id === state.focusedId) ?? visible[0];
    const el = v ? contentRefs.current.get(v.id) : undefined;
    if (!v || !el || isCapturing()) {
      if (!v) state.showToast(tr.selectDeviceFirst);
      return;
    }
    try {
      const p = state.profileOf(v);
      const blob = await captureFramedViewport(el, p, v.orientation, v.frameFinish);
      const { width, height } = effectiveSize(p, v.orientation);
      offerCapture(blob, captureFileName({ device: `${p.name}-framed`, w: width, h: height, ext: 'png' }));
      state.showToast(tr.framedScreenshotSaved);
    } catch (e) {
      state.showToast(captureErrorText(tr, e));
    }
  }, []);

  const shotAll = useCallback(async () => {
    if (isCapturing()) return;
    const state = useStore.getState();
    const tr = getTranslation(state.language);
    let completed = 0;
    try {
      for (const v of state.visibleViewports().filter((vp) => !vp.minimized)) {
        const el = contentRefs.current.get(v.id);
        if (!el) continue;
        const blob = await captureViewport(el);
        const p = state.profileOf(v);
        const { width, height } = effectiveSize(p, v.orientation);
        downloadBlob(blob, captureFileName({ device: p.name, w: width, h: height, ext: 'png', index: completed }));
        completed++;
      }
      state.showToast(`${completed} ${tr.allScreenshotsSaved}`);
    } catch (e) {
      state.showToast(`${captureErrorText(tr, e)} (${completed} ${tr.allScreenshotsSaved})`);
    }
  }, []);

  const shotWorkspace = useCallback(async () => {
    const sState = useStore.getState();
    const tr = getTranslation(sState.language);
    try {
      const blob = await fullCaptureBlob('png');
      offerCapture(blob, captureFileName({ device: 'workspace', w: window.innerWidth, h: window.innerHeight, ext: 'png' }));
      sState.showToast(tr.workspaceScreenshotSaved);
    } catch (e) {
      sState.showToast(captureErrorText(tr, e));
    }
  }, []);

  const toggleRecording = useCallback(async () => {
    const sState = useStore.getState();
    if (isRecording()) {
      stopWorkspaceRecording();
      return;
    }
    const message = await startWorkspaceRecording(sState.model.name || 'workspace', sState.language);
    if (message) sState.showToast(message);
  }, []);

  const shotFullPage = useCallback(async () => {
    const sState = useStore.getState();
    const visible = sState.visibleViewports().filter((v) => !v.minimized);
    const viewport = visible.find((v) => v.id === sState.focusedId) ?? visible[0];
    const frame = viewport && contentRefs.current.get(viewport.id)?.querySelector('iframe');
    if (!viewport || !frame) {
      sState.showToast(getTranslation(sState.language).selectDeviceFirst);
      return;
    }
    try {
      const { width, height } = await saveFullPageCapture(frame, sState.profileOf(viewport).name);
      sState.showToast(
        sState.language === 'tr'
          ? `Tam sayfa kaydedildi (${width}×${height})`
          : sState.language === 'no'
          ? `Hel side lagret (${width}×${height})`
          : `Full page saved (${width}×${height})`,
      );
    } catch (e) {
      sState.showToast(captureErrorText(getTranslation(sState.language), e));
    }
  }, []);

  const handleHardReload = useCallback(async () => {
    await useStore.getState().persist();
    await workspaceMessage({ type: 'vg/hard-reload' });
  }, []);

  const handleScrollToTopAll = useCallback(() => {
    requestFit();
    sendAgentCmd('all', 'scrollToTop');
  }, [requestFit]);

  useEffect(() => {
    void workspaceHello();
  }, [st.model.url]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isCapturing()) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const sState = useStore.getState();
      if (document.querySelector('[role="dialog"]') || sState.settingsOpen || sState.compareOpen || sState.pickerOpen || sState.benchmarkOpen) return;

      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      if (mod && key === 'z' && !e.shiftKey) {
        e.preventDefault();
        sState.undo();
        return;
      }
      if ((mod && key === 'z' && e.shiftKey) || (mod && key === 'y')) {
        e.preventDefault();
        sState.redo();
        return;
      }
      if (mod && (key === '=' || key === '+')) {
        e.preventDefault();
        const z = (sState.model.canvas ?? DEFAULT_CANVAS_VIEW).zoom;
        sState.setCanvasZoom(clampCanvasZoom(Math.round((z + 0.1) * 100) / 100));
        return;
      }
      if (mod && key === '-') {
        e.preventDefault();
        const z = (sState.model.canvas ?? DEFAULT_CANVAS_VIEW).zoom;
        sState.setCanvasZoom(clampCanvasZoom(Math.round((z - 0.1) * 100) / 100));
        return;
      }
      if (mod && key === '0') {
        e.preventDefault();
        sState.setCanvasState({ zoom: 1, pan: { x: 24, y: 24 }, autoFit: false });
        return;
      }

      if (e.key === 'Escape') {
        sState.setPickerOpen(false);
        sState.setDrawerOpen(false);
        sState.setCompareOpen(false);
        sState.setSettingsOpen(false);
        setMenuOpen(false);
        setPresetsMenuOpen(false);
        return;
      }

      const sc = sState.shortcuts;

      if (matchesShortcut(e, sc.compare || 'Shift+D') || key === 'd') {
        e.preventDefault();
        sState.setCompareOpen(!sState.compareOpen);
      } else if (key === '?' || (e.shiftKey && key === '/')) {
        e.preventDefault();
        sState.showToast('Shortcuts: [A] Add • [D] Compare • [S] Sync • [G] Layout • [F] Focus • [O] Rotate • [C] Capture • [Ctrl+Z] Undo • [1-9] Select');
      } else if (matchesShortcut(e, sc.addDevice || 'a')) {
        e.preventDefault();
        sState.setPickerOpen(true);
      } else if (matchesShortcut(e, sc.shotFocused || 'c')) {
        e.preventDefault();
        const targetId = sState.focusedId || sState.visibleViewports().find((vp) => !vp.minimized)?.id;
        if (targetId) void shotOne(targetId);
      } else if (matchesShortcut(e, sc.shotAll || 'Shift+C')) {
        e.preventDefault();
        void shotAll();
      } else if (matchesShortcut(e, sc.reloadAll || 'Shift+R')) {
        e.preventDefault();
        sendAgentCmd('all', 'reload');
      } else if (matchesShortcut(e, sc.hardReload || 'Shift+B')) {
        e.preventDefault();
        void handleHardReload();
      } else if (matchesShortcut(e, sc.focusMode || 'f')) {
        e.preventDefault();
        sState.toggleFocusMode();
      } else if (matchesShortcut(e, sc.toggleFrames || 'Shift+F')) {
        e.preventDefault();
        sState.toggleFrames();
      } else if (key === 's') {
        e.preventDefault();
        sState.setAllSync(!sState.model.sync.scroll);
      } else if (key === 'g') {
        e.preventDefault();
        sState.setLayout(sState.model.layout === 'grid' ? 'row' : sState.model.layout === 'row' ? 'col' : 'grid');
      } else if (key === 'o' && sState.focusedId) {
        e.preventDefault();
        sState.toggleOrientation(sState.focusedId);
      } else if (key === 'i') {
        e.preventDefault();
        doScan();
      } else if (/^[1-9]$/.test(key)) {
        const v = sState.visibleViewports()[Number(key) - 1];
        if (v) sState.focus(v.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shotOne, shotAll, doScan, handleHardReload]);

  const visible = st.visibleViewports();
  const uiText = {
    tr: {
      rulers: 'Cetvel',
      undo: 'Geri al',
      redo: 'Yinele',
      saveLayout: 'Düzeni Kaydet',
      presets: 'Hazır Düzenler',
      inspector: 'Denetleyici',
      panMode: 'Tuval kaydırma modu',
      zoomOut: 'Tuvali uzaklaştır',
      zoomIn: 'Tuvali yakınlaştır',
      resetZoom: '100% sıfırla',
      fit: 'Sığdır',
      focus: 'Odak',
    },
    en: {
      rulers: 'Rulers',
      undo: 'Undo',
      redo: 'Redo',
      saveLayout: 'Save Layout',
      presets: 'Presets',
      inspector: 'Inspector',
      panMode: 'Pan canvas mode',
      zoomOut: 'Zoom canvas out',
      zoomIn: 'Zoom canvas in',
      resetZoom: 'Reset to 100%',
      fit: 'Fit',
      focus: 'Focus',
    },
    no: {
      rulers: 'Linjaler',
      undo: 'Angre',
      redo: 'Gjør om',
      saveLayout: 'Lagre oppsett',
      presets: 'Maler',
      inspector: 'Inspektør',
      panMode: 'Panoreringsmodus',
      zoomOut: 'Zoom lerret ut',
      zoomIn: 'Zoom lerret inn',
      resetZoom: 'Tilbakestill til 100%',
      fit: 'Tilpass',
      focus: 'Fokus',
    },
  }[st.language];

  return (
    <div className={s.app}>
      {/* —— Global Toolbar —— */}
      <header className={s.toolbar}>
        <span className={s.brand}>
          <span className={s.brandMark} aria-hidden="true">
            <Icon name="brandHex" size={18} />
          </span>
          <span className={s.brandName}>ViewGrid</span>
          <small data-testid="extension-version" className={s.versionTag}>v{version}</small>
        </span>

        {/* URL Bar — Keep as the very first input on the page for E2E selector compliance */}
        <div className={s.url}>
          <div className={s.urlInputWrap}>
            <span className={s.urlPrefixIcon} aria-hidden="true">
              <Icon name="link" size={14} />
            </span>
            <TextInput
              placeholder={t.urlPlaceholder}
              aria-label={t.urlPlaceholder}
              value={st.urlDraft}
              onChange={(e) => st.setUrlDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  st.applyUrl(st.urlDraft);
                  void injectAgents();
                }
              }}
            />
            {st.urlDraft.trim().length > 0 && (
              <span className={s.urlStatusIcon} aria-hidden="true">
                <Icon name="checkCircle" size={15} />
              </span>
            )}
          </div>
          <Button
            variant="primary"
            className={s.goBtn}
            onClick={() => {
              st.applyUrl(st.urlDraft);
              void injectAgents();
            }}
          >
            <Icon name="play" size={11} /> {t.go}
          </Button>
        </div>

        <Button variant="default" className={s.iconBtn} title={t.back} aria-label={t.back} onClick={() => sendAgentCmd('all', 'back')}>
          <Icon name="arrowLeft" />
        </Button>
        <Button variant="default" className={s.iconBtn} title={t.forward} aria-label={t.forward} onClick={() => sendAgentCmd('all', 'forward')}>
          <Icon name="arrowRight" />
        </Button>
        <Button variant="default" className={s.iconBtn} title={t.reloadAll} aria-label={t.reloadAll} onClick={() => sendAgentCmd('all', 'reload')}>
          <Icon name="refresh" />
        </Button>
        <Button variant="default" className={s.iconBtn} title={t.hardReloadAll} aria-label={t.hardReloadAll} onClick={() => void handleHardReload()}>
          <Icon name="trash" />
        </Button>

        <div className={s.sep} />

        <Button
          variant="primary"
          disabled={!safeHttpUrl(st.model.url)}
          title={st.language === 'tr' ? 'Siteyi normal sekmede, cihaz sayfanın üstünde olacak şekilde aç' : st.language === 'no' ? 'Åpne nettstedet i en vanlig fane med enheten over siden' : 'Open the site in a normal tab with the device on top of the page'}
          onClick={() => void b.runtime.sendMessage({ type: 'vg/open-overlay-tab', url: st.model.url }).catch(() => st.showToast(st.language === 'tr' ? 'Sekme açılamadı' : st.language === 'no' ? 'Kunne ikke åpne fanen' : 'Could not open the tab'))}
        >
          <Icon name="deviceMobile" /> {st.language === 'tr' ? 'Sayfa üstünde göster' : st.language === 'no' ? 'Vis over siden' : 'Show on page'}
        </Button>

        <Button
          variant="default"
          className={s.localBenchmarkBtn}
          onClick={() => st.setBenchmarkOpen(true)}
          title={st.language === 'tr' ? 'Çalışma biçimi ve sınırlar' : st.language === 'no' ? 'Kjøremåte og begrensninger' : 'Runtime and limitations'}
        >
          <Icon name="deviceDesktop" /> Local
        </Button>

        <details ref={captureMenuRef} className={s.captureMenu}>
          <Tooltip content={st.language === 'tr' ? 'Yakalama seçenekleri' : st.language === 'no' ? 'Skjermbildevalg' : 'Capture options'} placement="bottom">
            <summary>
              <Icon name="camera" />
              {st.language === 'tr' ? 'Yakalama' : st.language === 'no' ? 'Skjermbilde' : 'Capture'}
            </summary>
          </Tooltip>
          <div className={s.menu} onClick={(e) => { const menu = captureMenuRef.current; if (e.target instanceof Element && e.target.closest('button') && menu) { menu.open = false; menu.querySelector('summary')?.focus(); } }}>
            <Button
              onClick={() => {
                // same target as the C shortcut: the selected device, else the first visible one
                const targetId = st.focusedId || st.visibleViewports().find((vp) => !vp.minimized)?.id;
                if (targetId) void shotOne(targetId);
                else st.showToast(t.selectDeviceFirst);
              }}
            >
              {t.shotOne}
            </Button>
            <Button onClick={() => void shotFramed()}>{t.shotFramed}</Button>
            <Button onClick={() => void shotAll()}>{t.shotAll}</Button>
            <Button onClick={() => void shotWorkspace()}>{t.shotWorkspace}</Button>
            <Button onClick={() => void shotFullPage()}>
              {st.language === 'tr' ? 'Tam sayfa (seçili cihaz)' : st.language === 'no' ? 'Hel side (valgt enhet)' : 'Full page (selected device)'}
            </Button>
            <Button onClick={() => void toggleRecording()} disabled={recordingState === 'stopping'}>
              {recordingLabel}
            </Button>
          </div>
        </details>

        <div className={s.secondaryControls}>
          <Button variant="default" onClick={st.toggleTheme} title={t.theme} aria-label={t.theme}>
            <Icon name={st.model.theme === 'dark' ? 'sun' : 'moon'} />
          </Button>

          <Icon name="globe" />
          <Select
            value={st.language}
            onChange={(e) => st.setLanguage(e.target.value as Language)}
            title={t.language}
            aria-label={t.language}
            className={s.langSelect}
          >
            <option value="tr">TR</option>
            <option value="en">EN</option>
            <option value="no">NO</option>
          </Select>

          <Button
            variant="default"
            onClick={() => st.setSettingsOpen(true)}
            title="Ayarlar (Settings)"
            aria-label={st.language === 'tr' ? 'Ayarlar' : st.language === 'no' ? 'Innstillinger' : 'Settings'}
          >
            <Icon name="settings" />
          </Button>
          <Button variant="default" onClick={() => setMenuOpen(!menuOpen)} title={t.menu} aria-label={t.menu} aria-expanded={menuOpen}>
            <Icon name="menu" />
          </Button>
        </div>

        <AnimatedPresence open={menuOpen} kind="menu">
          <div className={s.menu}>
            <div className={s.menuRow}>
              <TextInput
                className={s.url}
                placeholder={t.workspaceName}
                value={saveName || st.model.name}
                onChange={(e) => setSaveName(e.target.value)}
              />
              <Button
                variant="primary"
                onClick={() => {
                  st.saveAs(saveName || st.model.name);
                  setSaveName('');
                  setMenuOpen(false);
                }}
              >
                {t.save}
              </Button>
            </div>
            {Object.keys(st.savedWorkspaces).map((n) => (
              <div key={n} className={s.menuRow}>
                <span>{n}</span>
                <span>
                  <Button
                    variant="default"
                    className={s.iconBtn}
                    onClick={() => {
                      st.loadSaved(n);
                      setMenuOpen(false);
                    }}
                  >
                    {t.load}
                  </Button>
                  <Button
                    variant="danger"
                    className={s.iconBtn}
                    aria-label={`${st.language === 'tr' ? 'Çalışma alanını sil' : st.language === 'no' ? 'Slett arbeidsområde' : 'Delete workspace'}: ${n}`}
                    onClick={() => st.deleteSaved(n)}
                  >
                    <Icon name="close" />
                  </Button>
                </span>
              </div>
            ))}
            {!st.granted && (
              <Button
                variant="primary"
                onClick={async () => {
                  const ok = await grantHostAccess();
                  st.setGranted(ok);
                  if (ok) {
                    st.showToast(t.accessGrantedMsg);
                    void injectAgents();
                    st.reloadAllFrames();
                  } else st.showToast(t.accessDeniedMsg);
                }}
              >
                {t.enableSiteAccess}
              </Button>
            )}
          </div>
        </AnimatedPresence>
      </header>

      {/* Host Permission Banner */}
      {!st.granted && (
        <div className={s.permissionBanner}>
          <div className={s.permissionBannerContent}>
            <span className={s.permissionBannerIcon}>
              <Icon name="shield" />
            </span>
            <div>
              <div className={s.permissionBannerTitle}>{t.siteAccessRequiredTitle}</div>
              <div className={s.permissionBannerDesc}>{t.siteAccessRequiredDesc}</div>
            </div>
          </div>
          <Button
            variant="primary"
            className={s.permissionBannerBtn}
            onClick={async () => {
              const ok = await grantHostAccess();
              st.setGranted(ok);
              if (ok) {
                st.showToast(t.accessGrantedMsg);
                void injectAgents();
                st.reloadAllFrames();
              } else {
                st.showToast(t.accessDeniedMsg);
              }
            }}
          >
            {t.enableSiteAccessBtn}
          </Button>
        </div>
      )}

      {/* —— Main Layout: Left Sidebar + Workspace Canvas + Right Inspector —— */}
      <div className={s.mainLayout}>
        <WorkspaceSidebar onScan={doScan} onScrollToTop={handleScrollToTopAll} onFitRequest={requestFit}>
          <WorkspaceActions
            onScan={doScan}
            onAnalysis={(section) => setAnalysisSection((current) => (current === section ? null : section))}
          />
        </WorkspaceSidebar>

        <div className={s.canvasContainer}>
          {/* Secondary Workspace Toolbar */}
          <div className={s.canvasHeader}>
            <div className={s.canvasHeaderLeft}>
              <div className={s.modeGroup} role="group" aria-label="Layout modes">
                <Button
                  variant="default"
                  className={[s.modeBtn, st.model.layout === 'grid' ? s.modeBtnActive : ''].join(' ')}
                  onClick={() => st.setLayout('grid')}
                  title={t.layoutGrid}
                >
                  <Icon name="layoutGrid" /> {t.layoutGrid}
                </Button>
                <Button
                  variant="default"
                  className={[s.modeBtn, st.model.layout === 'row' ? s.modeBtnActive : ''].join(' ')}
                  onClick={() => st.setLayout('row')}
                  title={t.layoutRow}
                >
                  <Icon name="layoutRow" /> {t.layoutRow}
                </Button>
                <Button
                  variant="default"
                  className={[s.modeBtn, st.model.layout === 'col' ? s.modeBtnActive : ''].join(' ')}
                  onClick={() => st.setLayout('col')}
                  title={t.layoutCol}
                >
                  <Icon name="layoutCol" /> {t.layoutCol}
                </Button>
                <Button
                  variant="default"
                  className={[s.modeBtn, st.model.layout === 'free' ? s.modeBtnActive : ''].join(' ')}
                  onClick={() => {
                    st.setLayout('free');
                    const hasPos = st.model.viewports.some((v) => !!v.position);
                    if (!hasPos) st.autoAlignAll();
                  }}
                  title={t.layoutFree}
                >
                  <Icon name="layoutFree" /> {t.layoutFree}
                </Button>
              </div>

              <div className={s.toolbarDivider} aria-hidden="true" />

              <Button
                variant="default"
                className={s.autoAlignBtn}
                onClick={() => st.autoAlignAll()}
                disabled={!canAutoAlignViewports(st.model.layout, visible, st.profileOf)}
                title={t.autoAlignGrid}
              >
                <span>{t.autoAlignGrid}</span>
                <span
                  className={`${s.miniToggle} ${canAutoAlignViewports(st.model.layout, visible, st.profileOf) ? s.miniToggleOn : ''}`}
                  aria-hidden="true"
                />
              </Button>

              <Button variant="default" onClick={requestFit} title={t.fitToScreen}>
                <Icon name="cornerExpand" /> {t.fitToScreen}
              </Button>

              <Button
                variant="default"
                className={canvasState.rulers ? s.toolbarBtnActive : ''}
                onClick={() => st.setCanvasState({ rulers: !canvasState.rulers })}
                title={uiText.rulers}
                aria-pressed={canvasState.rulers}
              >
                <Icon name="ruler" /> {uiText.rulers}
              </Button>

              <div className={s.sep} />

              <Button
                variant="default"
                iconOnly
                disabled={st.historyPast.length === 0}
                onClick={() => st.undo()}
                title={`${uiText.undo} (Ctrl+Z)`}
                aria-label={uiText.undo}
              >
                <Icon name="undo" />
              </Button>
              <Button
                variant="default"
                iconOnly
                disabled={st.historyFuture.length === 0}
                onClick={() => st.redo()}
                title={`${uiText.redo} (Ctrl+Shift+Z)`}
                aria-label={uiText.redo}
              >
                <Icon name="redo" />
              </Button>
            </div>

            <div className={s.canvasHeaderRight}>
              {st.model.layout !== 'free' && (
                <>
                  <Select
                    value={st.model.alignItems || 'flex-start'}
                    onChange={(e) => st.setAlignItems(e.target.value as AlignItemsMode)}
                    title={t.alignItemsTitle}
                  >
                    <option value="flex-start">{t.alignTop}</option>
                    <option value="center">{t.alignCenterV}</option>
                    <option value="flex-end">{t.alignBottom}</option>
                  </Select>
                  <Select
                    value={st.model.justifyContent || 'flex-start'}
                    onChange={(e) => st.setJustifyContent(e.target.value as JustifyContentMode)}
                    title={t.justifyContentTitle}
                  >
                    <option value="flex-start">{t.alignLeft}</option>
                    <option value="center">{t.alignCenterH}</option>
                    <option value="flex-end">{t.alignRight}</option>
                    <option value="space-between">{t.alignSpaceBetween}</option>
                  </Select>
                </>
              )}

              <Button
                variant="default"
                onClick={() => st.setInspectorState({ open: true, tab: 'layout', sections: { ...inspectorState.sections, presets: true } })}
                title={uiText.saveLayout}
              >
                <Icon name="save" /> {uiText.saveLayout}
              </Button>

              <div className={s.presetsDropdownWrap}>
                <Button
                  variant="default"
                  onClick={() => setPresetsMenuOpen((v) => !v)}
                  aria-expanded={presetsMenuOpen}
                  title={uiText.presets}
                >
                  <Icon name="layers" /> {uiText.presets}
                </Button>
                {presetsMenuOpen && (
                  <div className={s.presetsPopover}>
                    {Object.keys(st.savedWorkspaces).map((name) => (
                      <Button
                        key={name}
                        onClick={() => {
                          st.loadSaved(name);
                          setPresetsMenuOpen(false);
                        }}
                      >
                        {name}
                      </Button>
                    ))}
                    {BUILTIN_PRESETS.map((p) => (
                      <Button
                        key={p.name}
                        onClick={() => {
                          st.addPreset(p.name);
                          setPresetsMenuOpen(false);
                        }}
                      >
                        {p.name}
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              <Button
                variant="default"
                className={inspectorState.open ? s.toolbarBtnActive : ''}
                onClick={() => st.setInspectorState({ open: !inspectorState.open })}
                title={uiText.inspector}
                aria-pressed={inspectorState.open}
              >
                <Icon name="sliders" /> {uiText.inspector}
              </Button>
            </div>
          </div>

          <WorkspaceCanvas
            canvasRef={canvasRef}
            visible={visible}
            panMode={panMode}
            fitRequest={fitRequest}
            onRegisterContent={registerContent}
            onShot={(id) => void shotOne(id)}
            onInjected={() => void injectAgents()}
          />
        </div>

        <InspectorPanel onFitRequest={requestFit} />
      </div>

      {/* —— Bottom Status Bar —— */}
      <footer className={s.statusBar}>
        <div className={s.statusGroup}>
          <span data-testid="extension-build">
            ViewGrid v{version}
            {build && ` · ${build}`}
          </span>
          <span>
            {visible.length} {t.viewports}
          </span>
          <span>
            {t.layout}: {st.model.layout === 'grid' ? t.layoutGrid : st.model.layout === 'row' ? t.layoutRow : st.model.layout === 'col' ? t.layoutCol : t.layoutFree}
          </span>
        </div>

        <div className={s.statusZoomGroup}>
          <Button
            iconOnly
            className={s.statusBtn}
            onClick={() => st.setCanvasZoom(clampCanvasZoom(Math.round((canvasState.zoom - 0.1) * 100) / 100))}
            title={uiText.zoomOut}
            aria-label={uiText.zoomOut}
          >
            <Icon name="minus" size={12} />
          </Button>
          <Slider
            className={s.statusZoomSlider}
            min={10}
            max={200}
            step={5}
            aria-label="Global canvas zoom"
            value={Math.round(canvasState.zoom * 100)}
            onChange={(e) => st.setCanvasZoom(Number(e.target.value) / 100)}
          />
          <Button
            className={s.statusBtn}
            onClick={() => st.setCanvasState({ zoom: 1, pan: { x: 24, y: 24 }, autoFit: false })}
            title={uiText.resetZoom}
          >
            {Math.round(canvasState.zoom * 100)}%
          </Button>
          <Button
            iconOnly
            className={s.statusBtn}
            onClick={() => st.setCanvasZoom(clampCanvasZoom(Math.round((canvasState.zoom + 0.1) * 100) / 100))}
            title={uiText.zoomIn}
            aria-label={uiText.zoomIn}
          >
            <Icon name="plus" size={12} />
          </Button>
          <Button className={s.statusBtn} onClick={requestFit} title={t.fitToScreen}>
            <Icon name="cornerExpand" size={12} /> {uiText.fit}
          </Button>
        </div>

        <div className={s.statusGridGroup}>
          {QUICK_GRIDS.map((preset) => {
            const active =
              st.model.layout === 'grid' &&
              ((gridConfig.columns === preset.columns && gridConfig.rows === preset.rows) ||
                (gridConfig.columns === null && gridConfig.rows === null && preset.columns === 2 && preset.rows === 2 && visible.length === 4));
            return (
              <Button
                key={preset.label}
                className={`${s.statusBtn} ${active ? s.statusBtnActive : ''}`}
                onClick={() => {
                  st.setLayout('grid');
                  st.setGridConfiguration({ columns: preset.columns, rows: preset.rows });
                }}
              >
                {preset.label}
              </Button>
            );
          })}
          <Button
            className={`${s.statusBtn} ${st.focusMode ? s.statusBtnActive : ''}`}
            onClick={() => st.toggleFocusMode()}
            title={uiText.focus}
          >
            <Icon name="focus" size={12} /> {uiText.focus}
          </Button>
          <Button
            iconOnly
            className={`${s.statusBtn} ${panMode ? s.statusBtnActive : ''}`}
            onClick={() => setPanMode((v) => !v)}
            title={uiText.panMode}
            aria-label={uiText.panMode}
            aria-pressed={panMode}
          >
            <Icon name="hand" size={12} />
          </Button>
        </div>

        <div className={s.statusGroup}>
          <span>
            {t.issues}: {groupIssues(primaryIssues(st.issues)).length}
          </span>
          <span className={s.statusReady}>
            <Icon name="checkCircle" size={13} /> {st.granted ? t.siteAccessGranted : t.siteAccessLimited}
          </span>
        </div>
      </footer>

      <AnimatedPresence open={st.pickerOpen}>
        <DevicePicker />
      </AnimatedPresence>
      <AnimatedPresence open={st.drawerOpen} kind="drawer">
        <IssuesDrawer />
      </AnimatedPresence>
      <AnimatedPresence open={st.compareOpen}>
        <CompareModal />
      </AnimatedPresence>
      <AnalysisPanel
        section={analysisSection ?? 'performance'}
        isOpen={analysisSection !== null}
        onClose={() => setAnalysisSection(null)}
        onCaptureViewport={captureReportViewport}
      />
      <AnimatedPresence open={st.settingsOpen}>
        <SettingsModal />
      </AnimatedPresence>
      <AnimatedPresence open={st.benchmarkOpen}>
        <BenchmarkModal />
      </AnimatedPresence>
      <Toast message={st.toast} onClose={() => st.showToast('')} />
      <CaptureActionBar />
      <RecordingEditor />
    </div>
  );
}
