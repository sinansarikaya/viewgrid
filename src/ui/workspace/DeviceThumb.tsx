import React from 'react';
import type { DeviceProfile } from '../../core/types';
import s from './DeviceThumb.module.css';

const MAX_HEIGHT = 44;

/**
 * Silhouette drawn from the device's own proportions, so the thumbnail shows the shape of the
 * preset rather than a brand image. Phones and watches are rounded bodies, tablets are flatter,
 * laptops and desktops get a screen and a base.
 */
export function DeviceThumb({ device }: { device: DeviceProfile }) {
  const ratio = device.width / device.height;
  // Fit the longer side into MAX_HEIGHT so every thumbnail has the same visual weight.
  const width = ratio >= 1 ? MAX_HEIGHT : Math.max(12, Math.round(MAX_HEIGHT * ratio));
  const height = ratio >= 1 ? Math.max(12, Math.round(MAX_HEIGHT / ratio)) : MAX_HEIGHT;
  const viewWidth = 100;
  const viewHeight = Math.round(100 / ratio);
  const category = device.category;
  const body = category === 'watch' ? 22 : category === 'phone' ? 8 : 6;

  return (
    <svg
      className={s.thumb}
      width={width}
      height={height}
      viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
      data-device-thumb=""
    >
      <rect className={s.body} x="0" y="0" width={viewWidth} height={viewHeight} rx={body} />
      <rect className={s.screen} x="6" y="6" width={viewWidth - 12} height={viewHeight - 12} rx={Math.max(2, body - 4)} />
      {category === 'phone' && <rect className={s.notch} x={viewWidth / 2 - 9} y="9" width="18" height="4" rx="2" />}
    </svg>
  );
}
