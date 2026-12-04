import type { DeviceProfile, Orientation } from '../types';

export interface MobileEmulationConfig {
  enabled: boolean;
  userAgent: string;
  mobile: boolean;
  touchSupport: boolean;
  /** window.screen size in CSS px for the current orientation. */
  screen: { width: number; height: number };
  /** navigator.platform matching the user agent; null keeps the browser's value. */
  platform: string | null;
}

/** navigator.platform values the named browsers report; unknown agents keep the real value. */
export function platformForUserAgent(userAgent: string): string | null {
  if (/\biPhone\b/.test(userAgent)) return 'iPhone';
  if (/\biPad\b/.test(userAgent)) return 'iPad';
  if (/\bAndroid\b/.test(userAgent)) return 'Linux armv8l';
  return null;
}

/** Strips CR/LF and control characters so User-Agent values can never inject headers. */
export function sanitizeUserAgent(value: unknown): string {
  if (typeof value !== 'string') return '';
  let out = '';
  let prevSpace = false;
  for (let i = 0; i < value.length && out.length < 512; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      if (!prevSpace && out.length > 0) {
        out += ' ';
        prevSpace = true;
      }
      continue;
    }
    out += value[i];
    prevSpace = value[i] === ' ';
  }
  return out.trim().slice(0, 512);
}

export function buildMobileEmulationConfig(
  profile: Pick<DeviceProfile, 'userAgent' | 'mobile' | 'touchSupport' | 'width' | 'height'>,
  enabled: boolean,
  orientation: Orientation = 'portrait',
): MobileEmulationConfig {
  const userAgent = sanitizeUserAgent(profile.userAgent);
  const short = Math.min(profile.width, profile.height), long = Math.max(profile.width, profile.height);
  return {
    enabled: Boolean(enabled),
    userAgent,
    mobile: Boolean(profile.mobile),
    touchSupport: Boolean(profile.touchSupport),
    screen: orientation === 'landscape' ? { width: long, height: short } : { width: short, height: long },
    platform: platformForUserAgent(userAgent),
  };
}

/**
 * Evaluates simple pointer/hover media queries when touch emulation is active.
 * Returns null for all other queries so native window.matchMedia stays authoritative.
 */
export function evaluateEmulatedMediaQuery(query: string, touchSupport: boolean): boolean | null {
  if (!touchSupport || typeof query !== 'string') return null;
  const normalized = query.trim().toLowerCase().replace(/\s+/g, ' ');
  const stripped = normalized.replace(/^(?:only\s+)?(?:all|screen)\s+and\s+/, '');
  const match = stripped.match(/^\(\s*(any-pointer|pointer|any-hover|hover)\s*:\s*(coarse|fine|none|hover)\s*\)$/);
  if (!match) return null;
  const [, feature, value] = match;
  if (feature === 'pointer' || feature === 'any-pointer') {
    if (value === 'coarse') return true;
    if (value === 'fine') return false;
    return null;
  }
  if (feature === 'hover' || feature === 'any-hover') {
    if (value === 'none') return true;
    if (value === 'hover') return false;
    return null;
  }
  return null;
}
