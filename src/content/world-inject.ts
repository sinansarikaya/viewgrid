import { evaluateEmulatedMediaQuery, sanitizeUserAgent, type MobileEmulationConfig } from '../core/emulation/mobile';

function applyMobileEmulation(config: MobileEmulationConfig) {
  if (!config?.enabled) return;
  const ua = sanitizeUserAgent(config.userAgent);
  if (ua) {
    try {
      Object.defineProperty(navigator, 'userAgent', { configurable: true, get: () => ua });
    } catch {
      /* read-only in some environments */
    }
  }
  if (config.platform) {
    const platform = config.platform;
    try {
      Object.defineProperty(navigator, 'platform', { configurable: true, get: () => platform });
    } catch {
      /* read-only in some environments */
    }
  }
  const size = config.screen;
  if (size && Number.isFinite(size.width) && Number.isFinite(size.height) && size.width > 0 && size.height > 0) {
    // The device has no browser chrome or taskbar here, so the available area equals the screen.
    for (const [key, value] of [['width', size.width], ['height', size.height], ['availWidth', size.width], ['availHeight', size.height]] as const) {
      try {
        Object.defineProperty(window.screen, key, { configurable: true, get: () => value });
      } catch {
        /* read-only in some environments */
      }
    }
  }
  if (config.touchSupport) {
    try {
      Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, get: () => 5 });
    } catch {
      /* read-only in some environments */
    }
  }
  const navWithUad = navigator as Navigator & { userAgentData?: Record<string, unknown> };
  if (navWithUad.userAgentData && typeof navWithUad.userAgentData === 'object') {
    try {
      const originalUad = navWithUad.userAgentData;
      Object.defineProperty(navigator, 'userAgentData', {
        configurable: true,
        get: () =>
          new Proxy(originalUad, {
            get(target, prop, receiver) {
              if (prop === 'mobile') return Boolean(config.mobile);
              const val = Reflect.get(target, prop, receiver);
              return typeof val === 'function' ? val.bind(target) : val;
            },
          }),
      });
    } catch {
      /* read-only in some environments */
    }
  }
  if (config.touchSupport && typeof window.matchMedia === 'function') {
    const originalMatchMedia = window.matchMedia.bind(window);
    window.matchMedia = ((query: string): MediaQueryList => {
      const mql = originalMatchMedia(query);
      const overridden = evaluateEmulatedMediaQuery(query, true);
      if (overridden === null) return mql;
      return new Proxy(mql, {
        get(target, prop, receiver) {
          if (prop === 'matches') return overridden;
          const val = Reflect.get(target, prop, receiver);
          return typeof val === 'function' ? val.bind(target) : val;
        },
      });
    }) as typeof window.matchMedia;
  }
}

// Browser framing rules cannot modify all service-worker responses. Defer registration until
// the isolated agent verifies this is our workspace, then use network previews.
// Ordinary tabs are untouched; no cookies or CacheStorage are cleared.
if (window.top !== window && (location.ancestorOrigins?.length ? /^(chrome|moz)-extension:\/\//.test(location.ancestorOrigins[0]!) : window.name.startsWith('viewgrid:'))) {
  // `keepWorkers` is set by the page overlay: its device frame shares the visited site's own service
  // worker, which must not be blocked or unregistered there.
  const verified = new Promise<{ ok: boolean; emulation: MobileEmulationConfig | null; keepWorkers: boolean }>(resolve => {
    const receive = (event: MessageEvent) => {
      if (event.source !== window.parent || !/^(chrome|moz)-extension:\/\//.test(event.origin) || event.data?.type !== 'vg/preview-identity') return;
      window.removeEventListener('message', receive);
      const emulation = (event.data?.emulation as MobileEmulationConfig | undefined) ?? null;
      if (emulation?.enabled) applyMobileEmulation(emulation);
      resolve({ ok: true, emulation, keepWorkers: event.data?.keepServiceWorkers === true });
    };
    window.addEventListener('message', receive);
    // Fail open if the agent is unavailable; normal registration is retained.
    window.setTimeout(() => { window.removeEventListener('message', receive); resolve({ ok: false, emulation: null, keepWorkers: false }); }, 2000);
  });

  if ('serviceWorker' in navigator) {
    const container = navigator.serviceWorker;
    const original = container.register.bind(container);
    Object.defineProperty(container, 'register', { configurable: true, value: async (...args: Parameters<typeof original>) => {
      const identity = await verified;
      if (identity.ok && !identity.keepWorkers) throw new DOMException('Service workers are disabled in ViewGrid network previews.', 'SecurityError');
      return original(...args);
    } });
    void verified.then(async ({ ok, keepWorkers }) => {
      if (!ok || keepWorkers) return;
      const controlled = !!container.controller;
      const registrations = await container.getRegistrations();
      await Promise.all(registrations.map(registration => registration.unregister()));
      if (controlled && registrations.length) location.reload();
    }).catch(() => {});
  }
}
export {};
