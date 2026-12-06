import type { SyncChannel, SyncEnvelope } from '../types';

/**
 * Loop-prevention + ordering (ARCHITECTURE §6.3).
 * Envelopes are accepted only if: from a different viewport, and a strictly-newer
 * per-(source, channel) sequence number. This makes echo storms impossible even
 * though guards live in different contexts (source agent, hub, applying agent) —
 * each context dedupes on the same globally-monotonic source sequence.
 * `epoch` is carried in the schema as fencing metadata (bumped on reset) and is
 * honored as `env.epoch >= lastSeenEpoch` so reset never resurrects older sessions.
 */
export class LoopGuard {
  constructor(private epoch = 1) {}
  private sourceEpoch = new Map<string, number>();
  private lastSeq = new Map<string, number>();
  private applyingDepth = 0;
  private seq = 0;

  get currentEpoch(): number {
    return this.epoch;
  }

  /** Source-side: mint an envelope. */
  envelope(channel: SyncChannel, sourceViewportId: string, payload: Record<string, unknown>): SyncEnvelope {
    this.seq += 1;
    return { channel, sourceViewportId, epoch: this.epoch, seq: this.seq, ts: Date.now(), payload };
  }

  /** Hub/actuator-side: true if this event should be applied/rebroadcast. */
  accept(env: SyncEnvelope, selfViewportId?: string): boolean {
    if (!env || typeof env.channel !== 'string') return false;
    if (selfViewportId && env.sourceViewportId === selfViewportId) return false;
    if (!Number.isFinite(env.epoch) || env.epoch < 1 || !Number.isSafeInteger(env.seq) || env.seq < 1) return false;
    const lastEpoch = this.sourceEpoch.get(env.sourceViewportId) ?? 0;
    if (env.epoch < lastEpoch) return false;
    if (env.epoch > lastEpoch) {
      this.sourceEpoch.set(env.sourceViewportId, env.epoch);
      for (const key of this.lastSeq.keys()) {
        if (key.startsWith(`${env.sourceViewportId}:`)) this.lastSeq.delete(key);
      }
    }
    const key = `${env.sourceViewportId}:${env.channel}`;
    if (env.seq <= (this.lastSeq.get(key) ?? 0)) return false;
    this.lastSeq.set(key, env.seq);
    return true;
  }

  /** Actuator-side: suppress echo from programmatic applies. */
  beginApply(): void {
    this.applyingDepth += 1;
  }
  endApply(): void {
    this.applyingDepth = Math.max(0, this.applyingDepth - 1);
  }
  isApplying(): boolean {
    return this.applyingDepth > 0;
  }

  /**
   * Call when a channel is toggled / viewports replaced. Sequence numbers stay
   * monotonic (never restart) so in-flight events can't collide with new ones;
   * the epoch bump tags post-reset sessions.
   */
  reset(): void {
    this.epoch += 1;
  }
}

/** Ratio-based scroll normalization (pages of different heights stay aligned). */
export function scrollRatios(scrollX: number, scrollY: number, maxX: number, maxY: number) {
  return {
    xRatio: maxX > 0 ? scrollX / maxX : 0,
    yRatio: maxY > 0 ? scrollY / maxY : 0,
    maxX,
    maxY,
  };
}

export function applyScrollRatios(
  win: { scrollTo(options: ScrollToOptions): void; document: Document },
  payload: Record<string, unknown>,
): void {
  const doc = win.document;
  const maxX = Math.max(0, doc.documentElement.scrollWidth - doc.documentElement.clientWidth);
  const maxY = Math.max(0, doc.documentElement.scrollHeight - doc.documentElement.clientHeight);
  const xRatio = Number(payload.xRatio) || 0;
  const yRatio = Number(payload.yRatio) || 0;
  win.scrollTo({ left: Math.round(xRatio * maxX), top: Math.round(yRatio * maxY), behavior: 'instant' });
}

/** Viewport fraction where the scroll anchor is probed (below most sticky headers). */
export const SCROLL_PROBE = 0.3;

/**
 * Scroll offset that puts `progress` (0..1) of an anchor element at `probeY` px from the
 * viewport top. rectTop/rectHeight are the anchor's current client rect.
 */
export function anchorScrollTop(scrollY: number, rectTop: number, rectHeight: number, progress: number, probeY: number): number {
  return scrollY + rectTop + progress * rectHeight - probeY;
}

const SECTION_TAGS = new Set(['SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'ASIDE', 'NAV']);

type AnchorWin = Pick<Window, 'innerWidth' | 'innerHeight' | 'getComputedStyle'> & { document: Document };

/**
 * Section-level element under the probe line, with how far the probe sits inside it.
 * Responsive layouts keep the same DOM, so the same section is found in every viewport even
 * when page heights differ a lot (a phone page is often 2-3x a desktop page). Fixed and
 * sticky layers (headers, chat widgets) are skipped.
 */
export function scrollAnchor(win: AnchorWin): { anchor: string; anchorProgress: number } | null {
  const doc = win.document;
  const probeY = win.innerHeight * SCROLL_PROBE;
  const pinned = (el: Element) => {
    for (let n: Element | null = el; n && n !== doc.body; n = n.parentElement) {
      const pos = win.getComputedStyle(n).position;
      if (pos === 'fixed' || pos === 'sticky') return true;
    }
    return false;
  };
  const hit = doc.elementsFromPoint(win.innerWidth / 2, probeY).find(el => el !== doc.documentElement && el !== doc.body && !pinned(el));
  if (!hit) return null;
  // Climb to a section-level block: a landmark/section or an element at least 60% of the
  // viewport tall, but never into the page-wide wrapper (that would degrade to ratio sync).
  const pageHeight = doc.documentElement.scrollHeight;
  let el: Element = hit;
  while (el.parentElement && el.parentElement !== doc.body) {
    const height = el.getBoundingClientRect().height;
    if (SECTION_TAGS.has(el.tagName) || height >= win.innerHeight * 0.6) break;
    if (el.parentElement.getBoundingClientRect().height >= pageHeight * 0.8) break;
    el = el.parentElement;
  }
  const rect = el.getBoundingClientRect();
  if (rect.height <= 0) return null;
  const anchor = fullSelectorPath(el);
  if (!anchor) return null;
  return { anchor, anchorProgress: Math.min(1, Math.max(0, (probeY - rect.top) / rect.height)) };
}

/**
 * Apply a scroll envelope: anchor-based when the same section exists here, otherwise
 * ratio-based. The top and bottom of the page always map to top and bottom.
 */
export function applyScrollSync(win: AnchorWin & Pick<Window, 'scrollTo' | 'scrollY'>, payload: Record<string, unknown>): void {
  const doc = win.document;
  const root = doc.documentElement;
  const maxY = Math.max(0, root.scrollHeight - root.clientHeight);
  const yRatio = Number(payload.yRatio) || 0;
  const anchor = typeof payload.anchor === 'string' && payload.anchor.length <= 2000 ? payload.anchor : '';
  const progress = Number(payload.anchorProgress);
  if (anchor && Number.isFinite(progress) && yRatio > 0.001 && yRatio < 0.999) {
    let el: Element | null = null;
    try { el = doc.querySelector(anchor); } catch { el = null; } // a malformed selector falls back to ratios
    const rect = el?.getBoundingClientRect();
    if (rect && rect.height > 0) {
      const top = anchorScrollTop(win.scrollY, rect.top, rect.height, Math.min(1, Math.max(0, progress)), win.innerHeight * SCROLL_PROBE);
      const maxX = Math.max(0, root.scrollWidth - root.clientWidth);
      win.scrollTo({ left: Math.round((Number(payload.xRatio) || 0) * maxX), top: Math.round(Math.min(maxY, Math.max(0, top))), behavior: 'instant' });
      return;
    }
  }
  applyScrollRatios(win, payload);
}

/** Unambiguous selector from the nearest unique id (or the root) down to the element. */
export function fullSelectorPath(el: Element | null): string {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node.nodeType === 1) {
    const doc = node.ownerDocument;
    if (node.id && doc.querySelectorAll(`#${CSS.escape(node.id)}`).length === 1) {
      parts.unshift(`#${CSS.escape(node.id)}`);
      break;
    }
    const parent: Element | null = node.parentElement;
    const tag = node.tagName.toLowerCase();
    if (!parent) {
      parts.unshift(tag);
      break;
    }
    const idx = Array.from(parent.children).filter((c) => c.tagName === node!.tagName).indexOf(node) + 1;
    parts.unshift(`${tag}:nth-of-type(${idx})`);
    node = parent;
  }
  return parts.join('>');
}

/** Robust-ish CSS selector path (id → nth-chain, max 6 levels). */
export function selectorPath(el: Element | null): string {
  if (!el) return '';
  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node.nodeType === 1 && parts.length < 6) {
    if (node.id) {
      parts.unshift(`#${CSS.escape(node.id)}`);
      break;
    }
    const parent: Element | null = node.parentElement;
    const tag = node.tagName.toLowerCase();
    if (!parent) {
      parts.unshift(tag);
      break;
    }
    const siblings = Array.from(parent.children).filter((c) => c.tagName === node!.tagName);
    const idx = siblings.indexOf(node) + 1;
    parts.unshift(siblings.length > 1 ? `${tag}:nth-of-type(${idx})` : tag);
    node = parent;
  }
  return parts.join('>');
}
