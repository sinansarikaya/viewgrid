import { describe, expect, it } from 'vitest';
import {
  ANNOTATION_TEXT_MAX,
  addAnnotation,
  annotationsToSvg,
  editAnnotationText,
  moveAnnotation,
  parseAnnotations,
  removeAnnotation,
  type Annotation,
} from '../../src/core/annotations/annotations';

const bounds = { width: 400, height: 300 };
const arrow: Annotation = { id: 'a1', kind: 'arrow', from: { x: 10, y: 10 }, to: { x: 100, y: 100 }, color: '#d92d20' };
const label: Annotation = { id: 't1', kind: 'text', at: { x: 50, y: 50 }, text: 'Check nav', color: '#101828' };

describe('annotations', () => {
  it('clamps new annotations inside the screenshot bounds', () => {
    const list = addAnnotation([], { ...arrow, to: { x: 999, y: -20 } }, bounds);
    expect(list[0]).toMatchObject({ kind: 'arrow', to: { x: 400, y: 0 } });
  });

  it('shrinks a rectangle that would overflow the image', () => {
    const rect: Annotation = { id: 'r1', kind: 'rect', at: { x: 350, y: 250 }, width: 200, height: 200, color: '#1570ef' };
    const [placed] = addAnnotation([], rect, bounds);
    expect(placed).toMatchObject({ width: 50, height: 50 });
  });

  it('moves only the selected annotation and keeps it inside the image', () => {
    const list = moveAnnotation([arrow, label], 't1', 1000, 0, bounds);
    expect(list[0]).toEqual(arrow);
    expect(list[1]).toMatchObject({ at: { x: 400, y: 50 } });
  });

  it('edits text only with a non-empty value within the length limit', () => {
    expect(editAnnotationText([label], 't1', '   ')).toEqual([label]);
    expect(editAnnotationText([label], 't1', 'x'.repeat(ANNOTATION_TEXT_MAX + 1))).toEqual([label]);
    expect(editAnnotationText([label], 't1', '  Fixed  ')).toEqual([{ ...label, text: 'Fixed' }]);
  });

  it('does not edit the text of an arrow', () => {
    expect(editAnnotationText([arrow], 'a1', 'hello')).toEqual([arrow]);
  });

  it('removes one annotation by id', () => {
    expect(removeAnnotation([arrow, label], 'a1')).toEqual([label]);
  });

  it('renders an SVG overlay and escapes user text so markup cannot be injected', () => {
    const svg = annotationsToSvg([{ ...label, text: '<img src=x onerror=alert(1)>' }], bounds);
    expect(svg).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(svg).not.toContain('<img');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('width="400"');
  });

  it('draws an arrow with a line and a tip polygon in the arrow color', () => {
    const svg = annotationsToSvg([arrow], bounds);
    expect(svg).toContain('<line');
    expect(svg).toMatch(/<polygon points="[^"]+" fill="#d92d20"\/>/);
  });

  it('drops invalid stored entries without losing the valid ones', () => {
    const parsed = parseAnnotations([
      arrow,
      { id: 'bad', kind: 'text', at: { x: 1, y: 1 }, text: '', color: '#101828' },
      { id: 'bad-color', kind: 'rect', at: { x: 1, y: 1 }, width: 5, height: 5, color: 'red' },
      null,
      label,
    ]);
    expect(parsed).toEqual([arrow, label]);
  });

  it('returns an empty list for non-array stored data', () => {
    expect(parseAnnotations({ not: 'a list' })).toEqual([]);
    expect(parseAnnotations(undefined)).toEqual([]);
  });
});
