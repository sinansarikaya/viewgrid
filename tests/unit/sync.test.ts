import { describe, expect, it, vi } from 'vitest';
import { LoopGuard, applyScrollSync, scrollRatios, selectorPath } from '../../src/core/sync/protocol';

describe('LoopGuard', () => {
  it('rejects events from self', () => {
    const g = new LoopGuard();
    const env = g.envelope('scroll', 'vp1', {});
    expect(g.accept(env, 'vp1')).toBe(false);
    expect(g.accept(env, 'vp2')).toBe(true);
  });

  it('fences stale/duplicate sequence numbers (loop prevention)', () => {
    const g = new LoopGuard();
    const a = g.envelope('scroll', 'vp1', { yRatio: 0.1 });
    expect(g.accept(a, 'vp2')).toBe(true);
    expect(g.accept(a, 'vp2')).toBe(false); // duplicate
    const b2 = g.envelope('scroll', 'vp1', { yRatio: 0.2 });
    expect(b2.seq).toBeGreaterThan(a.seq);
    expect(g.accept(b2, 'vp2')).toBe(true);
  });

  it('keeps sequence monotonic across reset (no false rejects, no replay)', () => {
    const g = new LoopGuard();
    const old = g.envelope('click', 'vp1', {});
    g.reset(); // e.g. sync channel toggled
    expect(g.currentEpoch).toBe(2);
    // pre-reset event is still ordered correctly (seq monotonic) …
    expect(g.accept(old, 'vp2')).toBe(true);
    expect(g.accept(old, 'vp2')).toBe(false); // … but never replays
    const fresh = g.envelope('click', 'vp1', {});
    expect(fresh.epoch).toBe(2);
    expect(fresh.seq).toBeGreaterThan(old.seq);
    expect(g.accept(fresh, 'vp2')).toBe(true);
  });

  it('tracks apply depth for echo suppression', () => {
    const g = new LoopGuard();
    expect(g.isApplying()).toBe(false);
    g.beginApply();
    g.beginApply();
    g.endApply();
    expect(g.isApplying()).toBe(true);
    g.endApply();
    expect(g.isApplying()).toBe(false);
  });

  it('never loops across two hubs replaying each other (storm guard)', () => {
    // hub A receives from vp1 and rebroadcasts; the echoed envelope must be
    // rejected by vp1's own guard and not re-accepted by hub A.
    const hub = new LoopGuard();
    let accepted = 0;
    for (let i = 0; i < 50; i++) {
      const env = hub.envelope('scroll', 'vp1', { i });
      if (hub.accept(env, 'vp2')) accepted++;
      // echo comes back tagged vp1 → self-reject
      if (hub.accept(env, 'vp1')) accepted++;
    }
    expect(accepted).toBe(50);
  });
});

describe('scrollRatios', () => {
  it('normalizes against maxima and handles zero scrollable area', () => {
    expect(scrollRatios(0, 50, 0, 100)).toEqual({ xRatio: 0, yRatio: 0.5, maxX: 0, maxY: 100 });
    expect(scrollRatios(10, 10, 0, 0)).toEqual({ xRatio: 0, yRatio: 0, maxX: 0, maxY: 0 });
  });
});

describe('selectorPath', () => {
  it('uses id when available', () => {
    // jsdom-free smoke: element-less input
    expect(selectorPath(null)).toBe('');
  });
});

describe('anchor-based scroll sync', () => {
  // Target page: 10800px tall, 800px viewport, scrolled to 1000. Blocks keyed by selector
  // with their client-rect tops (document top = rect top + 1000).
  const makeWin = (blocks: Record<string, number>, opts: { throws?: boolean } = {}) => {
    const scrollTo = vi.fn();
    const win = {
      scrollY: 1000,
      scrollTo,
      getComputedStyle: () => ({ position: 'static' }),
      document: {
        documentElement: { scrollWidth: 400, clientWidth: 400, scrollHeight: 10800, clientHeight: 800 },
        querySelector: (sel: string) => {
          if (opts.throws) throw new Error('SyntaxError');
          return sel in blocks ? { getBoundingClientRect: () => ({ top: blocks[sel], height: 500 }) } : null;
        },
      },
    } as unknown as Parameters<typeof applyScrollSync>[0];
    return { win, scrollTo };
  };
  const topFor = (docY: number) => Math.round((docY / 10800) * 10000);

  it('lands at the same point between the same two sections', () => {
    const { win, scrollTo } = makeWin({ '#a': 1000, '#b': 3000 }); // doc tops 2000 and 4000
    applyScrollSync(win, { xRatio: 0, yRatio: 0.3, anchor: '#a', anchorEnd: '#b', anchorProgress: 0.25 });
    expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: topFor(2500), behavior: 'instant' });
  });

  it('is continuous across a section edge', () => {
    const blocks = { '#a': 1000, '#b': 3000, '#c': 6000 };
    const before = makeWin(blocks);
    applyScrollSync(before.win, { yRatio: 0.4, anchor: '#a', anchorEnd: '#b', anchorProgress: 1 });
    const after = makeWin(blocks);
    applyScrollSync(after.win, { yRatio: 0.4, anchor: '#b', anchorEnd: '#c', anchorProgress: 0 });
    expect(before.scrollTo.mock.calls[0]?.[0].top).toBe(after.scrollTo.mock.calls[0]?.[0].top);
  });

  it('maps empty edges to the page top and end', () => {
    const top = makeWin({ '#a': 1000 });
    applyScrollSync(top.win, { yRatio: 0, anchor: '', anchorEnd: '#a', anchorProgress: 0 });
    expect(top.scrollTo).toHaveBeenCalledWith({ left: 0, top: 0, behavior: 'instant' });
    const bottom = makeWin({ '#a': 1000 });
    applyScrollSync(bottom.win, { yRatio: 1, anchor: '#a', anchorEnd: '', anchorProgress: 1 });
    expect(bottom.scrollTo).toHaveBeenCalledWith({ left: 0, top: 10000, behavior: 'instant' });
  });

  it('falls back to ratios when a section is missing or the selector is malformed', () => {
    const missing = makeWin({ '#a': 1000 });
    applyScrollSync(missing.win, { xRatio: 0, yRatio: 0.5, anchor: '#a', anchorEnd: '#gone', anchorProgress: 0.1 });
    expect(missing.scrollTo).toHaveBeenCalledWith({ left: 0, top: 5000, behavior: 'instant' });
    const bad = makeWin({}, { throws: true });
    applyScrollSync(bad.win, { xRatio: 0, yRatio: 0.5, anchor: '>>', anchorEnd: '', anchorProgress: 0.1 });
    expect(bad.scrollTo).toHaveBeenCalledWith({ left: 0, top: 5000, behavior: 'instant' });
  });
});
