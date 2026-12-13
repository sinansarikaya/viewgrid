import { describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => {
  const rules = vi.fn(async (..._args: any[]) => {}), dynamic = vi.fn(async (..._args: any[]) => {});
  const listeners: { message?: (msg: any, sender: any) => any; updated?: (...args: any[]) => any; removed?: (id: number) => any } = {};
  const activationListeners = new Set<(info: { tabId: number; windowId: number }) => void>();
  const capture = vi.fn(async (..._args: unknown[]) => 'data:image/png;base64,fixture');
  const saved: {agentFrames?: unknown[]} = {};
  const tabs = [{ id: 42, url: 'chrome-extension://ours/workspace.html', active: true, windowId: 1 }, { id: 99, url: 'https://ordinary.test/workspace.html', active: true, windowId: 1 }];
  return { saved, sent: vi.fn(async (..._args: any[]) => ({})), execute: vi.fn(async (..._args: any[]): Promise<Array<{ result: unknown; documentId: string }>> => [{result:true,documentId:"direct-document"}]), rules, dynamic, listeners, activationListeners, capture, tabs, removeWorkers: vi.fn(async (..._args: any[]) => {}), reload: vi.fn(async (..._args: any[]) => {}) };
});
vi.mock('../../src/platform/browser', () => ({ b: {
  runtime: { id: 'ours', sendMessage: async () => undefined, getURL: (p: string) => `chrome-extension://ours/${p}`, onMessage: { addListener: (fn: any) => { mock.listeners.message = fn; } } },
  tabs: {
    query: async () => mock.tabs,
    get: async (id: number) => mock.tabs.find(t => t.id === id),
    reload: mock.reload,
    sendMessage: mock.sent,
    captureVisibleTab: mock.capture,
    onActivated: { addListener: mock.activationListeners.add.bind(mock.activationListeners), removeListener: mock.activationListeners.delete.bind(mock.activationListeners) },
    onUpdated: { addListener: (fn: any) => { mock.listeners.updated = fn; } },
    onRemoved: { addListener: (fn: any) => { mock.listeners.removed = fn; } },
  },
  scripting: { executeScript: mock.execute },
  storage: { session: { get: async () => mock.saved, set: async (data: any) => { Object.assign(mock.saved,data); } } },
  browsingData: { removeServiceWorkers: mock.removeWorkers },
  declarativeNetRequest: { updateDynamicRules: mock.dynamic, updateSessionRules: mock.rules },
} }));
describe('actual background entrypoint', () => {
  it('removes legacy global rules and installs only verified workspace rules', async () => {
    await import('../../src/background/index');
    const result = await mock.listeners.message!({ type: 'vg/workspace-hello', tabId: 42 }, { url: mock.tabs[0]!.url });
    expect(result.ok).toBe(true);
    expect(mock.dynamic).toHaveBeenCalledWith({ removeRuleIds: [1001] });
    expect(mock.rules.mock.calls.at(-1)?.[0]).toMatchObject({ addRules: [{ condition: { tabIds: [42], resourceTypes: ['sub_frame'] } }] });
    expect(await mock.listeners.message!({ type: 'vg/workspace-hello', tabId: 99 }, { url: mock.tabs[1]!.url })).toMatchObject({ ok: false });
  });
  it('rejects nested registration and verifies frame/document identity', async () => {
    const sender={tab:{id:42},frameId:3,url:'https://fixture.test/',documentId:'direct-document'};
    expect(await mock.listeners.message!({type:'vg/agent-hello',viewportId:'phone'},sender)).toMatchObject({ok:true});
    mock.execute.mockResolvedValueOnce([{result:false,documentId:'nested-document'}]);
    expect(await mock.listeners.message!({type:'vg/agent-hello',viewportId:'phone'},{...sender,frameId:4,documentId:'nested-document'})).toMatchObject({ok:false});
    const workspace={url:mock.tabs[0]!.url};
    expect(await mock.listeners.message!({type:'vg/verify-agent',tabId:42,viewportId:'phone',frameId:3,documentId:'direct-document'},workspace)).toMatchObject({ok:true});
    expect(await mock.listeners.message!({type:'vg/verify-agent',tabId:42,viewportId:'phone',frameId:4,documentId:'nested-document'},workspace)).toMatchObject({ok:false});
  });
  it('retains same-origin sync metadata after a worker restart', async () => {
    const rows=mock.saved.agentFrames as any[];expect(rows.find(row=>row[1]==='phone')).toEqual([42,'phone',3,'https://fixture.test','direct-document']);
    rows.push([42,'peer',5,'https://fixture.test','peer-document'],[42,'foreign',6,'https://other.test','foreign-document']);
    vi.resetModules();await import('../../src/background/index');
    mock.sent.mockClear();
    const result=await mock.listeners.message!({type:'vg/sync-apply',tabId:42,env:{sourceViewportId:'phone',channel:'input',payload:{origin:'https://fixture.test',value:'public'}}},{url:mock.tabs[0]!.url});
    expect(result.ok).toBe(true);expect(mock.sent).toHaveBeenCalledTimes(1);expect(mock.sent.mock.calls[0]?.[2]).toEqual({frameId:5});
  });
  it('uses browser bypass-cache reload without a site data clearing API', async () => {
    const result = await mock.listeners.message!({ type: 'vg/hard-reload', tabId: 42 }, { url: mock.tabs[0]!.url });
    expect(result.ok).toBe(true); expect(mock.reload).toHaveBeenCalledWith(42, { bypassCache: true });
  });
  it('prepares only the selected origin and refuses page requests for data removal', async () => {
    mock.removeWorkers.mockClear();
    const reply = await mock.listeners.message!({ type: 'vg/prepare-preview', tabId: 42, url: 'https://castpost.app/en' }, { url: mock.tabs[0]!.url });
    expect(reply).toEqual({ ok: true });
    expect(mock.removeWorkers).toHaveBeenCalledWith({ origins: ['https://castpost.app'] });
    expect(mock.removeWorkers).toHaveBeenCalledTimes(1);
    expect(await mock.listeners.message!({ type: 'vg/prepare-preview', tabId: 42, url: 'https://other.test' }, { url: 'https://castpost.app/en', tab: { id: 42 }, frameId: 3 })).toMatchObject({ ok: false });
    expect(await mock.listeners.message!({ type: 'vg/prepare-preview', tabId: 42, url: 'file:///tmp/x' }, { url: mock.tabs[0]!.url })).toMatchObject({ ok: false });
    expect(mock.removeWorkers).toHaveBeenCalledTimes(1);
  });
  it('rejects content-script attempts at privileged workspace commands', async () => {
    expect(await mock.listeners.message!({ type: 'vg/hard-reload', tabId: 42 }, { url: 'https://fixture.test', tab: { id: 42 }, frameId: 3 })).toMatchObject({ ok: false });
  });

  it('discards the screenshot if focus leaves the workspace before capture completes', async () => {
    const workspace = { url: mock.tabs[0]!.url };
    const capture = () => mock.listeners.message!({ type: 'vg/capture', tabId: 42 }, workspace);
    expect(await capture()).toEqual({ ok: true, dataUrl: 'data:image/png;base64,fixture' });
    mock.capture.mockImplementationOnce(async () => {
      for (const notify of mock.activationListeners) {
        notify({ tabId: 99, windowId: 1 });
        notify({ tabId: 42, windowId: 1 });
      }
      return 'data:image/png;base64,switched-tab';
    });
    expect(await capture()).toEqual({ ok: false, error: 'Keep the ViewGrid tab active during capture.' });
    expect(mock.activationListeners.size).toBe(0);
  });

  it('detects full-page navigation and same-URL reload without looping remote followers', async () => {
    const workspace = { url: mock.tabs[0]!.url };
    await mock.listeners.message!({ type: 'vg/workspace-reset-nav', tabId: 42 }, workspace);
    const vp1 = { tab: { id: 42 }, frameId: 3, url: 'https://fixture.test/login', documentId: 'direct-document' };
    const vp2 = { tab: { id: 42 }, frameId: 5, url: 'https://fixture.test/login', documentId: 'direct-document' };
    expect(await mock.listeners.message!({ type: 'vg/agent-hello', viewportId: 'phone', docToken: 'doc-1' }, vp1)).not.toHaveProperty('navigationEvent');
    expect(await mock.listeners.message!({ type: 'vg/agent-hello', viewportId: 'peer', docToken: 'peer-1' }, vp2)).not.toHaveProperty('navigationEvent');
    // Duplicate pageshow hello for the same document does not re-emit.
    expect(await mock.listeners.message!({ type: 'vg/agent-hello', viewportId: 'phone', docToken: 'doc-1' }, vp1)).not.toHaveProperty('navigationEvent');
    // Full-page login redirect in vp1 reports 'nav'.
    expect(await mock.listeners.message!({ type: 'vg/agent-hello', viewportId: 'phone', docToken: 'doc-2' }, { ...vp1, url: 'https://fixture.test/dashboard' })).toMatchObject({ ok: true, navigationEvent: 'nav' });
    // Relaying nav to peer marks peer as remote so its resulting hello does not loop.
    await mock.listeners.message!({ type: 'vg/sync-apply', tabId: 42, env: { sourceViewportId: 'phone', channel: 'nav', payload: { url: 'https://fixture.test/dashboard' } } }, workspace);
    expect(await mock.listeners.message!({ type: 'vg/agent-hello', viewportId: 'peer', docToken: 'peer-2' }, { ...vp2, url: 'https://fixture.test/dashboard' })).not.toHaveProperty('navigationEvent');
    // Same-URL document replacement in vp1 reports 'reload'.
    expect(await mock.listeners.message!({ type: 'vg/agent-hello', viewportId: 'phone', docToken: 'doc-3' }, { ...vp1, url: 'https://fixture.test/dashboard' })).toMatchObject({ ok: true, navigationEvent: 'reload' });
    // Workspace-initiated reset clears tracked nav state so reloads do not re-emit.
    await mock.listeners.message!({ type: 'vg/workspace-reset-nav', tabId: 42 }, workspace);
    expect(await mock.listeners.message!({ type: 'vg/agent-hello', viewportId: 'phone', docToken: 'doc-4' }, { ...vp1, url: 'https://fixture.test/dashboard' })).not.toHaveProperty('navigationEvent');
  });

  it('page overlay: only the popup opens it, the page may only move it, and the nonce binds one frame', async () => {
    const popup = { id: 'ours', url: 'chrome-extension://ours/popup.html' };
    const web = { id: 'ours', url: 'https://ordinary.test/workspace.html', tab: { id: 99 }, frameId: 0 };
    expect(await mock.listeners.message!({ type: 'vg/overlay-set', tabId: 99, patch: { open: true } }, { ...web, frameId: 2 })).toMatchObject({ ok: false });
    mock.sent.mockClear();
    expect(await mock.listeners.message!({ type: 'vg/overlay-set', tabId: 99, patch: { open: true } }, popup)).toMatchObject({ ok: true, state: { open: true } });
    const mount = mock.sent.mock.calls.find(call => (call[1] as any)?.type === 'vg/overlay-mount');
    expect(mount?.[2]).toEqual({ frameId: 0 });
    const nonce = (mount![1] as any).nonce as string;
    expect(mock.rules.mock.calls.at(-1)?.[0].addRules).toEqual(expect.arrayContaining([
      expect.objectContaining({ condition: { resourceTypes: ['sub_frame'], tabIds: [99], requestDomains: ['ordinary.test'] } }),
    ]));
    // The page's own content agent may move or close the overlay, nothing else.
    expect(await mock.listeners.message!({ type: 'vg/overlay-set', patch: { deviceId: 'pixel-8' } }, web)).toMatchObject({ ok: false, error: 'Not allowed' });
    expect(await mock.listeners.message!({ type: 'vg/overlay-set', patch: { position: { x: 5, y: 6 } } }, web)).toMatchObject({ ok: true, state: { position: { x: 5, y: 6 } } });
    expect(await mock.listeners.message!({ type: 'vg/overlay-set', tabId: 99, patch: { scale: 'big' } }, popup)).toMatchObject({ ok: false });
    // The overlay page must present the nonce; afterwards only that frame is trusted.
    const overlay = { id: 'ours', url: 'chrome-extension://ours/overlay.html', tab: { id: 99 } };
    expect(await mock.listeners.message!({ type: 'vg/overlay-hello', nonce: 'forged' }, { ...overlay, frameId: 7 })).toMatchObject({ ok: false });
    expect(await mock.listeners.message!({ type: 'vg/overlay-hello', nonce }, { ...overlay, frameId: 7 })).toMatchObject({ ok: true, tabId: 99 });
    expect(await mock.listeners.message!({ type: 'vg/overlay-hello', nonce }, { ...overlay, frameId: 8 })).toMatchObject({ ok: false });
    expect(await mock.listeners.message!({ type: 'vg/overlay-get' }, { ...overlay, frameId: 7 })).toMatchObject({ ok: true, tabId: 99 });
    expect(await mock.listeners.message!({ type: 'vg/overlay-get' }, { ...overlay, frameId: 8 })).toMatchObject({ ok: false });
    // The device frame joins sync only as a grandchild of the top frame.
    mock.execute.mockResolvedValueOnce([{ result: { nested: true, parentOrigin: 'chrome-extension://ours' }, documentId: 'device-doc' }]);
    expect(await mock.listeners.message!({ type: 'vg/agent-hello', viewportId: 'device' }, { tab: { id: 99 }, frameId: 9, url: 'https://ordinary.test/', documentId: 'device-doc' })).toMatchObject({ ok: true });
    mock.execute.mockResolvedValueOnce([{ result: { nested: true, parentOrigin: 'https://evil.test' }, documentId: 'evil-doc' }]);
    expect(await mock.listeners.message!({ type: 'vg/agent-hello', viewportId: 'device' }, { tab: { id: 99 }, frameId: 10, url: 'https://ordinary.test/', documentId: 'evil-doc' })).toMatchObject({ ok: false });
    expect(await mock.listeners.message!({ type: 'vg/agent-hello', viewportId: 'page' }, { tab: { id: 99 }, frameId: 3, url: 'https://ordinary.test/' })).toMatchObject({ ok: false });
    // Closing unmounts it in the page.
    mock.sent.mockClear();
    expect(await mock.listeners.message!({ type: 'vg/overlay-set', tabId: 99, patch: { open: false } }, popup)).toMatchObject({ ok: true, state: { open: false } });
    expect(mock.sent.mock.calls.some(call => (call[1] as any)?.type === 'vg/overlay-unmount')).toBe(true);
  });
});
