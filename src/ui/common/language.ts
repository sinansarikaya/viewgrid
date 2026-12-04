import { b } from '../../platform/browser';
import type { DeviceProfile } from '../../core/types';

export type UiLanguage = 'tr' | 'en' | 'no';

/** Workspace storage record; the popup and the page overlay reuse its language and custom devices. */
export const WORKSPACE_STORE_KEY = 'viewgrid.store.v1';

export function detectBrowserLanguage(navLang?: string, navLangs?: readonly string[]): 'tr' | 'en' | 'no' {
  const candidates: string[] = [];

  if (navLang) {
    candidates.push(navLang);
  }
  if (navLangs && Array.isArray(navLangs)) {
    candidates.push(...navLangs);
  }

  // If no arguments were provided, read from environment navigator
  if (candidates.length === 0 && typeof navigator !== 'undefined') {
    if (navigator.language) candidates.push(navigator.language);
    if (Array.isArray(navigator.languages)) candidates.push(...navigator.languages);
  }

  for (const raw of candidates) {
    const l = (raw || '').toLowerCase().trim();
    if (l.startsWith('tr')) return 'tr';
    if (l.startsWith('no') || l.startsWith('nb') || l.startsWith('nn')) return 'no';
    if (l.startsWith('en')) return 'en';
  }

  // Default fallback if browser is in any other language (de, fr, es, etc.)
  return 'en';
}

/** Language chosen in the workspace (if the user picked one) and the user's custom devices. */
export async function loadSharedPreferences(): Promise<{ language: UiLanguage; customDevices: DeviceProfile[] }> {
  let language = detectBrowserLanguage();
  let customDevices: DeviceProfile[] = [];
  try {
    const raw = await b.storage?.local.get(WORKSPACE_STORE_KEY);
    const data = raw?.[WORKSPACE_STORE_KEY] as { language?: unknown; languageExplicitlySet?: unknown; customDevices?: unknown } | undefined;
    if (data?.languageExplicitlySet && (data.language === 'tr' || data.language === 'en' || data.language === 'no')) language = data.language;
    if (Array.isArray(data?.customDevices)) customDevices = data.customDevices as DeviceProfile[];
  } catch (error) {
    console.warn('[viewgrid] preferences unavailable:', error);
  }
  return { language, customDevices };
}
