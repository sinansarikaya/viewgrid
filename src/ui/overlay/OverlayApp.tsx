import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { b } from '../../platform/browser';
import { Button } from '../common/Button';
import { Checkbox } from '../common/Checkbox';
import { Icon } from '../common/Icon';
import { AnimatedPresence } from '../common/AnimatedPresence';
import { useGeometryClass } from '../common/useGeometryClass';
import { DeviceFrame } from '../workspace/DeviceFrame';
import { composeFramedMockup } from '../workspace/capture';
import { captureFileName } from '../../core/capture/crop';
import { effectiveSize } from '../../core/workspace/layout';
import { buildMobileEmulationConfig } from '../../core/emulation/mobile';
import { LoopGuard } from '../../core/sync/protocol';
import {
  OVERLAY_DEVICE_VIEWPORT,
  OVERLAY_PAGE_VIEWPORT,
  OVERLAY_SCALE_MAX,
  OVERLAY_SCALE_MIN,
  clampOverlayScale,
  type OverlayPatch,
  type OverlayState,
} from '../../core/overlay/state';
import type { DeviceProfile, SyncEnvelope } from '../../core/types';
import type { OverlayCopy } from './copy';
import { findDevice, overlayDeviceGroups } from './devices';
import { captureDeviceScreen, captureWholeView, saveBlob } from './capture';
import s from './Overlay.module.css';
import { Select } from '../common/Select';

interface Geometry { x: number; y: number; viewportWidth: number; viewportHeight: number }
type Menu = 'shot' | 'more' | null;
export type OverlayCommand = 'shot-device' | 'shot-framed' | 'shot-full' | 'reload';

const SCALE_STEP = 0.1;
const PAGE_MARGIN = 16;
const SHELL_PADDING = 8;

export function OverlayApp({ tabId, initial, copy, customDevices }: { tabId: number; initial: OverlayState; copy: OverlayCopy; customDevices: DeviceProfile[] }) {
  const [state, setState] = useState(initial);
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const [menu, setMenu] = useState<Menu>(null);
  const [status, setStatus] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [connectedKey, setConnectedKey] = useState('');
  const [preparedKey, setPreparedKey] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [fitScale, setFitScale] = useState(initial.scale);
  const shellRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const iframeKeyRef = useRef('');
  const commandRef = useRef<(cmd: OverlayCommand) => Promise<void>>(async () => {});

  const { all, groups } = useMemo(() => overlayDeviceGroups(customDevices, copy), [customDevices, copy]);
  const profile = findDevice(all, state.deviceId);
  const logical = effectiveSize(profile, state.orientation);
  const scale = Math.min(state.scale, fitScale);
  const display = { width: Math.round(logical.width * scale), height: Math.round(logical.height * scale) };

  const update = useCallback((patch: OverlayPatch) => {
    setState(current => ({ ...current, ...patch }));
    void b.runtime.sendMessage({ type: 'vg/overlay-set', patch }).catch(() => setStatus(copy.connecting));
  }, [copy.connecting]);

  // Shared state: the popup and this toolbar both write through the background, which broadcasts back.
  useEffect(() => {
    const extensionRoot = b.runtime.getURL('');
    // The background (no tab) or the popup, also when it is opened in a tab; never another overlay page.
    const trusted = (sender: any) => sender?.id === b.runtime.id && (!sender.tab || (typeof sender.url === 'string' && sender.url.startsWith(extensionRoot) && !sender.url.startsWith(b.runtime.getURL('overlay.html'))));
    const listener = (msg: any, sender: any) => {
      if (!trusted(sender)) return;
      if (msg?.type === 'vg/overlay-state' && msg.tabId === tabId && msg.state) setState(msg.state as OverlayState);
      if (msg?.type === 'vg/overlay-command' && msg.tabId === tabId) void commandRef.current(msg.cmd as OverlayCommand);
    };
    b.runtime.onMessage.addListener(listener);
    return () => b.runtime.onMessage.removeListener?.(listener);
  }, [tabId]);

  // Geometry of the overlay inside the page, reported by the page's content agent.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || event.data?.type !== 'vg-overlay/geometry') return;
      const { x, y, viewportWidth, viewportHeight } = event.data as Record<string, unknown>;
      if ([x, y, viewportWidth, viewportHeight].every(v => typeof v === 'number' && Number.isFinite(v))) {
        setGeometry({ x: x as number, y: y as number, viewportWidth: viewportWidth as number, viewportHeight: viewportHeight as number });
      }
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'vg-overlay/request-geometry' }, '*');
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Display size reaches the stylesheet as numeric custom properties.
  const screenGeometry = useGeometryClass({
    '--vg-w': display.width, '--vg-h': display.height, '--vg-lw': logical.width, '--vg-lh': logical.height, '--vg-scale': scale,
  });

  // Shrink below the chosen size when the device would not fit the window.
  useLayoutEffect(() => {
    const shell = shellRef.current, stage = stageRef.current;
    if (!geometry || !shell || !stage) return;
    const frameChromeW = Math.max(0, stage.offsetWidth - display.width);
    const frameChromeH = Math.max(0, stage.offsetHeight - display.height);
    const aboveStage = Math.max(0, shell.offsetHeight - stage.offsetHeight);
    const availableW = geometry.viewportWidth - PAGE_MARGIN * 2 - frameChromeW - SHELL_PADDING;
    const availableH = geometry.viewportHeight - PAGE_MARGIN * 2 - aboveStage - frameChromeH;
    const next = clampOverlayScale(Math.max(OVERLAY_SCALE_MIN, Math.min(state.scale, availableW / logical.width, availableH / logical.height)));
    if (Math.abs(next - fitScale) > 0.005) setFitScale(next);
  }, [geometry, state.scale, logical.width, logical.height, display.width, display.height, menu, fitScale]);

  // Report the rendered size only after initial viewport geometry has arrived and fitScale has settled.
  const hasGeometry = geometry !== null;
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell || !hasGeometry) return;
    const report = () => window.parent.postMessage({ type: 'vg-overlay/size', width: shell.offsetWidth, height: shell.offsetHeight }, '*');
    const observer = new ResizeObserver(report);
    observer.observe(shell);
    report();
    return () => observer.disconnect();
  }, [hasGeometry]);

  // Sync hub between the page ("page") and the device frame ("device").
  useEffect(() => {
    const hub = new LoopGuard();
    const forward = (env: SyncEnvelope) => {
      if (!stateRef.current.sync || !hub.accept(env)) return;
      if (env.channel === 'scroll' && env.sourceViewportId === OVERLAY_PAGE_VIEWPORT) {
        frameRef.current?.contentWindow?.postMessage({ type: 'vg/scroll-apply', env }, '*');
        return;
      }
      void b.runtime.sendMessage({ type: 'vg/sync-apply', env }).catch(() => {});
    };
    const onRuntime = (msg: any, sender: any) => {
      if (msg?.type !== 'vg/agent-event' || sender?.tab?.id !== tabId || typeof sender.frameId !== 'number') return;
      const viewportId = msg.env?.sourceViewportId;
      if (viewportId !== OVERLAY_PAGE_VIEWPORT && viewportId !== OVERLAY_DEVICE_VIEWPORT) return;
      void Promise.resolve(b.runtime.sendMessage({ type: 'vg/verify-agent', viewportId, frameId: sender.frameId, documentId: sender.documentId }))
        .then(reply => { if ((reply as { ok?: boolean } | undefined)?.ok) forward(msg.env as SyncEnvelope); })
        .catch(() => {});
    };
    const onWindow = (event: MessageEvent) => {
      const device = frameRef.current?.contentWindow;
      if (!device || event.source !== device) return;
      if (event.data?.type === 'vg/identify-preview') {
        setConnectedKey(iframeKeyRef.current);
        const current = stateRef.current;
        device.postMessage({
          type: 'vg/preview-identity',
          viewportId: OVERLAY_DEVICE_VIEWPORT,
          emulation: buildMobileEmulationConfig(findDevice(all, current.deviceId), current.emulateMobile, current.orientation),
        }, event.origin);
      } else if (event.data?.type === 'vg/scroll-event' && event.data.env?.sourceViewportId === OVERLAY_DEVICE_VIEWPORT) {
        forward(event.data.env as SyncEnvelope);
      }
    };
    b.runtime.onMessage.addListener(onRuntime);
    window.addEventListener('message', onWindow);
    return () => {
      b.runtime.onMessage.removeListener?.(onRuntime);
      window.removeEventListener('message', onWindow);
    };
  }, [tabId, all]);

  const flash = (text: string) => {
    setStatus(text);
    window.setTimeout(() => setStatus(current => (current === text ? '' : current)), 2600);
  };

  const failure = (error: unknown) => {
    const message = (error as Error)?.message ?? String(error);
    return message === 'OFFSCREEN' ? copy.offscreen : `${copy.shotFailed}: ${message}`;
  };

  const screenRect = () => {
    const screen = screenRef.current?.getBoundingClientRect();
    if (!screen || !geometry) throw new Error('OFFSCREEN');
    return { x: geometry.x + screen.x, y: geometry.y + screen.y, width: screen.width, height: screen.height };
  };
  const fileName = (suffix: string) => captureFileName({ device: `${findDevice(all, stateRef.current.deviceId).name}${suffix}`, w: logical.width, h: logical.height, ext: 'png' });

  async function runCommand(cmd: OverlayCommand) {
    setMenu(null);
    if (cmd === 'reload') { setReloadKey(k => k + 1); return; }
    try {
      // Let the menu close before the tab is captured.
      await new Promise(resolve => window.setTimeout(resolve, 220));
      if (cmd === 'shot-full') await saveBlob(await captureWholeView(), fileName('-page'));
      else {
        const shot = await captureDeviceScreen(screenRect(), geometry!.viewportWidth);
        if (cmd === 'shot-device') await saveBlob(shot, fileName(''));
        else {
          const current = findDevice(all, stateRef.current.deviceId);
          await saveBlob(await composeFramedMockup(shot, current, stateRef.current.orientation), fileName('-framed'));
        }
      }
      flash(copy.saved);
    } catch (error) {
      flash(failure(error));
    }
  }

  commandRef.current = runCommand;

  const copyDevice = () => {
    setMenu(null);
    // The clipboard write starts inside the click; the image follows as a promise.
    const image = new Promise<Blob>((resolve, reject) => {
      window.setTimeout(() => {
        try { captureDeviceScreen(screenRect(), geometry!.viewportWidth).then(resolve, reject); }
        catch (error) { reject(error); }
      }, 220);
    });
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) { flash(`${copy.shotFailed}: CLIPBOARD_UNSUPPORTED`); return; }
    navigator.clipboard.write([new ClipboardItem({ 'image/png': image })])
      .then(() => flash(copy.copied), (error: Error) => flash(failure(error)));
  };

  // Drag: pointer capture keeps the events here even outside the frame; the page moves the frame.
  const drag = useRef<{ x: number; y: number } | null>(null);
  const onGripDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.screenX, y: e.screenY };
  };
  const onGripMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!drag.current) return;
    const dx = e.screenX - drag.current.x, dy = e.screenY - drag.current.y;
    if (!dx && !dy) return;
    drag.current = { x: e.screenX, y: e.screenY };
    window.parent.postMessage({ type: 'vg-overlay/drag', phase: 'move', dx, dy }, '*');
  };
  const onGripUp = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!drag.current) return;
    drag.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
    window.parent.postMessage({ type: 'vg-overlay/drag', phase: 'end', dx: 0, dy: 0 }, '*');
  };
  const onGripKey = (e: React.KeyboardEvent<HTMLSpanElement>) => {
    const step = e.shiftKey ? 40 : 10;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    window.parent.postMessage({ type: 'vg-overlay/drag', phase: 'end', dx: move[0], dy: move[1] }, '*');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (menu) setMenu(null);
      else update({ open: false });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu, update]);

  const toggleMenu = (next: Exclude<Menu, null>) => setMenu(current => (current === next ? null : next));
  const iframeKey = `${state.url}|${reloadKey}|${state.emulateMobile ? state.deviceId : ''}|${state.emulateMobile}`;
  iframeKeyRef.current = iframeKey;
  // A site's service worker answers the device frame's navigation with the site's own framing
  // headers, which the framing rules cannot change. Unregister this site's workers before each
  // load (the site registers them again on its next visit); load anyway if that fails, the
  // blocked notice then explains the empty device.
  useEffect(() => {
    let canceled = false;
    const key = iframeKey;
    if (!state.url) {
      setPreparedKey(key);
      return;
    }
    void Promise.resolve(b.runtime.sendMessage({ type: 'vg/prepare-preview', url: state.url }))
      .catch(() => undefined)
      .then(() => { if (!canceled) setPreparedKey(key); });
    return () => { canceled = true; };
  }, [iframeKey, state.url]);
  // The device agent announces itself once the site's document runs; silence means the frame was refused.
  useEffect(() => {
    setBlocked(false);
    if (connectedKey === iframeKey || preparedKey !== iframeKey) return; // the frame loads once prepared
    const timer = window.setTimeout(() => setBlocked(true), 12_000);
    return () => window.clearTimeout(timer);
  }, [iframeKey, connectedKey, preparedKey]);

  return (
    <div ref={shellRef} className={s.shell}>
      <div className={s.toolbar} role="toolbar" aria-label={copy.toolbar}>
        <span
          className={s.grip}
          role="button"
          tabIndex={0}
          aria-label={copy.drag}
          title={copy.drag}
          onPointerDown={onGripDown}
          onPointerMove={onGripMove}
          onPointerUp={onGripUp}
          onPointerCancel={onGripUp}
          onKeyDown={onGripKey}
        >
          <Icon name="grip" size={14} />
        </span>
        <Select className={s.select} aria-label={copy.device} value={profile.id} onChange={e => update({ deviceId: e.target.value })}>
          {groups.map(group => (
            <optgroup key={group.label} label={group.label}>
              {group.devices.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </optgroup>
          ))}
        </Select>
        <Button iconOnly aria-label={copy.rotate} tooltipPlacement="bottom" onClick={() => update({ orientation: state.orientation === 'portrait' ? 'landscape' : 'portrait' })}>
          <Icon name="orientation" size={14} />
        </Button>
        <div className={s.scale} role="group" aria-label={copy.size}>
          <Button iconOnly aria-label={copy.smaller} tooltipPlacement="bottom" disabled={state.scale <= OVERLAY_SCALE_MIN} onClick={() => update({ scale: clampOverlayScale(state.scale - SCALE_STEP) })}>
            <Icon name="minus" size={12} />
          </Button>
          <output className={s.scaleValue} aria-live="polite">{Math.round(scale * 100)}%</output>
          <Button iconOnly aria-label={copy.larger} tooltipPlacement="bottom" disabled={state.scale >= OVERLAY_SCALE_MAX} onClick={() => update({ scale: clampOverlayScale(state.scale + SCALE_STEP) })}>
            <Icon name="plus" size={12} />
          </Button>
        </div>
        <Button iconOnly aria-pressed={state.sync} aria-label={state.sync ? copy.syncOn : copy.syncOff} tooltipPlacement="bottom" className={state.sync ? s.active : ''} onClick={() => update({ sync: !state.sync })}>
          <Icon name="link" size={14} />
        </Button>
        <Button iconOnly aria-expanded={menu === 'shot'} aria-label={copy.screenshot} tooltipPlacement="bottom" onClick={() => toggleMenu('shot')}>
          <Icon name="camera" size={14} />
        </Button>
        <Button iconOnly aria-expanded={menu === 'more'} aria-label={copy.more} tooltipPlacement="bottom" onClick={() => toggleMenu('more')}>
          <Icon name="moreHorizontal" size={14} />
        </Button>
        <Button iconOnly aria-label={copy.openWorkspace} tooltipPlacement="bottom" onClick={() => void b.runtime.sendMessage({ type: 'vg/open-workspace-tab', url: state.url })}>
          <Icon name="layoutGrid" size={14} />
        </Button>
        <Button iconOnly aria-label={copy.close} tooltipPlacement="bottom" onClick={() => update({ open: false })}>
          <Icon name="close" size={14} />
        </Button>
      </div>
      <AnimatedPresence open={menu === 'shot'} kind="menu">
        <div className={s.menu} role="group" aria-label={copy.screenshot}>
          <Button onClick={() => void runCommand('shot-device')}>{copy.shotDevice}</Button>
          <Button onClick={() => void runCommand('shot-framed')}>{copy.shotFramed}</Button>
          <Button onClick={() => void runCommand('shot-full')}>{copy.shotFull}</Button>
          <Button onClick={copyDevice}><Icon name="copy" size={12} /> {copy.copyDevice}</Button>
        </div>
      </AnimatedPresence>
      <AnimatedPresence open={menu === 'more'} kind="menu">
        <div className={s.menu} role="group" aria-label={copy.more}>
          <Button onClick={() => void runCommand('reload')}><Icon name="refresh" size={12} /> {copy.reload}</Button>
          <Checkbox checked={state.emulateMobile} onChange={e => update({ emulateMobile: e.target.checked })}>{copy.mobileSignals}</Checkbox>
          <Checkbox checked={state.frame} onChange={e => update({ frame: e.target.checked })}>{copy.frame}</Checkbox>
        </div>
      </AnimatedPresence>
      <p className={s.status} role="status" aria-live="polite">{status || (blocked ? copy.blocked : '')}</p>
      <div ref={stageRef} className={s.stage}>
        <DeviceFrame profile={profile} orientation={state.orientation} zoom={scale} enabled={state.frame}>
          <div ref={screenRef} className={`${s.screen} ${screenGeometry}`}>
            <iframe
              ref={frameRef}
              key={iframeKey}
              className={s.preview}
              name={`viewgrid:${OVERLAY_DEVICE_VIEWPORT}`}
              title={profile.name}
              src={state.url && preparedKey === iframeKey ? state.url : 'about:blank'}
            />
          </div>
        </DeviceFrame>
      </div>
    </div>
  );
}
