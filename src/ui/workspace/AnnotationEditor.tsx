import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../common/Button';
import { captureFileName, downloadBlob } from './bridge';
import {
  ANNOTATION_TEXT_MAX,
  addAnnotation,
  annotationsToSvg,
  arrowHeadPoints,
  editAnnotationText,
  moveAnnotation,
  removeAnnotation,
  type Annotation,
} from '../../core/annotations/annotations';
import s from './AnnotationEditor.module.css';
import { TextInput } from '../common/TextInput';

type Tool = 'select' | 'text' | 'arrow' | 'rect';
type Point = { x: number; y: number };

/** Below this size in image pixels a drag is treated as an accidental click, not a shape. */
const MIN_SHAPE = 4;
const COLOR = '#d92d20';
const TEXT_COLOR = '#101828';

const LABELS: Record<string, Record<Tool | 'delete' | 'save' | 'download' | 'close' | 'addText' | 'textPlaceholder' | 'editText' | 'confirm' | 'cancel' | 'hint' | 'title', string>> = {
  en: { title: 'Screenshot annotations', select: 'Select', text: 'Text', arrow: 'Arrow', rect: 'Rectangle', delete: 'Delete', save: 'Save text', download: 'Download PNG', close: 'Close', addText: 'Add text', textPlaceholder: 'Annotation text', editText: 'Edit text', confirm: 'Add', cancel: 'Cancel', hint: 'Arrow keys move the selected item (Shift for 10 px). Delete removes it.' },
  tr: { title: 'Ekran görüntüsü işaretleri', select: 'Seç', text: 'Metin', arrow: 'Ok', rect: 'Dikdörtgen', delete: 'Sil', save: 'Metni kaydet', download: 'PNG indir', close: 'Kapat', addText: 'Metin ekle', textPlaceholder: 'İşaret metni', editText: 'Metni düzenle', confirm: 'Ekle', cancel: 'Vazgeç', hint: 'Ok tuşları seçili öğeyi taşır (Shift ile 10 px). Delete seçili öğeyi siler.' },
  no: { title: 'Merknader i skjermbildet', select: 'Velg', text: 'Tekst', arrow: 'Pil', rect: 'Rektangel', delete: 'Slett', save: 'Lagre tekst', download: 'Last ned PNG', close: 'Lukk', addText: 'Legg til tekst', textPlaceholder: 'Merknadstekst', editText: 'Rediger tekst', confirm: 'Legg til', cancel: 'Avbryt', hint: 'Piltastene flytter valgt element (Shift for 10 px). Delete sletter det.' },
};

interface AnnotationEditorProps {
  src: string;
  language: string;
  onClose: () => void;
}

export function AnnotationEditor({ src, language, onClose }: AnnotationEditorProps) {
  const L = LABELS[language] ?? LABELS.en!;
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [tool, setTool] = useState<Tool>('arrow');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Annotation | null>(null);
  const [drag, setDrag] = useState<{ id: string; last: Point } | null>(null);
  const [textAt, setTextAt] = useState<{ at: Point; value: string } | null>(null);
  const [editValue, setEditValue] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const nextId = useRef(0);

  useEffect(() => {
    dialogRef.current?.querySelector('button')?.focus();
  }, []);

  const onDialogKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), [tabindex="0"]',
    ));
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  };

  const id = () => `ann-${Date.now().toString(36)}-${(nextId.current++).toString(36)}`;

  const toImage = (clientX: number, clientY: number): Point => {
    const box = svgRef.current!.getBoundingClientRect();
    const scaleX = size!.width / box.width;
    const scaleY = size!.height / box.height;
    return { x: (clientX - box.left) * scaleX, y: (clientY - box.top) * scaleY };
  };

  const onBackgroundDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!size) return;
    const p = toImage(event.clientX, event.clientY);
    if (tool === 'text') {
      setTextAt({ at: p, value: '' });
      return;
    }
    setSelectedId(null);
    setEditValue(null);
    if (tool === 'arrow') setDraft({ id: id(), kind: 'arrow', from: p, to: p, color: COLOR });
    if (tool === 'rect') setDraft({ id: id(), kind: 'rect', at: p, width: 0, height: 0, color: COLOR });
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!size) return;
    const p = toImage(event.clientX, event.clientY);
    if (draft?.kind === 'arrow') setDraft({ ...draft, to: p });
    if (draft?.kind === 'rect') setDraft({ ...draft, width: p.x - draft.at.x, height: p.y - draft.at.y });
    if (drag) {
      const dx = p.x - drag.last.x;
      const dy = p.y - drag.last.y;
      setAnnotations((list) => moveAnnotation(list, drag.id, dx, dy, size));
      setDrag({ id: drag.id, last: p });
    }
  };

  const finishPointer = () => {
    if (draft && size) {
      const big = draft.kind === 'arrow'
        ? Math.hypot(draft.to.x - draft.from.x, draft.to.y - draft.from.y) >= MIN_SHAPE
        : draft.kind === 'rect' && Math.abs(draft.width) >= MIN_SHAPE && Math.abs(draft.height) >= MIN_SHAPE;
      if (big) {
        const normalized = draft.kind === 'rect'
          ? { ...draft, at: { x: Math.min(draft.at.x, draft.at.x + draft.width), y: Math.min(draft.at.y, draft.at.y + draft.height) }, width: Math.abs(draft.width), height: Math.abs(draft.height) }
          : draft;
        setAnnotations((list) => addAnnotation(list, normalized, size));
        setSelectedId(normalized.id);
      }
    }
    setDraft(null);
    setDrag(null);
  };

  const pressAnnotation = (event: React.PointerEvent<SVGElement>, annotation: Annotation) => {
    if (tool !== 'select') return;
    event.stopPropagation();
    setSelectedId(annotation.id);
    setEditValue(null);
    setDrag({ id: annotation.id, last: toImage(event.clientX, event.clientY) });
  };

  const commitText = () => {
    if (!textAt || !size) return;
    const text = textAt.value.trim();
    if (text) {
      const annotation: Annotation = { id: id(), kind: 'text', at: textAt.at, text: text.slice(0, ANNOTATION_TEXT_MAX), color: TEXT_COLOR };
      setAnnotations((list) => addAnnotation(list, annotation, size));
      setSelectedId(annotation.id);
    }
    setTextAt(null);
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    setAnnotations((list) => removeAnnotation(list, selectedId));
    setSelectedId(null);
    setEditValue(null);
  };

  const nudgeSelected = (dx: number, dy: number) => {
    if (!selectedId || !size) return;
    setAnnotations((list) => moveAnnotation(list, selectedId, dx, dy, size));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      deleteSelected();
      return;
    }
    if (event.key === 'Escape') {
      setSelectedId(null);
      setEditValue(null);
      setTextAt(null);
      return;
    }
    const step = event.shiftKey ? 10 : 1;
    const moves: Record<string, Point> = { ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step } };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      nudgeSelected(move.x, move.y);
    }
  };

  const saveEditedText = () => {
    if (!selectedId || editValue === null || !size) return;
    setAnnotations((list) => editAnnotationText(list, selectedId, editValue));
    setEditValue(null);
  };

  const exportPng = async () => {
    if (!size) return;
    const image = await loadImage(src);
    const overlay = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(annotationsToSvg(annotations, size))}`);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0, size.width, size.height);
    ctx.drawImage(overlay, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/png');
    });
    downloadBlob(blob, captureFileName({ device: 'annotated', w: size.width, h: size.height, ext: 'png' }));
  };

  const selected = annotations.find((item) => item.id === selectedId) ?? null;
  const shapes = draft ? [...annotations, draft] : annotations;

  return (
    <div ref={dialogRef} className={s.overlay} role="dialog" aria-modal="true" aria-label={L.title} onKeyDown={onDialogKeyDown}>
      <div className={s.panel}>
        <div className={s.toolbar} role="toolbar">
          {(['select', 'text', 'arrow', 'rect'] as Tool[]).map((item) => (
            <Button key={item} type="button" aria-pressed={tool === item} variant={tool === item ? 'primary' : 'default'} onClick={() => { setTool(item); setTextAt(null); }}>
              {L[item]}
            </Button>
          ))}
          <Button type="button" onClick={deleteSelected} disabled={!selected}>{L.delete}</Button>
          <Button type="button" variant="primary" onClick={exportPng} disabled={!size}>{L.download}</Button>
          <Button type="button" onClick={onClose}>{L.close}</Button>
        </div>

        <div className={s.stage} tabIndex={0} onKeyDown={onKeyDown} aria-label={L.hint}>
          <img
            className={s.image}
            src={src}
            alt=""
            onLoad={(event) => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
          />
          {size && (
            <svg
              ref={svgRef}
              className={s.overlayLayer}
              viewBox={`0 0 ${size.width} ${size.height}`}
              onPointerDown={onBackgroundDown}
              onPointerMove={onPointerMove}
              onPointerUp={finishPointer}
              onPointerLeave={finishPointer}
            >
              {shapes.map((item) => {
                const isSelected = item.id === selectedId;
                const pick = (event: React.PointerEvent<SVGElement>) => pressAnnotation(event, item);
                if (item.kind === 'arrow') {
                  return (
                    <g key={item.id} onPointerDown={pick} className={s.shape} data-selected={isSelected}>
                      <line x1={item.from.x} y1={item.from.y} x2={item.to.x} y2={item.to.y} stroke={item.color} strokeWidth={4} />
                      <polygon points={arrowHeadPoints(item.from, item.to)} fill={item.color} />
                    </g>
                  );
                }
                if (item.kind === 'rect') {
                  return (
                    <rect
                      key={item.id}
                      x={Math.min(item.at.x, item.at.x + item.width)}
                      y={Math.min(item.at.y, item.at.y + item.height)}
                      width={Math.abs(item.width)}
                      height={Math.abs(item.height)}
                      fill="none"
                      stroke={item.color}
                      strokeWidth={4}
                      onPointerDown={pick}
                      className={s.shape}
                      data-selected={isSelected}
                    />
                  );
                }
                return (
                  <text key={item.id} x={item.at.x} y={item.at.y} fill={item.color} fontSize={24} fontWeight={600} fontFamily="sans-serif" onPointerDown={pick} className={s.shape} data-selected={isSelected}>
                    {item.text}
                  </text>
                );
              })}
            </svg>
          )}
        </div>

        {textAt && (
          <form
            className={s.row}
            onSubmit={(event) => { event.preventDefault(); commitText(); }}
          >
            <TextInput
              className={s.textInput}
              aria-label={L.textPlaceholder}
              placeholder={L.textPlaceholder}
              maxLength={ANNOTATION_TEXT_MAX}
              value={textAt.value}
              autoFocus
              onChange={(event) => setTextAt({ ...textAt, value: event.target.value })}
            />
            <Button type="submit" variant="primary">{L.confirm}</Button>
            <Button type="button" onClick={() => setTextAt(null)}>{L.cancel}</Button>
          </form>
        )}

        {selected?.kind === 'text' && (
          <div className={s.row}>
            {editValue === null ? (
              <Button type="button" onClick={() => setEditValue(selected.text)}>{L.editText}</Button>
            ) : (
              <>
                <TextInput
                  className={s.textInput}
                  aria-label={L.editText}
                  maxLength={ANNOTATION_TEXT_MAX}
                  value={editValue}
                  onChange={(event) => setEditValue(event.target.value)}
                />
                <Button type="button" variant="primary" onClick={saveEditedText}>{L.save}</Button>
              </>
            )}
          </div>
        )}

        <p className={s.hint}>{L.hint}</p>
      </div>
    </div>
  );
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image decode failed'));
    img.src = src;
  });
}
