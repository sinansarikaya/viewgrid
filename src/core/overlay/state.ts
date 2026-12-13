import { config, z } from 'zod';
import type { Orientation } from '../types';
import { safeHttpUrl } from '../security/framing';

// Extension service workers and content scripts forbid eval; keep zod on its interpreter path.
config({ jitless: true });

/** State of the single device shown on top of an ordinary page. One record per browser tab. */
export interface OverlayState {
  open: boolean;
  url: string;
  deviceId: string;
  orientation: Orientation;
  /** User-chosen display scale; the overlay may shrink further to fit the window. */
  scale: number;
  sync: boolean;
  emulateMobile: boolean;
  frame: boolean;
  /** Top-left corner in page CSS pixels; null places the device at the default corner. */
  position: { x: number; y: number } | null;
}

export const OVERLAY_SCALE_MIN = 0.3;
export const OVERLAY_SCALE_MAX = 1.5;
export const OVERLAY_DEFAULT_DEVICE = 'iphone-15-pro';
export const OVERLAY_DEVICE_VIEWPORT = 'device';
export const OVERLAY_PAGE_VIEWPORT = 'page';
const RULE_ID_START = 1100;
const MAX_OVERLAY_TABS = 50;
const RULES_PER_TAB = 2;

export function defaultOverlayState(): OverlayState {
  return {
    open: false,
    url: '',
    deviceId: OVERLAY_DEFAULT_DEVICE,
    orientation: 'portrait',
    scale: 0.8,
    sync: true,
    emulateMobile: true,
    frame: true,
    position: null,
  };
}

const coordinate = z.number().finite().min(-100_000).max(100_000);
const patchSchema = z
  .object({
    open: z.boolean(),
    url: z.string().max(4096).refine(safeHttpUrl),
    deviceId: z.string().regex(/^[\w:.-]{1,120}$/),
    orientation: z.enum(['portrait', 'landscape']),
    scale: z.number().finite(),
    sync: z.boolean(),
    emulateMobile: z.boolean(),
    frame: z.boolean(),
    position: z.object({ x: coordinate, y: coordinate }).nullable(),
  })
  .partial()
  .strict();

export type OverlayPatch = Partial<OverlayState>;

export function clampOverlayScale(value: number): number {
  return Math.round(Math.min(OVERLAY_SCALE_MAX, Math.max(OVERLAY_SCALE_MIN, value)) * 100) / 100;
}

/** Validates an untrusted patch. Returns null when any field is invalid so a bad message changes nothing. */
export function parseOverlayPatch(value: unknown): OverlayPatch | null {
  const parsed = patchSchema.safeParse(value);
  if (!parsed.success) return null;
  const patch: OverlayPatch = { ...parsed.data };
  if (patch.scale !== undefined) patch.scale = clampOverlayScale(patch.scale);
  if (patch.position) patch.position = { x: Math.round(patch.position.x), y: Math.round(patch.position.y) };
  return patch;
}

/** Restores a persisted record, falling back to defaults field by field. */
export function restoreOverlayState(value: unknown): OverlayState {
  const base = defaultOverlayState();
  if (!value || typeof value !== 'object') return base;
  const merged: OverlayState = { ...base };
  for (const [key, field] of Object.entries(value as Record<string, unknown>)) {
    const patch = parseOverlayPatch({ [key]: field });
    if (patch) Object.assign(merged, patch);
  }
  return merged;
}

/** Host used to scope framing exceptions; a leading "www." is dropped so subdomains of the site match. */
export function overlaySiteDomain(url: string): string | null {
  if (!safeHttpUrl(url)) return null;
  const host = new URL(url).hostname.toLowerCase();
  return host.startsWith('www.') ? host.slice(4) : host;
}

/**
 * Chromium framing exceptions for page overlays. Unlike workspace tabs, an overlay lives in an ordinary
 * tab, so the exception is limited to sub-frames of the overlaid site itself in that tab. Frames the page
 * embeds from other sites keep their X-Frame-Options and CSP.
 *
 * A site with a service worker serves the device frame through that worker. The worker's re-fetch of the
 * document carries no tab (a `TAB_ID_NONE` condition did not match in Chromium 1208) and keeps the original
 * initiator: this extension for the first load, the site itself for links followed inside the device.
 * For requests to the site from exactly those two initiators, only X-Frame-Options is removed. The header
 * decides nothing but whether a document may be framed, and another site that frames this one is a
 * different initiator, so it stays blocked. CSP is left alone, because dropping it there would weaken the
 * site in every tab; a CSP frame-ancestors policy delivered through a worker therefore still blocks.
 */
type HeaderOperation = { header: string; operation: 'set' | 'remove'; value?: string };
export interface OverlayRule {
  id: number;
  priority: number;
  action: { type: 'modifyHeaders'; requestHeaders?: HeaderOperation[]; responseHeaders: HeaderOperation[] };
  condition: { resourceTypes?: string[]; tabIds?: number[]; requestDomains: string[]; initiatorDomains?: string[] };
}

export function overlayFrameRules(entries: Array<{ tabId: number; url: string }>, extensionHost: string): OverlayRule[] {
  const rules: OverlayRule[] = [];
  let tabs = 0;
  for (const entry of entries) {
    if (tabs >= MAX_OVERLAY_TABS) break;
    const domain = overlaySiteDomain(entry.url);
    if (!domain || !Number.isInteger(entry.tabId) || entry.tabId < 0) continue;
    tabs += 1;
    rules.push({
      id: RULE_ID_START + rules.length,
      priority: 1,
      action: {
        type: 'modifyHeaders',
        requestHeaders: [
          { header: 'cache-control', operation: 'set', value: 'no-cache' },
          { header: 'pragma', operation: 'set', value: 'no-cache' },
        ],
        responseHeaders: [
          { header: 'x-frame-options', operation: 'remove' },
          { header: 'content-security-policy', operation: 'remove' },
          { header: 'content-security-policy-report-only', operation: 'remove' },
          { header: 'cache-control', operation: 'set', value: 'no-store' },
        ],
      },
      condition: { resourceTypes: ['sub_frame'], tabIds: [entry.tabId], requestDomains: [domain] },
    });
    rules.push({
      id: RULE_ID_START + rules.length,
      priority: 1,
      action: { type: 'modifyHeaders', responseHeaders: [{ header: 'x-frame-options', operation: 'remove' }] },
      condition: { requestDomains: [domain], initiatorDomains: [extensionHost, domain] },
    });
  }
  return rules;
}

/** Every rule id this module may have installed, so stale rules are always removed. */
export const OVERLAY_RULE_IDS = Array.from({ length: MAX_OVERLAY_TABS * RULES_PER_TAB }, (_, i) => RULE_ID_START + i);
