import { z } from 'zod';

/** Annotation geometry is stored in screenshot pixels, so it stays valid when the image is scaled. */
export const ANNOTATION_TEXT_MAX = 200;

const point = z.object({ x: z.number().finite(), y: z.number().finite() });
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const annotationSchema = z.discriminatedUnion('kind', [
  z.object({ id: z.string().min(1).max(64), kind: z.literal('arrow'), from: point, to: point, color }),
  z.object({ id: z.string().min(1).max(64), kind: z.literal('rect'), at: point, width: z.number().finite().positive(), height: z.number().finite().positive(), color }),
  z.object({ id: z.string().min(1).max(64), kind: z.literal('text'), at: point, text: z.string().trim().min(1).max(ANNOTATION_TEXT_MAX), color }),
]);
export type Annotation = z.infer<typeof annotationSchema>;
export type AnnotationKind = Annotation['kind'];

export interface ImageBounds {
  width: number;
  height: number;
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

/** Clamps every coordinate into the image so no annotation can leave the screenshot. */
function clampPoint(p: { x: number; y: number }, bounds: ImageBounds) {
  return { x: clamp(p.x, bounds.width), y: clamp(p.y, bounds.height) };
}

export function addAnnotation(list: Annotation[], annotation: Annotation, bounds: ImageBounds): Annotation[] {
  return [...list, placeInside(annotation, bounds)];
}

function placeInside(annotation: Annotation, bounds: ImageBounds): Annotation {
  if (annotation.kind === 'arrow') {
    return { ...annotation, from: clampPoint(annotation.from, bounds), to: clampPoint(annotation.to, bounds) };
  }
  if (annotation.kind === 'rect') {
    const at = clampPoint(annotation.at, bounds);
    return {
      ...annotation,
      at,
      width: Math.min(annotation.width, bounds.width - at.x),
      height: Math.min(annotation.height, bounds.height - at.y),
    };
  }
  return { ...annotation, at: clampPoint(annotation.at, bounds) };
}

export function moveAnnotation(list: Annotation[], id: string, dx: number, dy: number, bounds: ImageBounds): Annotation[] {
  return list.map((item) => {
    if (item.id !== id) return item;
    const shift = (p: { x: number; y: number }) => clampPoint({ x: p.x + dx, y: p.y + dy }, bounds);
    if (item.kind === 'arrow') return { ...item, from: shift(item.from), to: shift(item.to) };
    return { ...item, at: shift(item.at) } as Annotation;
  });
}

export function editAnnotationText(list: Annotation[], id: string, text: string): Annotation[] {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > ANNOTATION_TEXT_MAX) return list;
  return list.map((item) => (item.id === id && item.kind === 'text' ? { ...item, text: trimmed } : item));
}

export function removeAnnotation(list: Annotation[], id: string): Annotation[] {
  return list.filter((item) => item.id !== id);
}

const escapeXml = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Renders annotations as an SVG overlay. User text is escaped, so markup cannot be injected. */
export function annotationsToSvg(list: Annotation[], bounds: ImageBounds): string {
  const shapes = list.map((item) => {
    if (item.kind === 'arrow') {
      return `<line x1="${item.from.x}" y1="${item.from.y}" x2="${item.to.x}" y2="${item.to.y}" stroke="${item.color}" stroke-width="4"/>${arrowHead(item.from, item.to, item.color)}`;
    }
    if (item.kind === 'rect') {
      return `<rect x="${item.at.x}" y="${item.at.y}" width="${item.width}" height="${item.height}" fill="none" stroke="${item.color}" stroke-width="4"/>`;
    }
    return `<text x="${item.at.x}" y="${item.at.y}" fill="${item.color}" font-size="24" font-family="sans-serif" font-weight="600">${escapeXml(item.text)}</text>`;
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${bounds.width}" height="${bounds.height}" viewBox="0 0 ${bounds.width} ${bounds.height}">`,
    ...shapes,
    '</svg>',
  ].join('');
}

/** Triangle points for the arrow tip. Shared by the SVG export and the editor so both draw the same head. */
export function arrowHeadPoints(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const length = 18;
  const spread = Math.PI / 7;
  const left = { x: to.x - length * Math.cos(angle - spread), y: to.y - length * Math.sin(angle - spread) };
  const right = { x: to.x - length * Math.cos(angle + spread), y: to.y - length * Math.sin(angle + spread) };
  return `${to.x},${to.y} ${left.x},${left.y} ${right.x},${right.y}`;
}

function arrowHead(from: { x: number; y: number }, to: { x: number; y: number }, color: string) {
  return `<polygon points="${arrowHeadPoints(from, to)}" fill="${color}"/>`;
}

/** Parses untrusted stored annotations, dropping invalid entries instead of failing the whole list. */
export function parseAnnotations(input: unknown): Annotation[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((item) => {
    const parsed = annotationSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}
