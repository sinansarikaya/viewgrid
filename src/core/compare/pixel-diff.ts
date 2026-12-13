/** Per-channel tolerance (0–255) below which two pixels count as equal, so anti-aliasing noise is ignored. */
export const PIXEL_DIFF_DEFAULT_TOLERANCE = 16;

export interface PixelDiffResult {
  width: number;
  height: number;
  /** RGBA bytes: unchanged pixels are a faded copy of A, changed pixels are solid red. */
  rgba: Uint8ClampedArray;
  changedPixels: number;
  totalPixels: number;
  /** Changed share in the 0–100 range, rounded to two decimals. */
  changedPercent: number;
}

/**
 * Compares two RGBA buffers of identical dimensions. Alpha is ignored; each colour channel is compared
 * against the tolerance. Returns a diff image so the result can be inspected, not only counted.
 */
export function comparePixels(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = PIXEL_DIFF_DEFAULT_TOLERANCE,
): PixelDiffResult {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new RangeError('Image dimensions must be positive integers');
  }
  const totalPixels = width * height;
  if (a.length !== totalPixels * 4 || b.length !== totalPixels * 4) {
    throw new RangeError('Pixel buffers do not match the image dimensions');
  }
  const rgba = new Uint8ClampedArray(totalPixels * 4);
  let changedPixels = 0;
  for (let i = 0; i < totalPixels; i++) {
    const o = i * 4;
    const changed =
      Math.abs(a[o]! - b[o]!) > tolerance ||
      Math.abs(a[o + 1]! - b[o + 1]!) > tolerance ||
      Math.abs(a[o + 2]! - b[o + 2]!) > tolerance;
    if (changed) {
      changedPixels++;
      rgba[o] = 220;
      rgba[o + 1] = 38;
      rgba[o + 2] = 38;
      rgba[o + 3] = 255;
    } else {
      rgba[o] = a[o]!;
      rgba[o + 1] = a[o + 1]!;
      rgba[o + 2] = a[o + 2]!;
      rgba[o + 3] = 64;
    }
  }
  const changedPercent = Math.round((changedPixels / totalPixels) * 10000) / 100;
  return { width, height, rgba, changedPixels, totalPixels, changedPercent };
}
