import React from 'react';
import { createRoot } from 'react-dom/client';
import '../global.css';
import { b } from '../../platform/browser';
import { restoreOverlayState } from '../../core/overlay/state';
import { loadSharedPreferences } from '../common/language';
import { OVERLAY_COPY } from './copy';
import { OverlayApp } from './OverlayApp';

async function boot() {
  const root = createRoot(document.getElementById('root')!);
  const { language, customDevices } = await loadSharedPreferences();
  const copy = OVERLAY_COPY[language];
  document.documentElement.lang = language;
  const nonce = location.hash.slice(1);
  // Without the nonce the background refuses every request, so a page that frames this file gets nothing.
  const reply = nonce ? await b.runtime.sendMessage({ type: 'vg/overlay-hello', nonce }).catch(() => null) as { ok?: boolean; tabId?: number; state?: unknown } | null : null;
  if (!reply?.ok || typeof reply.tabId !== 'number') {
    root.render(<p role="alert">{copy.unverified}</p>);
    return;
  }
  history.replaceState(null, '', location.pathname);
  root.render(<OverlayApp tabId={reply.tabId} initial={restoreOverlayState(reply.state)} copy={copy} customDevices={customDevices} />);
}

void boot();
