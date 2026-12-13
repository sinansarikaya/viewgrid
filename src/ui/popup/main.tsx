import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../global.css';
import { b } from '../../platform/browser';
import { safeHttpUrl } from '../../core/security/framing';
import {
  OVERLAY_SCALE_MAX,
  OVERLAY_SCALE_MIN,
  clampOverlayScale,
  restoreOverlayState,
  type OverlayPatch,
  type OverlayState,
} from '../../core/overlay/state';
import type { DeviceProfile } from '../../core/types';
import { Button } from '../common/Button';
import { Checkbox } from '../common/Checkbox';
import { Icon } from '../common/Icon';
import { TextInput } from '../common/TextInput';
import { detectBrowserLanguage, loadSharedPreferences } from '../common/language';
import { OVERLAY_COPY, type OverlayCopy } from '../overlay/copy';
import { findDevice, overlayDeviceGroups } from '../overlay/devices';
import type { OverlayCommand } from '../overlay/OverlayApp';
import s from './Popup.module.css';
import { Select } from '../common/Select';

interface Ready {
  copy: OverlayCopy;
  customDevices: DeviceProfile[];
  tabId: number | null;
  tabUrl: string;
  supported: boolean;
  state: OverlayState;
}

/** A tab id may be passed explicitly (tests, or a detached panel); otherwise the active tab is used. */
async function activeTab(): Promise<{ id: number | null; url: string }> {
  const requested = Number(new URLSearchParams(location.search).get('tab'));
  if (Number.isInteger(requested) && requested >= 0) {
    const tab = await b.tabs.get(requested).catch(() => null);
    if (tab?.id !== undefined) return { id: tab.id, url: tab.url ?? '' };
  }
  const [tab] = await b.tabs.query({ active: true, currentWindow: true });
  return { id: tab?.id ?? null, url: tab?.url ?? '' };
}

function Popup() {
  const [ready, setReady] = useState<Ready | null>(null);
  const [loadError, setLoadError] = useState('');
  const [workspaceUrl, setWorkspaceUrl] = useState('');
  const [granted, setGranted] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');

  const load = async () => {
    setLoadError('');
    try {
      const [{ language, customDevices }, tab] = await Promise.all([loadSharedPreferences(), activeTab()]);
      const copy = OVERLAY_COPY[language];
      document.documentElement.lang = language;
      let state = restoreOverlayState(null);
      let supported = false;
      if (tab.id !== null) {
        const reply = await b.runtime.sendMessage({ type: 'vg/overlay-get', tabId: tab.id }) as { ok?: boolean; state?: unknown; supported?: boolean } | undefined;
        if (reply?.ok) { state = restoreOverlayState(reply.state); supported = !!reply.supported; }
      }
      setWorkspaceUrl(safeHttpUrl(tab.url) ? tab.url : '');
      setReady({ copy, customDevices, tabId: tab.id, tabUrl: tab.url, supported, state });
    } catch (error) {
      setLoadError((error as Error).message);
    }
  };

  useEffect(() => {
    void load();
    // Opening the panel once clears the "NEW" badge on the toolbar icon.
    void b.runtime.sendMessage({ type: 'vg/whats-new-seen' }).catch(() => {});
    void b.permissions.contains({ origins: ['*://*/*'] }).then(setGranted).catch(() => setGranted(false));
  }, []);

  const tabId = ready?.tabId ?? null;
  useEffect(() => {
    if (tabId === null) return;
    const listener = (msg: any, sender: any) => {
      if (sender?.id !== b.runtime.id || sender.tab || msg?.type !== 'vg/overlay-state' || msg.tabId !== tabId || !msg.state) return;
      setReady(current => (current ? { ...current, state: restoreOverlayState(msg.state) } : current));
    };
    b.runtime.onMessage.addListener(listener);
    return () => b.runtime.onMessage.removeListener?.(listener);
  }, [tabId]);

  const devices = useMemo(() => (ready ? overlayDeviceGroups(ready.customDevices, ready.copy) : null), [ready?.customDevices, ready?.copy]);

  if (loadError) {
    return (
      <main className={s.popup}>
        <p role="alert" className={s.error}>{loadError}</p>
        <Button onClick={() => void load()}>{OVERLAY_COPY[detectBrowserLanguage()].retry}</Button>
      </main>
    );
  }
  if (!ready || !devices) {
    return <main className={s.popup} aria-busy="true"><div className={s.skeleton} /><div className={s.skeleton} /></main>;
  }

  const { copy, state, supported } = ready;
  const profile = findDevice(devices.all, state.deviceId);

  const update = async (patch: OverlayPatch) => {
    if (ready.tabId === null) return;
    setNotice('');
    setReady(current => (current ? { ...current, state: { ...current.state, ...patch } } : current));
    const isOpenToggle = patch.open !== undefined;
    if (isOpenToggle) setPending(true);
    try {
      const reply = await b.runtime.sendMessage({ type: 'vg/overlay-set', tabId: ready.tabId, patch }) as { ok?: boolean; error?: string; state?: unknown } | undefined;
      if (reply?.state) setReady(current => (current ? { ...current, state: restoreOverlayState(reply.state) } : current));
      if (!reply?.ok) setNotice(reply?.error === 'PAGE_NOT_SCRIPTABLE' ? copy.popupNotScriptable : reply?.error === 'UNSUPPORTED_PAGE' ? copy.popupUnsupported : String(reply?.error ?? ''));
    } finally {
      if (isOpenToggle) setPending(false);
    }
  };
  const command = (cmd: OverlayCommand) => {
    void b.runtime.sendMessage({ type: 'vg/overlay-command', tabId: ready.tabId, cmd }).catch(() => {});
  };
  const openWorkspace = () => {
    const target = b.runtime.getURL('workspace.html') + (safeHttpUrl(workspaceUrl) ? `?url=${encodeURIComponent(workspaceUrl)}` : '');
    void b.tabs.create({ url: target, active: true }).then(() => window.close());
  };

  return (
    <main className={s.popup}>
      <h1 className={s.title}>ViewGrid</h1>

      <section className={s.section} aria-labelledby="vg-overlay-heading">
        <h2 id="vg-overlay-heading" className={s.heading}>{copy.toolbar}</h2>
        {!supported ? (
          <p className={s.hint}>{copy.popupUnsupported}</p>
        ) : (
          <>
            <Button
              variant={state.open ? 'default' : 'primary'}
              className={s.hero}
              aria-pressed={state.open}
              aria-busy={pending}
              disabled={pending}
              onClick={() => void update({ open: !state.open })}
            >
              <Icon name="deviceMobile" size={16} />
              <span className={s.heroLabel}>{copy.popupOverlay}</span>
              <span className={state.open ? s.stateOn : s.stateOff} aria-hidden="true">{state.open ? copy.stateOn : copy.stateOff}</span>
            </Button>
            {state.open && (
              <div className={s.controls}>
                <label className={s.field}>
                  <span className={s.label}>{copy.device}</span>
                  <Select className={s.select} value={profile.id} onChange={e => void update({ deviceId: e.target.value })}>
                    {devices.groups.map(group => (
                      <optgroup key={group.label} label={group.label}>
                        {group.devices.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                      </optgroup>
                    ))}
                  </Select>
                </label>
                <div className={s.row}>
                  <Button onClick={() => void update({ orientation: state.orientation === 'portrait' ? 'landscape' : 'portrait' })}>
                    <Icon name="orientation" size={13} /> {copy.rotate}
                  </Button>
                  <div className={s.scale} role="group" aria-label={copy.size}>
                    <Button iconOnly aria-label={copy.smaller} disabled={state.scale <= OVERLAY_SCALE_MIN} onClick={() => void update({ scale: clampOverlayScale(state.scale - 0.1) })}>
                      <Icon name="minus" size={12} />
                    </Button>
                    <output className={s.scaleValue}>{Math.round(state.scale * 100)}%</output>
                    <Button iconOnly aria-label={copy.larger} disabled={state.scale >= OVERLAY_SCALE_MAX} onClick={() => void update({ scale: clampOverlayScale(state.scale + 0.1) })}>
                      <Icon name="plus" size={12} />
                    </Button>
                  </div>
                </div>
                <Checkbox checked={state.sync} onChange={e => void update({ sync: e.target.checked })}>{state.sync ? copy.syncOn : copy.syncOff}</Checkbox>
                <Checkbox checked={state.emulateMobile} onChange={e => void update({ emulateMobile: e.target.checked })}>{copy.mobileSignals}</Checkbox>
                <Checkbox checked={state.frame} onChange={e => void update({ frame: e.target.checked })}>{copy.frame}</Checkbox>
                <div className={s.row} role="group" aria-label={copy.screenshot}>
                  <Button onClick={() => command('shot-device')}><Icon name="camera" size={12} /> {copy.shotDevice}</Button>
                  <Button onClick={() => command('shot-framed')}>{copy.shotFramed}</Button>
                  <Button onClick={() => command('shot-full')}>{copy.shotFull}</Button>
                  <Button onClick={() => command('reload')}><Icon name="refresh" size={12} /> {copy.reload}</Button>
                </div>
              </div>
            )}
          </>
        )}
        <p className={s.notice} role="status" aria-live="polite">{notice}</p>
      </section>

      <details className={s.whatsNew}>
        <summary className={s.whatsNewSummary}>{copy.whatsNew}</summary>
        <ul className={s.whatsNewList}>
          {copy.whatsNewItems.map(item => <li key={item}>{item}</li>)}
        </ul>
      </details>

      <section className={s.section} aria-labelledby="vg-workspace-heading">
        <h2 id="vg-workspace-heading" className={s.heading}>{copy.popupWorkspace}</h2>
        <p className={s.hint}>{copy.popupWorkspaceHint}</p>
        <label className={s.field}>
          <span className={s.label}>{copy.popupUrl}</span>
          <TextInput
            value={workspaceUrl}
            placeholder="https://example.com"
            onChange={e => setWorkspaceUrl(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') openWorkspace(); }}
          />
        </label>
        <div className={s.row}>
          <Button variant="primary" onClick={openWorkspace}>{copy.popupWorkspace}</Button>
          <Button
            disabled={granted}
            onClick={async () => setGranted(await b.permissions.request({ origins: ['*://*/*'] }))}
          >
            {granted ? copy.popupAccessGranted : copy.popupAccessGrant}
          </Button>
        </div>
        <p className={s.hint}>{copy.popupShortcut}</p>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Popup />);
