/**
 * Chromium allows at most two captureVisibleTab calls per second per window. A gate runs
 * capture tasks one after another and keeps at least `minGapMs` between their starts.
 */
export function createCaptureGate(minGapMs: number, now: () => number = () => performance.now(), sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))) {
  let last = -Infinity;
  let chain: Promise<unknown> = Promise.resolve();
  return function run<T>(task: () => Promise<T>): Promise<T> {
    const next = chain.then(async () => {
      const wait = last + minGapMs - now();
      if (wait > 0) await sleep(wait);
      last = now();
      return task();
    });
    chain = next.catch(() => undefined);
    return next;
  };
}
