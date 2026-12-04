/**
 * Scroll offsets that cover a whole document, top to bottom, with one viewport per tile.
 * The last tile is aligned to the bottom edge, so it overlaps the previous one instead of leaving a gap.
 */
export function fullPageScrollSteps(scrollHeight: number, viewportHeight: number): number[] {
  if (!(viewportHeight > 0) || scrollHeight <= viewportHeight) return [0];
  const last = Math.round(scrollHeight - viewportHeight);
  const steps: number[] = [];
  for (let y = 0; y < last; y += viewportHeight) steps.push(Math.round(y));
  steps.push(last);
  return steps;
}
