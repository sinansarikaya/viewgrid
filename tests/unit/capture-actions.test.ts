import { describe, expect, it, vi } from 'vitest';
import { dismissCapture, getPendingCapture, offerCapture, subscribeCapture } from '../../src/ui/workspace/capture-actions';

const blob = (text: string) => new Blob([text], { type: 'image/png' });

describe('pending capture', () => {
  it('holds the latest offered capture until it is dismissed', () => {
    offerCapture(blob('first'), 'first.png');
    offerCapture(blob('second'), 'second.png');
    expect(getPendingCapture()?.filename).toBe('second.png');
    dismissCapture();
    expect(getPendingCapture()).toBeNull();
  });

  it('notifies subscribers on offer and dismiss, and stops after unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeCapture(listener);
    offerCapture(blob('a'), 'a.png');
    dismissCapture();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    offerCapture(blob('b'), 'b.png');
    expect(listener).toHaveBeenCalledTimes(2);
    dismissCapture();
  });

  it('does not notify when there is nothing to dismiss', () => {
    dismissCapture();
    const listener = vi.fn();
    const unsubscribe = subscribeCapture(listener);
    dismissCapture();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });
});
