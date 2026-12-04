import React, { useRef } from 'react';
import type { StageLayout } from '../../core/workspace/stage';
import { minimapGeometry, panForMinimapPoint, type MinimapRect } from '../../core/workspace/minimap';
import { useGeometryClass } from '../common/useGeometryClass';
import s from './Minimap.module.css';

const COPY = {
  en: { label: 'Board map', hint: 'Click or drag to move the view; arrow keys pan.' },
  tr: { label: 'Tuval haritası', hint: 'Görünümü taşımak için tıklayın ya da sürükleyin; ok tuşları kaydırır.' },
  no: { label: 'Tavlekart', hint: 'Klikk eller dra for å flytte visningen; piltastene panorerer.' },
};
const MAX = { width: 180, height: 110 };
const KEY_STEP = 80;

/** One positioned rectangle of the map; its geometry is a generated class, not an inline style. */
function MapRect({ rect, className }: { rect: MinimapRect; className?: string }) {
  const geometry = useGeometryClass({ '--vg-x': rect.x, '--vg-y': rect.y, '--vg-w': rect.width, '--vg-h': rect.height });
  return <span className={[className, geometry].filter(Boolean).join(" ")} aria-hidden="true" />;
}

export function Minimap({ layout, viewport, pan, language, onPan }: {
  layout: StageLayout;
  viewport: { width: number; height: number };
  pan: { x: number; y: number };
  language: 'tr' | 'en' | 'no';
  onPan: (pan: { x: number; y: number }) => void;
}) {
  const copy = COPY[language] ?? COPY.en;
  const geometry = minimapGeometry(layout, viewport, pan, MAX);
  const dragging = useRef(false);
  const surfaceGeometry = useGeometryClass({ '--vg-w': geometry?.width ?? 0, '--vg-h': geometry?.height ?? 0 });
  // While every device is in view the map would only cover the board.
  if (!geometry || (!geometry.overflow && !dragging.current)) return null;

  const panTo = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onPan(panForMinimapPoint(geometry, { x: e.clientX - box.left, y: e.clientY - box.top }, viewport));
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = { ArrowLeft: [KEY_STEP, 0], ArrowRight: [-KEY_STEP, 0], ArrowUp: [0, KEY_STEP], ArrowDown: [0, -KEY_STEP] };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    onPan({ x: pan.x + move[0], y: pan.y + move[1] });
  };

  return (
    <div className={s.minimap} data-minimap="">
      <div
        className={`${s.surface} ${surfaceGeometry}`}
        role="group"
        tabIndex={0}
        aria-label={copy.label}
        aria-describedby="vg-minimap-hint"
        onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); dragging.current = true; panTo(e); }}
        onPointerMove={(e) => { if (dragging.current) panTo(e); }}
        onPointerUp={(e) => { dragging.current = false; e.currentTarget.releasePointerCapture(e.pointerId); }}
        onPointerCancel={() => { dragging.current = false; }}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        {geometry.devices.map((device) => (
          <MapRect key={device.id} rect={device} className={s.device} />
        ))}
        <MapRect rect={geometry.view} className={s.view} />
      </div>
      <span id="vg-minimap-hint" className={s.hint}>{copy.hint}</span>
    </div>
  );
}
