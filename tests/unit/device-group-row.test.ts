// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeviceGroupRow } from '../../src/ui/workspace/DevicePicker';

let host: HTMLDivElement;
let root: Root;
const handlers = () => ({ onLoad: vi.fn(), onDelete: vi.fn(), onRename: vi.fn(), onDuplicate: vi.fn() });

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function render(props: Partial<React.ComponentProps<typeof DeviceGroupRow>> = {}) {
  const h = handlers();
  act(() => {
    root.render(React.createElement(DeviceGroupRow, {
      name: 'Mobile',
      count: 2,
      language: 'en',
      loadLabel: 'Load',
      deleteLabel: 'Delete group Mobile',
      ...h,
      ...props,
    }));
  });
  return h;
}

const button = (label: string) => Array.from(host.querySelectorAll('button')).find((b) => b.textContent === label)!;
const typeInto = (input: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
const submit = (form: HTMLFormElement) =>
  act(() => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

describe('DeviceGroupRow', () => {
  it('shows the set name and device count with load, rename, duplicate and delete actions', () => {
    const h = render();
    expect(host.querySelector('strong')!.textContent).toBe('Mobile');
    expect(host.textContent).toContain('(2)');
    act(() => button('Load').click());
    expect(h.onLoad).toHaveBeenCalledTimes(1);
    act(() => button('Duplicate').click());
    expect(h.onDuplicate).toHaveBeenCalledTimes(1);
    act(() => host.querySelector<HTMLButtonElement>('button[aria-label="Delete group Mobile"]')!.click());
    expect(h.onDelete).toHaveBeenCalledTimes(1);
  });

  it('renames through the inline form, pre-filled with the current name', () => {
    const h = render();
    act(() => button('Rename').click());
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Set name"]')!;
    expect(input.value).toBe('Mobile');
    typeInto(input, '  Phones  ');
    submit(input.form!);
    expect(h.onRename).toHaveBeenCalledWith('  Phones  ');
    expect(host.querySelector('input')).toBeNull();
  });

  it('cancels a rename without calling the store', () => {
    const h = render();
    act(() => button('Rename').click());
    act(() => button('Cancel').click());
    expect(h.onRename).not.toHaveBeenCalled();
    expect(host.querySelector('input')).toBeNull();
  });

  it('keeps the Rename action out of the way while a rename is open', () => {
    render();
    act(() => button('Rename').click());
    expect(Array.from(host.querySelectorAll('button')).some((b) => b.textContent === 'Rename')).toBe(false);
  });
});
