// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnnotationEditor } from '../../src/ui/workspace/AnnotationEditor';

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(React.createElement(AnnotationEditor, { src: 'data:image/png;base64,AAAA', language: 'en', onClose: () => {} }));
  });
  const img = host.querySelector('img')!;
  Object.defineProperty(img, 'naturalWidth', { value: 400 });
  Object.defineProperty(img, 'naturalHeight', { value: 300 });
  act(() => {
    img.dispatchEvent(new Event('load'));
  });
  // jsdom has no layout, so pin the overlay box to the image size for pointer mapping.
  host.querySelector('svg')!.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300, x: 0, y: 0, toJSON() {} }) as DOMRect;
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const button = (label: string) => Array.from(host.querySelectorAll('button')).find((b) => b.textContent === label)!;
const svg = () => host.querySelector('svg')!;
const pointer = (target: Element, type: string, x: number, y: number) =>
  act(() => {
    target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }));
  });
const key = (target: Element, keyName: string, shiftKey = false) =>
  act(() => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: keyName, shiftKey, bubbles: true }));
  });

describe('AnnotationEditor', () => {
  it('adds a text annotation through the inline input and renders it escaped in the overlay', () => {
    act(() => button('Text').click());
    pointer(svg(), 'pointerdown', 50, 60);
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Annotation text"]')!;
    expect(input).not.toBeNull();
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '<b>Nav</b>');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    const text = svg().querySelector('text')!;
    expect(text.textContent).toBe('<b>Nav</b>');
    expect(text.getAttribute('x')).toBe('50');
    expect(svg().querySelector('b')).toBeNull();
  });

  it('draws an arrow with a head by dragging, then selects it', () => {
    act(() => button('Arrow').click());
    pointer(svg(), 'pointerdown', 10, 10);
    pointer(svg(), 'pointermove', 120, 90);
    pointer(svg(), 'pointerup', 120, 90);
    expect(svg().querySelector('line')!.getAttribute('x2')).toBe('120');
    expect(svg().querySelector('polygon')).not.toBeNull();
  });

  it('ignores a click too small to be a shape', () => {
    act(() => button('Rectangle').click());
    pointer(svg(), 'pointerdown', 10, 10);
    pointer(svg(), 'pointermove', 11, 11);
    pointer(svg(), 'pointerup', 11, 11);
    expect(svg().querySelector('rect')).toBeNull();
  });

  it('selects, moves with arrow keys (Shift for 10 px), and deletes an annotation', () => {
    act(() => button('Text').click());
    pointer(svg(), 'pointerdown', 50, 60);
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Annotation text"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Check');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    act(() => button('Select').click());
    const stage = host.querySelector<HTMLDivElement>('[tabindex="0"]')!;
    pointer(svg().querySelector('text')!, 'pointerdown', 50, 60);
    expect(svg().querySelector('text')!.getAttribute('data-selected')).toBe('true');

    key(stage, 'ArrowRight');
    expect(svg().querySelector('text')!.getAttribute('x')).toBe('51');
    key(stage, 'ArrowDown', true);
    expect(svg().querySelector('text')!.getAttribute('y')).toBe('70');

    key(stage, 'Delete');
    expect(svg().querySelector('text')).toBeNull();
  });

  it('moves a selected annotation by dragging and keeps it inside the image', () => {
    act(() => button('Rectangle').click());
    pointer(svg(), 'pointerdown', 10, 10);
    pointer(svg(), 'pointermove', 60, 60);
    pointer(svg(), 'pointerup', 60, 60);

    act(() => button('Select').click());
    const rect = svg().querySelector('rect')!;
    pointer(rect, 'pointerdown', 20, 20);
    pointer(svg(), 'pointermove', 1000, 1000);
    pointer(svg(), 'pointerup', 1000, 1000);
    const x = Number(svg().querySelector('rect')!.getAttribute('x'));
    expect(x).toBeLessThanOrEqual(400);
    expect(x).toBeGreaterThan(10);
  });
});
