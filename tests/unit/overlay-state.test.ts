import { describe, expect, it } from 'vitest';
import {
  OVERLAY_RULE_IDS,
  OVERLAY_SCALE_MAX,
  OVERLAY_SCALE_MIN,
  defaultOverlayState,
  overlayFrameRules,
  overlaySiteDomain,
  parseOverlayPatch,
  restoreOverlayState,
} from '../../src/core/overlay/state';

describe('page overlay state', () => {
  it('accepts valid patches and clamps the display scale', () => {
    expect(parseOverlayPatch({ open: true, deviceId: 'pixel-8', orientation: 'landscape' })).toEqual({ open: true, deviceId: 'pixel-8', orientation: 'landscape' });
    expect(parseOverlayPatch({ scale: 9 })).toEqual({ scale: OVERLAY_SCALE_MAX });
    expect(parseOverlayPatch({ scale: 0 })).toEqual({ scale: OVERLAY_SCALE_MIN });
    expect(parseOverlayPatch({ position: { x: 10.6, y: -3.2 } })).toEqual({ position: { x: 11, y: -3 } });
    expect(parseOverlayPatch({ position: null })).toEqual({ position: null });
  });

  it('rejects the whole patch when any field is unknown or invalid', () => {
    expect(parseOverlayPatch({ open: true, injected: 1 })).toBeNull();
    expect(parseOverlayPatch({ url: 'javascript:alert(1)' })).toBeNull();
    expect(parseOverlayPatch({ deviceId: '../../etc' })).toBeNull();
    expect(parseOverlayPatch({ orientation: 'upside-down' })).toBeNull();
    expect(parseOverlayPatch({ scale: Number.NaN })).toBeNull();
    expect(parseOverlayPatch('open')).toBeNull();
  });

  it('restores persisted records field by field', () => {
    const restored = restoreOverlayState({ open: true, url: 'https://example.com/', scale: 'big', deviceId: 'pixel-8' });
    expect(restored).toEqual({ ...defaultOverlayState(), open: true, url: 'https://example.com/', deviceId: 'pixel-8' });
    expect(restoreOverlayState(null)).toEqual(defaultOverlayState());
  });
});

describe('page overlay framing rules', () => {
  it('drops www so subdomains of the visited site match, and ignores non-web URLs', () => {
    expect(overlaySiteDomain('https://www.example.com/a')).toBe('example.com');
    expect(overlaySiteDomain('http://127.0.0.1:5173/')).toBe('127.0.0.1');
    expect(overlaySiteDomain('chrome://settings')).toBeNull();
  });

  it('limits exceptions to the overlaid site in that tab', () => {
    const rules = overlayFrameRules([
      { tabId: 7, url: 'https://www.example.com/page' },
      { tabId: 8, url: 'about:blank' },
      { tabId: -1, url: 'https://example.org/' },
    ], 'abcdefghijklmnopabcdefghijklmnop');
    expect(rules).toHaveLength(2);
    expect(rules[0]!.condition).toEqual({ resourceTypes: ['sub_frame'], tabIds: [7], requestDomains: ['example.com'] });
    expect(rules[0]!.action.responseHeaders.map(h => h.header)).toContain('x-frame-options');
    // A worker re-fetch has no tab; only requests started by this extension or the site lose X-Frame-Options.
    expect(rules[1]!.condition).toEqual({ requestDomains: ['example.com'], initiatorDomains: ['abcdefghijklmnopabcdefghijklmnop', 'example.com'] });
    expect(rules[1]!.condition.resourceTypes).toBeUndefined();
    expect(rules[1]!.action.responseHeaders).toEqual([{ header: 'x-frame-options', operation: 'remove' }]);
    for (const rule of rules) expect(OVERLAY_RULE_IDS).toContain(rule.id);
    expect(new Set(rules.map(r => r.id)).size).toBe(2);
    expect(OVERLAY_RULE_IDS).not.toContain(1001);
  });
});
