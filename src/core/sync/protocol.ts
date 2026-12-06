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

type AnchorWin = Pick<Window, 'scrollY' | 'getComputedStyle'> & { document: Document };

/**
 * Section blocks in document order: the children of the deepest wrapper that holds nearly the
 * whole page (body > main > ...). Responsive layouts keep the same DOM, so the same blocks are
 * found in every viewport even when page heights differ a lot. Fixed/sticky layers and hidden
 * elements are skipped. Long flat lists (feeds) return no blocks, so scrolling stays cheap and
 * falls back to ratio sync.
 */
const MAX_BLOCKS = 200;
function sectionBlocks(win: AnchorWin): Element[] {
  const doc = win.document;
  const visible = (el: Element) => {
    const pos = win.getComputedStyle(el).position;
    return pos !== 'fixed' && pos !== 'sticky' && el.getBoundingClientRect().height > 0;
  };
  let container: Element | null = doc.body;
  for (let depth = 0; container && depth < 12; depth++) {
    if (container.children.length > MAX_BLOCKS) return [];
    const height: number = container.getBoundingClientRect().height;
    const kids: Element[] = Array.from(container.children).filter(visible);
    const big: Element | undefined = kids.find((k) => k.getBoundingClientRect().height >= height * 0.9);
    // stop above a leaf: its parent's children are the blocks
    if (!big || big.children.length === 0) break;
    container = big;
  }
  return container && container.children.length <= MAX_BLOCKS ? Array.from(container.children).filter(visible) : [];
}

const docTop = (win: AnchorWin, el: Element) => el.getBoundingClientRect().top + win.scrollY;

/**
 * Where the reading position sits between two section blocks. The reading position is
 * `yRatio` of the document height (viewport top at the page top, viewport bottom at the page
 * end), so the page top and end always map to each other. The result is continuous: crossing
 * a block edge never moves another viewport.
 */
export function scrollAnchor(win: AnchorWin, yRatio: number): { anchor: string; anchorEnd: string; anchorProgress: number } | null {
  const height = win.document.documentElement.scrollHeight;
  if (height <= 0) return null;
  const y = Math.min(1, Math.max(0, yRatio)) * height;
  const blocks = sectionBlocks(win).map((el) => ({ el, top: docTop(win, el) }));
  let start = 0;
  let startEl: Element | null = null;
  let end = height;
  let endEl: Element | null = null;
  for (const b of blocks) {
    if (b.top <= y && b.top >= start) { start = b.top; startEl = b.el; }
    else if (b.top > y && b.top < end) { end = b.top; endEl = b.el; }
  }
  const anchor = startEl ? fullSelectorPath(startEl) : '';
  const anchorEnd = endEl ? fullSelectorPath(endEl) : '';
  return { anchor, anchorEnd, anchorProgress: end > start ? (y - start) / (end - start) : 0 };
}

/**
 * Apply a scroll envelope: section-anchored when both edge blocks exist here, otherwise
 * ratio-based. An empty anchor means the page top, an empty anchorEnd the page end.
 */
export function applyScrollSync(win: AnchorWin & Pick<Window, 'scrollTo'>, payload: Record<string, unknown>): void {
  const doc = win.document;
  const root = doc.documentElement;
  const maxY = Math.max(0, root.scrollHeight - root.clientHeight);
  const height = root.scrollHeight;
  const progress = Number(payload.anchorProgress);
  const edge = (key: 'anchor' | 'anchorEnd', fallback: number): number | null => {
    const sel = payload[key];
    if (sel === '') return fallback;
    if (typeof sel !== 'string' || sel.length > 2000) return null;
    let el: Element | null = null;
    try { el = doc.querySelector(sel); } catch { el = null; } // a malformed selector falls back to ratios
    return el && el.getBoundingClientRect().height > 0 ? docTop(win, el) : null;
  };
  if (Number.isFinite(progress) && height > 0) {
    const start = edge('anchor', 0);
    const end = edge('anchorEnd', height);
    if (start !== null && end !== null && end >= start) {
      const y = start + Math.min(1, Math.max(0, progress)) * (end - start);
      const maxX = Math.max(0, root.scrollWidth - root.clientWidth);
      win.scrollTo({ left: Math.round((Number(payload.xRatio) || 0) * maxX), top: Math.round(Math.min(1, y / height) * maxY), behavior: 'instant' });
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
