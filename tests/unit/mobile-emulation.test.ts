import { describe, it, expect } from 'vitest';
import {
  buildMobileEmulationConfig,
  platformForUserAgent,
  evaluateEmulatedMediaQuery,
  sanitizeUserAgent,
} from '../../src/core/emulation/mobile';
import { parseWorkspace } from '../../src/core/workspace/serialize';
import { BUILTIN_DEVICES } from '../../src/core/devices/builtin';

describe('per-viewport mobile JS emulation', () => {
  it('sanitizes control characters and CR/LF from User-Agent strings', () => {
    expect(sanitizeUserAgent('Mozilla/5.0\r\nX-Injected: evil')).toBe('Mozilla/5.0 X-Injected: evil');
    expect(sanitizeUserAgent('A'.repeat(600)).length).toBe(512);
    expect(sanitizeUserAgent(null)).toBe('');
  });

  it('evaluates pointer and hover media queries only when touch emulation is active', () => {
    expect(evaluateEmulatedMediaQuery('(pointer: coarse)', true)).toBe(true);
    expect(evaluateEmulatedMediaQuery('(any-pointer: coarse)', true)).toBe(true);
    expect(evaluateEmulatedMediaQuery('(hover: none)', true)).toBe(true);
    expect(evaluateEmulatedMediaQuery('(any-hover: none)', true)).toBe(true);
    expect(evaluateEmulatedMediaQuery('(pointer: fine)', true)).toBe(false);
    expect(evaluateEmulatedMediaQuery('(hover: hover)', true)).toBe(false);
    expect(evaluateEmulatedMediaQuery('screen and (pointer: coarse)', true)).toBe(true);
    expect(evaluateEmulatedMediaQuery('(min-width: 768px)', true)).toBeNull();
    expect(evaluateEmulatedMediaQuery('(prefers-color-scheme: dark)', true)).toBeNull();
    expect(evaluateEmulatedMediaQuery('(pointer: coarse)', false)).toBeNull();
  });

  it('derives navigator.platform from the user agent and keeps unknown agents untouched', () => {
    expect(platformForUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe('iPhone');
    expect(platformForUserAgent('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe('iPad');
    expect(platformForUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe('Linux armv8l');
    expect(platformForUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBeNull();
  });

  it('builds emulation config from device profile and preserves emulateMobile in workspace serialization', () => {
    const phone = BUILTIN_DEVICES.find((d) => d.category === 'phone')!;
    const cfg = buildMobileEmulationConfig(phone, true);
    expect(cfg.enabled).toBe(true);
    expect(cfg.mobile).toBe(true);
    expect(cfg.touchSupport).toBe(true);
    expect(cfg.userAgent.length).toBeGreaterThan(10);
    expect(cfg.screen).toEqual({ width: Math.min(phone.width, phone.height), height: Math.max(phone.width, phone.height) });
    expect(buildMobileEmulationConfig(phone, true, 'landscape').screen).toEqual({ width: Math.max(phone.width, phone.height), height: Math.min(phone.width, phone.height) });

    const parsed = parseWorkspace({
      schemaVersion: 1,
      name: 'Test',
      url: 'https://example.com',
      layout: 'grid',
      theme: 'dark',
      frames: true,
      sync: { scroll: true, click: true, nav: true, reload: true, key: true, input: true, form: true },
      viewports: [
        {
          id: 'vp-1',
          deviceId: phone.id,
          orientation: 'portrait',
          zoom: 0.5,
          minimized: false,
          hidden: false,
          url: 'https://example.com',
          emulateMobile: true,
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    expect(parsed.model?.viewports[0]?.emulateMobile).toBe(true);
  });
});
