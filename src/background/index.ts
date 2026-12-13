import { b } from '../platform/browser';
import { isWorkspaceUrl, relaxFirefoxHeaders, safeHttpUrl, workspaceRule } from '../core/security/framing';
import { isFirefoxWorkspace, uncachedHeaders, workerRemovalOptions } from '../core/security/preview';
import {
  OVERLAY_DEVICE_VIEWPORT,
  OVERLAY_PAGE_VIEWPORT,
  OVERLAY_RULE_IDS,
  overlayFrameRules,
  parseOverlayPatch,
  restoreOverlayState,
  type OverlayPatch,
  type OverlayState,
} from '../core/overlay/state';

const workspaceUrl = b.runtime.getURL('workspace.html');
const overlayUrl = b.runtime.getURL('overlay.html');
// Derived from getURL: URL.origin is "null" for this scheme outside browsers.
const extensionRoot = b.runtime.getURL('');
const extensionOrigin = extensionRoot.replace(/\/$/, '');
const extensionHost = new URL(extensionRoot).host;
// webRequest exists in Chromium too; only Gecko uses blocking listeners and
// hostname-scoped browsingData options.
const firefox = isFirefoxWorkspace(workspaceUrl);
const workspaceTabs = new Set<number>();
const agents = new Map<number, Map<string, number>>();
const agentDocuments = new Map<string, string>();
const agentOrigins = new Map<string, string>();
const agentUrls = new Map<string, string>();
const agentDocTokens = new Map<string, string>();
const pendingRemoteNav = new Map<string, number>();
const localJobs = new Map<string, { jobId: string; cancelled: boolean }>();
const REMOTE_NAV_TTL_MS = 8000;

function markRemoteNav(tabId: number, viewports: Iterable<string>) {
  const until = Date.now() + REMOTE_NAV_TTL_MS;
  for (const vp of viewports) pendingRemoteNav.set(`${tabId}:${vp}`, until);
}

function clearTabNavState(tabId: number) {
  const prefix = `${tabId}:`;
  for (const map of [agentUrls, agentDocTokens, pendingRemoteNav]) {
    for (const key of [...map.keys()]) if (key.startsWith(prefix)) map.delete(key);
  }
}
// Page overlays: one device drawn on top of an ordinary tab. `overlayFrames` binds the overlay page to
// the one-time nonce handed to that tab's content agent, so other pages cannot frame and drive it.
const overlays = new Map<number, OverlayState>();
const overlayFrames = new Map<number, { nonce: string; frameId?: number }>();
let hydrated: Promise<void> | undefined;
let ruleQueue = Promise.resolve();
const preparing = new Map<string, Promise<void>>();

async function preparePreview(tabId: number, url: string) {
  const options = workerRemovalOptions(url, firefox);
  const key = `${tabId}:${new URL(url).origin}`;
  let task = preparing.get(key);
  if (!task) {
    task = (async () => {
      await syncRules();
      if (!b.browsingData) throw new Error('Reload ViewGrid and allow the browsingData permission to prepare network previews.');
      // An existing worker can block the document BEFORE its content agent runs.
      // Only remove this selected site's worker registrations, never all sites.
      await b.browsingData.removeServiceWorkers(options);
    })();
    preparing.set(key, task);
    void task.finally(() => preparing.delete(key)).catch(() => {});
  }
  await task;
}

function syncRules() {
  ruleQueue = ruleQueue.catch(() => {}).then(async () => {
    if (!b.declarativeNetRequest) return;
    // Remove the globally-scoped rule left behind by 1.0.1, even on upgrade.
    await b.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [1001] });
    const overlayEntries = [...overlays].filter(([tabId, state]) => state.open && overlayFrames.has(tabId)).map(([tabId, state]) => ({ tabId, url: state.url }));
    await b.declarativeNetRequest.updateSessionRules({
      removeRuleIds: [1001, ...OVERLAY_RULE_IDS],
      addRules: firefox ? [] : [...workspaceRule([...workspaceTabs]), ...overlayFrameRules(overlayEntries, extensionHost)],
    });
  });
  return ruleQueue;
}
async function persist() {
  await b.storage?.session?.set({
    agentFrames: [...agents].flatMap(([tab, frames]) => [...frames].map(([vp, frame]) => [tab, vp, frame, agentOrigins.get(`${tab}:${vp}`), agentDocuments.get(`${tab}:${vp}`)])),
    agentNav: [...agentUrls].map(([key, url]) => [key, url, agentDocTokens.get(key) ?? '']),
    overlays: [...overlays].map(([tab, state]) => [tab, state, overlayFrames.get(tab) ?? null]),
  });
}
async function hydrate() {
  return hydrated ??= (async () => {
    const tabs = await b.tabs.query({});
    for (const tab of tabs) if (tab.id !== undefined && isWorkspaceUrl(tab.url, workspaceUrl)) workspaceTabs.add(tab.id);
    const saved = await b.storage?.session?.get(['agentFrames', 'agentNav', 'overlays']);
    if (Array.isArray(saved?.overlays)) for (const [tab, state, frame] of saved.overlays) {
      if (typeof tab !== 'number' || !tabs.some(t => t.id === tab)) continue;
      overlays.set(tab, restoreOverlayState(state));
      if (frame && typeof frame.nonce === 'string') overlayFrames.set(tab, { nonce: frame.nonce, frameId: typeof frame.frameId === 'number' ? frame.frameId : undefined });
    }
    if (Array.isArray(saved?.agentFrames)) for (const [tab, vp, frame, origin, documentId] of saved.agentFrames) {
      if (!(workspaceTabs.has(tab) || overlayFrames.has(tab)) || typeof frame !== 'number') continue;
      if (!agents.has(tab)) agents.set(tab, new Map());
      agents.get(tab)!.set(vp, frame);
      if (typeof origin === 'string' && safeHttpUrl(origin)) agentOrigins.set(`${tab}:${vp}`, new URL(origin).origin);
      if (typeof documentId === 'string') agentDocuments.set(`${tab}:${vp}`, documentId);
    }
    if (Array.isArray(saved?.agentNav)) for (const [key, url, docToken] of saved.agentNav) {
      if (typeof key !== 'string' || typeof url !== 'string' || !safeHttpUrl(url)) continue;
      const tab = Number(key.split(':')[0]);
      if (!(workspaceTabs.has(tab) || overlayFrames.has(tab))) continue;
      agentUrls.set(key, url);
      if (typeof docToken === 'string' && docToken) agentDocTokens.set(key, docToken);
    }
    await syncRules();
  })();
}
void hydrate().catch(console.error);

b.tabs.onUpdated?.addListener((id, info, tab) => {
  if (overlays.get(id)?.open) { void followOverlayTab(id, info, tab); return; }
  if (!info.url) return;
  if (isWorkspaceUrl(info.url || tab.url, workspaceUrl)) workspaceTabs.add(id);
  else { workspaceTabs.delete(id); agents.delete(id); clearTabNavState(id); }
  void syncRules();
  void persist();
});
b.tabs.onRemoved?.addListener(id => {
  workspaceTabs.delete(id); agents.delete(id); overlays.delete(id); overlayFrames.delete(id); clearTabNavState(id);
  void syncRules(); void persist();
});

/** A top-level navigation destroys the overlay with the old document; mount it again on the new page. */
async function followOverlayTab(tabId: number, info: any, tab: any) {
  if (info.status === 'loading') {
    // Reloads report no URL change; the document is still replaced.
    const url = info.url ?? tab?.url;
    overlayFrames.delete(tabId); agents.delete(tabId);
    if (!safeHttpUrl(url)) { await setOverlay(tabId, { open: false }); return; }
    overlays.set(tabId, { ...overlays.get(tabId)!, url });
    await syncRules(); await persist();
  } else if (info.status === 'complete' && !overlayFrames.has(tabId) && safeHttpUrl(tab?.url)) {
    await mountOverlay(tabId);
  }
}

function broadcastOverlay(tabId: number) {
  const state = overlays.get(tabId);
  void Promise.resolve(b.runtime.sendMessage({ type: 'vg/overlay-state', tabId, state })).catch(() => {});
}

async function mountOverlay(tabId: number): Promise<{ ok: boolean; error?: string }> {
  const tab = await b.tabs.get(tabId).catch(() => null);
  const state = overlays.get(tabId);
  if (!tab || !state || !safeHttpUrl(tab.url)) return { ok: false, error: 'UNSUPPORTED_PAGE' };
  const nonce = crypto.randomUUID();
  overlays.set(tabId, { ...state, url: tab.url });
  overlayFrames.set(tabId, { nonce });
  await syncRules(); await persist();
  const message = { type: 'vg/overlay-mount', nonce, position: state.position };
  try {
    await b.tabs.sendMessage(tabId, message, { frameId: 0 });
  } catch {
    // Tabs opened before the extension was installed or updated have no content agent yet.
    try {
      await b.scripting?.executeScript({ target: { tabId, frameIds: [0] }, files: ['content/agent.js'] });
      await b.tabs.sendMessage(tabId, message, { frameId: 0 });
    } catch {
      overlayFrames.delete(tabId);
      await syncRules(); await persist();
      return { ok: false, error: 'PAGE_NOT_SCRIPTABLE' };
    }
  }
  return { ok: true };
}

async function setOverlay(tabId: number, patch: OverlayPatch): Promise<{ ok: boolean; error?: string; state?: OverlayState }> {
  const previous = overlays.get(tabId) ?? restoreOverlayState(null);
  overlays.set(tabId, { ...previous, ...patch });
  let result: { ok: boolean; error?: string } = { ok: true };
  if (patch.open === true && !overlayFrames.has(tabId)) {
    result = await mountOverlay(tabId);
    if (!result.ok) overlays.set(tabId, { ...overlays.get(tabId)!, open: false });
  } else if (patch.open === false && previous.open) {
    overlayFrames.delete(tabId); agents.delete(tabId);
    await b.tabs.sendMessage(tabId, { type: 'vg/overlay-unmount' }, { frameId: 0 }).catch(() => {});
  }
  await syncRules(); await persist();
  broadcastOverlay(tabId);
  return { ...result, state: overlays.get(tabId) };
}

/** The verified overlay page of a tab: the nonce was presented once and binds this exact frame. */
function overlayTabOf(sender: any): number | undefined {
  if (!isWorkspaceUrl(sender.url, overlayUrl)) return undefined;
  const id = sender.tab?.id;
  if (typeof id !== 'number' || typeof sender.frameId !== 'number') return undefined;
  const frame = overlayFrames.get(id);
  return frame?.frameId !== undefined && frame.frameId === sender.frameId ? id : undefined;
}
/**
 * The popup (or the same page opened in a tab). Ordinary web content never has our origin; the overlay
 * page does, but it lives inside a web page and is limited to its own tab through overlayTabOf.
 */
function isExtensionPage(sender: any): boolean {
  return typeof b.runtime.id === 'string' && sender.id === b.runtime.id && typeof sender.url === 'string' && sender.url.startsWith(`${extensionOrigin}/`) && !isWorkspaceUrl(sender.url, overlayUrl);
}

/** Firefox exposes the parent frame, so only the overlay's own device frame is relaxed there. */
function relaxedFrame(details: any): boolean {
  if (details.parentFrameId === 0 && workspaceTabs.has(details.tabId)) return true;
  const overlayFrame = overlayFrames.get(details.tabId)?.frameId;
  return overlayFrame !== undefined && details.parentFrameId === overlayFrame && !!overlays.get(details.tabId)?.open;
}
if (firefox && b.webRequest?.onHeadersReceived) {
  b.webRequest.onHeadersReceived.addListener((details: any) => {
    if (details.type !== 'sub_frame' || !relaxedFrame(details)) return {};
    return { responseHeaders: uncachedHeaders(relaxFirefoxHeaders(details.responseHeaders ?? []), true) };
  }, { urls: ['<all_urls>'] }, ['blocking', 'responseHeaders']);
  b.webRequest.onBeforeSendHeaders.addListener((details: any) => {
    if (details.type !== 'sub_frame' || !relaxedFrame(details)) return {};
    return { requestHeaders: uncachedHeaders(details.requestHeaders ?? []) };
  }, { urls: ['<all_urls>'], types: ['sub_frame'] }, ['blocking', 'requestHeaders']);
}

async function workspaceTab(msg: any, sender: any): Promise<number | undefined> {
  const overlayTab = overlayTabOf(sender);
  if (overlayTab !== undefined) return overlayTab;
  if (!isWorkspaceUrl(sender.url, workspaceUrl)) return undefined;
  const id = sender.tab?.id ?? msg.tabId;
  if (typeof id !== 'number') return undefined;
  const tab = await b.tabs.get(id).catch(() => null);
  return tab && isWorkspaceUrl(tab.url, workspaceUrl) ? id : undefined;
}
async function route(tabId: number, target: string[] | 'all', message: any) {
  const entries = [...(agents.get(tabId) ?? [])].filter(([vp]) => target === 'all' || target.includes(vp));
  const results = await Promise.all(entries.map(async ([viewportId, frameId]) => {
    try { await b.tabs.sendMessage(tabId, message, { frameId }); return viewportId; }
    catch { agents.get(tabId)?.delete(viewportId); return null; }
  }));
  return results.filter((id): id is string => id !== null);
}

b.runtime.onMessage.addListener((msg: any, sender: any) => {
  // Do not answer agent events/scan replies: the workspace listener owns them.
  if (!msg?.type || ['vg/agent-event', 'vg/scan-result'].includes(msg.type)) return;
  return (async () => {
    await hydrate();
    if (msg.type === 'vg/whats-new-seen' && isExtensionPage(sender)) {
      await b.action?.setBadgeText({ text: '' }).catch(() => {});
      return { ok: true };
    }
    if (msg.type === 'vg/open-overlay-tab') {
      if (!isExtensionPage(sender) || !safeHttpUrl(msg.url)) return { ok: false };
      return openOverlayTab(msg.url);
    }
    if (msg.type === 'vg/open-workspace-tab') {
      await openWorkspace(safeHttpUrl(msg.url) ? msg.url : undefined); return { ok: true };
    }
    if (msg.type === 'vg/agent-hello' && typeof sender.tab?.id === 'number' && overlays.get(sender.tab.id)?.open) {
      return overlayAgentHello(msg, sender);
    }
    if (msg.type === 'vg/overlay-hello') {
      const id = sender.tab?.id, frame = overlayFrames.get(id);
      if (!isWorkspaceUrl(sender.url, overlayUrl) || typeof id !== 'number' || !frame || frame.frameId !== undefined || typeof msg.nonce !== 'string' || msg.nonce !== frame.nonce || typeof sender.frameId !== 'number') return { ok: false };
      frame.frameId = sender.frameId;
      await syncRules(); await persist();
      return { ok: true, tabId: id, state: overlays.get(id) };
    }
    if (msg.type === 'vg/overlay-get' || msg.type === 'vg/overlay-set') {
      const id = overlayTabOf(sender) ?? (isExtensionPage(sender) && typeof msg.tabId === 'number' ? msg.tabId : undefined);
      // The page's own content agent may only move or close its overlay.
      const fromHost = id === undefined && sender.frameId === 0 && typeof sender.tab?.id === 'number' && overlayFrames.has(sender.tab.id);
      const tabId = id ?? (fromHost ? sender.tab.id as number : undefined);
      if (tabId === undefined) return { ok: false, error: 'Unverified overlay' };
      if (msg.type === 'vg/overlay-get') {
        const tab = await b.tabs.get(tabId).catch(() => null);
        return { ok: true, tabId, state: overlays.get(tabId) ?? restoreOverlayState(null), supported: safeHttpUrl(tab?.url) };
      }
      const patch = parseOverlayPatch(msg.patch);
      if (!patch) return { ok: false, error: 'Invalid overlay change' };
      if (fromHost && Object.keys(patch).some(key => key !== 'position' && !(key === 'open' && patch.open === false))) return { ok: false, error: 'Not allowed' };
      return setOverlay(tabId, patch);
    }
    if (msg.type === 'vg/agent-hello') {
      const id = sender.tab?.id, frame = sender.frameId;
      if (typeof id !== 'number' || !workspaceTabs.has(id) || typeof frame !== 'number' || frame <= 0) return { ok: false };
      if (typeof msg.viewportId !== 'string' || !/^[\w:-]{1,200}$/.test(msg.viewportId) || !b.scripting) return { ok: false };
      const evidence = await b.scripting.executeScript({ target: { tabId: id, frameIds: [frame] }, func: () => window.parent === window.top }).catch(() => null) as Array<{result?: boolean; documentId?: string}> | null;
      if (!evidence?.[0]?.result || (sender.documentId && evidence[0].documentId && sender.documentId !== evidence[0].documentId)) return { ok: false };
      const key = `${id}:${msg.viewportId}`;
      agentDocuments.set(key, sender.documentId ?? '');
      try { agentOrigins.set(key, new URL(sender.url).origin); } catch { return { ok: false }; }
      const prevUrl = agentUrls.get(key);
      const prevDoc = agentDocTokens.get(key);
      const docToken = typeof msg.docToken === 'string' && msg.docToken.length > 0 && msg.docToken.length <= 128 ? msg.docToken : '';
      const remoteUntil = pendingRemoteNav.get(key) ?? 0;
      const wasRemote = remoteUntil > Date.now();
      pendingRemoteNav.delete(key);
      if (safeHttpUrl(sender.url)) agentUrls.set(key, sender.url);
      if (docToken) agentDocTokens.set(key, docToken);
      let navigationEvent: 'nav' | 'reload' | undefined;
      if (!wasRemote && prevUrl && prevDoc && docToken && prevDoc !== docToken && safeHttpUrl(sender.url)) {
        navigationEvent = prevUrl !== sender.url ? 'nav' : 'reload';
      }
      if (!agents.has(id)) agents.set(id, new Map());
      agents.get(id)!.set(String(msg.viewportId), frame);
      await persist(); return { ok: true, frameId: frame, ...(navigationEvent ? { navigationEvent } : {}) };
    }
    const tabId = await workspaceTab(msg, sender);
    if (tabId === undefined) return { ok: false, error: 'Unverified workspace' };
    if (msg.type === 'vg/verify-agent') {
      const key = `${tabId}:${msg.viewportId}`;
      return { ok: agents.get(tabId)?.get(msg.viewportId) === msg.frameId && (!agentDocuments.get(key) || agentDocuments.get(key) === msg.documentId) };
    }
    if (msg.type === 'vg/workspace-hello') {
      if (!isWorkspaceUrl(sender.url, workspaceUrl)) return { ok: false };
      workspaceTabs.add(tabId); await syncRules(); return { ok: true, tabId };
    }
    if (msg.type === 'vg/workspace-reset-nav') {
      clearTabNavState(tabId);
      await persist();
      return { ok: true };
    }
    if (msg.type === 'vg/prepare-preview') {
      if (!safeHttpUrl(msg.url)) return { ok: false, error: 'Invalid preview URL' };
      // An overlay only prepares the site of the tab it is drawn on.
      if (overlayTabOf(sender) !== undefined) {
        const site = overlays.get(tabId)?.url;
        if (!safeHttpUrl(site) || new URL(site).origin !== new URL(msg.url).origin) return { ok: false, error: 'Preview URL does not match this tab' };
      }
      try { await preparePreview(tabId, msg.url); return { ok: true }; }
      catch (error) { return { ok: false, error: (error as Error).message }; }
    }
    if (msg.type === 'vg/sync-apply') {
      const source = String(msg.env?.sourceViewportId);
      if (!agents.get(tabId)?.has(source)) return { ok: false };
      const sensitive = ['input', 'form', 'key'].includes(msg.env?.channel);
      const origin = agentOrigins.get(`${tabId}:${source}`);
      if (sensitive && (!origin || msg.env?.payload?.origin !== origin)) return { ok: false };
      const target = [...(agents.get(tabId)?.keys() ?? [])].filter(id => id !== source && (!sensitive || agentOrigins.get(`${tabId}:${id}`) === origin));
      if (msg.env?.channel === 'nav' && safeHttpUrl(msg.env?.payload?.url)) {
        agentUrls.set(`${tabId}:${source}`, msg.env.payload.url);
        markRemoteNav(tabId, target);
      } else if (msg.env?.channel === 'reload') {
        markRemoteNav(tabId, target);
      }
      await route(tabId, target, { type: 'vg/agent-apply', env: msg.env }); return { ok: true };
    }
    if (msg.type === 'vg/agent-cmd') {
      const commands = ['reload', 'hardReload', 'back', 'forward', 'goto', 'scrollToTop', 'setColorScheme', 'setTouchCursor', 'highlight'];
      if (!commands.includes(msg.cmd)) return { ok: false, error: 'Unknown command' };
      if (msg.cmd === 'goto' && !safeHttpUrl(msg.url)) return { ok: false, error: 'Invalid URL' };
      const target = Array.isArray(msg.target) ? msg.target : 'all';
      if (['reload', 'hardReload', 'back', 'forward', 'goto'].includes(msg.cmd)) {
        const recipients = [...(agents.get(tabId)?.keys() ?? [])].filter(vp => target === 'all' || target.includes(vp));
        markRemoteNav(tabId, recipients);
      }
      const reached = await route(tabId, target, { ...msg, type: 'vg/agent-do' });
      return { ok: reached.length > 0, reached };
    }
    if (msg.type === 'vg/local-analysis-run' || msg.type === 'vg/local-analysis-cancel') {
      if (typeof msg.viewportId !== 'string' || msg.viewportId.length > 200 || typeof msg.jobId !== 'string' || msg.jobId.length > 200) return { ok: false, code: 'INVALID_TARGET' };
      const frameId = agents.get(tabId)?.get(msg.viewportId);
      if (frameId === undefined) return { ok: false, code: 'PREVIEW_NOT_READY' };
      const key = `${tabId}:${msg.viewportId}`;
      if (msg.type === 'vg/local-analysis-cancel') {
        const job = localJobs.get(key);
        if (job && job.jobId === msg.jobId) job.cancelled = true;
        await b.tabs.sendMessage(tabId, { type: 'vg/local-analysis-abort', jobId: msg.jobId }, { frameId }).catch(() => {});
        return { ok: true };
      }
      if (!b.scripting || localJobs.has(key)) return { ok: false, code: 'PREVIEW_NOT_READY' };
      const job = { jobId: msg.jobId, cancelled: false };
      localJobs.set(key, job);
      try {
        const ready = await b.tabs.sendMessage(tabId, { type: 'vg/local-analysis-ping' }, { frameId }).catch(() => null) as { ok?: boolean } | null;
        if (!ready?.ok) await b.scripting.executeScript({ target: { tabId, frameIds: [frameId] }, files: ['content/local-analysis.js'] });
        if (job.cancelled) return { ok: false, code: 'CANCELLED' };
        return await b.tabs.sendMessage(tabId, { type: 'vg/local-analysis-collect', jobId: msg.jobId, request: msg.request }, { frameId }) ?? { ok: false, code: 'PREVIEW_NOT_READY' };
      } catch { return { ok: false, code: 'PREVIEW_NOT_READY' }; }
      finally { if (localJobs.get(key) === job) localJobs.delete(key); }
    }
    if (msg.type === 'vg/scan-run') {
      const reached = await route(tabId, Array.isArray(msg.target) ? msg.target : 'all', { type: 'vg/agent-scan', scanId: msg.scanId, touchViewportIds: msg.touchViewportIds });
      return { ok: true, reached };
    }
    if (msg.type === 'vg/hard-reload') {
      await b.tabs.reload(tabId, { bypassCache: true }); return { ok: true };
    }
    if (msg.type === 'vg/capture') {
      const tab = await b.tabs.get(tabId).catch(() => null);
      const overlay = overlayTabOf(sender) === tabId;
      const inactive = { ok: false, error: 'Keep the ViewGrid tab active during capture.' };
      if (!tab?.active || typeof tab.windowId !== 'number' || (!overlay && !isWorkspaceUrl(tab.url, workspaceUrl))) return inactive;
      const opts = msg.format === 'jpeg' ? { format: 'jpeg', quality: 92 } : { format: 'png' };
      let switched = false;
      const onActivated = (info: { tabId: number; windowId: number }) => {
        if (info.windowId === tab.windowId && info.tabId !== tabId) switched = true;
      };
      b.tabs.onActivated?.addListener(onActivated);
      try {
        const dataUrl = await b.tabs.captureVisibleTab!(tab.windowId, opts);
        const current = await b.tabs.get(tabId).catch(() => null);
        if (switched || !current?.active || current.windowId !== tab.windowId || current.url !== tab.url || (overlay && overlayTabOf(sender) !== tabId)) return inactive;
        return { ok: true, dataUrl };
      } catch (e) { return { ok: false, error: (e as Error).message }; }
      finally { b.tabs.onActivated?.removeListener(onActivated); }
    }
    return { ok: false, error: 'Unknown request' };
  })();
});

/**
 * Overlay sync participants: the page itself (top frame, "page") and the device frame ("device"),
 * which must be a child of the verified overlay page and therefore a grandchild of the top frame.
 */
async function overlayAgentHello(msg: any, sender: any) {
  const id = sender.tab.id as number, frame = sender.frameId;
  const registration = overlayFrames.get(id);
  if (typeof frame !== 'number' || !registration || !b.scripting) return { ok: false };
  if (msg.viewportId === OVERLAY_PAGE_VIEWPORT) {
    // The page joins as soon as its overlay is being mounted; it may precede the overlay page's hello.
    if (frame !== 0) return { ok: false };
  } else if (msg.viewportId === OVERLAY_DEVICE_VIEWPORT) {
    if (frame <= 0 || registration.frameId === undefined) return { ok: false };
    const evidence = await b.scripting.executeScript({
      target: { tabId: id, frameIds: [frame] },
      func: () => ({
        nested: window.parent !== window.top && window.parent.parent === window.top,
        parentOrigin: (location as Location & { ancestorOrigins?: DOMStringList }).ancestorOrigins?.[0] ?? null,
      }),
    }).catch(() => null) as Array<{ result?: { nested?: boolean; parentOrigin?: string | null }; documentId?: string }> | null;
    const result = evidence?.[0]?.result;
    if (!result?.nested || (result.parentOrigin !== null && result.parentOrigin !== extensionOrigin)) return { ok: false };
    if (sender.documentId && evidence?.[0]?.documentId && sender.documentId !== evidence[0].documentId) return { ok: false };
  } else return { ok: false };
  const key = `${id}:${msg.viewportId}`;
  agentDocuments.set(key, sender.documentId ?? '');
  try { agentOrigins.set(key, new URL(sender.url).origin); } catch { return { ok: false }; }
  if (!agents.has(id)) agents.set(id, new Map());
  agents.get(id)!.set(String(msg.viewportId), frame);
  await persist(); return { ok: true, frameId: frame };
}

async function openWorkspace(url?: string) {
  const tab = await b.tabs.create({ url: workspaceUrl + (url ? `?url=${encodeURIComponent(url)}` : ''), active: true });
  if (tab.id !== undefined) { workspaceTabs.add(tab.id); await syncRules(); }
}
/** Turns the device on the page on or off from the keyboard shortcut or the page's context menu. */
async function toggleOverlay(tabId: number | undefined) {
  if (typeof tabId !== 'number') return;
  await hydrate();
  await setOverlay(tabId, { open: !overlays.get(tabId)?.open });
}

/** Opens a site in an ordinary tab with the device already on the page (from the workspace). */
async function openOverlayTab(url: string) {
  const tab = await b.tabs.create({ url, active: true });
  if (tab.id === undefined) return { ok: false };
  // The content agent mounts it once the page has loaded (followOverlayTab).
  overlays.set(tab.id, { ...restoreOverlayState(null), open: true, url });
  await persist();
  return { ok: true, tabId: tab.id };
}

b.commands?.onCommand.addListener(command => {
  if (command === 'toggle-device-overlay') void b.tabs.query({ active: true, currentWindow: true }).then(tabs => toggleOverlay(tabs[0]?.id));
});
// "NEW" on the toolbar icon after an install or update, until the popup has been opened once.
b.runtime.onInstalled?.addListener(details => {
  if (details.reason !== 'install' && details.reason !== 'update') return;
  void b.action?.setBadgeBackgroundColor({ color: '#00ddb1' }).catch(() => {});
  void b.action?.setBadgeText({ text: 'NEW' }).catch(() => {});
});
if (b.menus) {
  const setup = async () => {
    await b.menus!.removeAll();
    b.menus!.create({ id: 'vg-device-overlay', title: b.i18n.getMessage('menuDeviceOverlay'), contexts: ['page'] });
    b.menus!.create({ id: 'vg-open-page', title: b.i18n.getMessage('menuOpenPage'), contexts: ['page'] });
    b.menus!.create({ id: 'vg-open-link', title: b.i18n.getMessage('menuOpenLink'), contexts: ['link'] });
  };
  b.runtime.onInstalled?.addListener(() => { void setup(); });
  b.menus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'vg-device-overlay') { void toggleOverlay(tab?.id); return; }
    void openWorkspace(safeHttpUrl(info.linkUrl) ? info.linkUrl : safeHttpUrl(tab?.url) ? tab.url : undefined);
  });
}
