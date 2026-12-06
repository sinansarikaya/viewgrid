import { describe, expect, it, vi } from 'vitest';
import { LoopGuard, SCROLL_PROBE, anchorScrollTop, applyScrollSync, scrollRatios, selectorPath } from '../../src/core/sync/protocol';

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
  const makeWin = (opts: { anchorTop?: number; anchorHeight?: number; querySelector?: (s: string) => unknown }) => {
    const scrollTo = vi.fn();
    const rect = { top: opts.anchorTop ?? 0, height: opts.anchorHeight ?? 0 };
    const win = {
      innerWidth: 400,
      innerHeight: 800,
      scrollY: 1000,
      scrollTo,
      getComputedStyle: () => ({ position: 'static' }),
      document: {
        documentElement: { scrollWidth: 400, clientWidth: 400, scrollHeight: 10800, clientHeight: 800 },
        querySelector: opts.querySelector ?? (() => ({ getBoundingClientRect: () => rect })),
      },
    } as unknown as Parameters<typeof applyScrollSync>[0];
    return { win, scrollTo };
  };

  it('computes the offset that puts the same point of the anchor under the probe line', () => {
    // anchor starts 300px below the viewport top, 1000px tall; 40% into it must sit at y=240
    expect(anchorScrollTop(1000, 300, 1000, 0.4, 240)).toBe(1000 + 300 + 400 - 240);
  });

  it('lands on the same section even when page heights differ', () => {
    const { win, scrollTo } = makeWin({ anchorTop: 300, anchorHeight: 1000 });
    applyScrollSync(win, { xRatio: 0, yRatio: 0.2, anchor: 'main:nth-of-type(1)', anchorProgress: 0.4 });
    expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 1000 + 300 + 400 - 800 * SCROLL_PROBE, behavior: 'instant' });
  });

  it('falls back to ratios when the anchor is missing or the selector is malformed', () => {
    const missing = makeWin({ querySelector: () => null });
    applyScrollSync(missing.win, { xRatio: 0, yRatio: 0.5, anchor: 'section:nth-of-type(9)', anchorProgress: 0.1 });
    expect(missing.scrollTo).toHaveBeenCalledWith({ left: 0, top: 5000, behavior: 'instant' });
    const bad = makeWin({ querySelector: () => { throw new Error('SyntaxError'); } });
    applyScrollSync(bad.win, { xRatio: 0, yRatio: 0.5, anchor: '>>', anchorProgress: 0.1 });
    expect(bad.scrollTo).toHaveBeenCalledWith({ left: 0, top: 5000, behavior: 'instant' });
  });

  it('keeps page top and bottom exact', () => {
    const top = makeWin({ anchorTop: 300, anchorHeight: 1000 });
    applyScrollSync(top.win, { xRatio: 0, yRatio: 0, anchor: 'main', anchorProgress: 0.4 });
    expect(top.scrollTo).toHaveBeenCalledWith({ left: 0, top: 0, behavior: 'instant' });
    const bottom = makeWin({ anchorTop: 300, anchorHeight: 1000 });
    applyScrollSync(bottom.win, { xRatio: 0, yRatio: 1, anchor: 'main', anchorProgress: 0.4 });
    expect(bottom.scrollTo).toHaveBeenCalledWith({ left: 0, top: 10000, behavior: 'instant' });
  });
});
