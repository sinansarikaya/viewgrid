import { safeHttpUrl } from './framing';

export function isFirefoxWorkspace(workspaceUrl: string): boolean {
  return new URL(workspaceUrl).protocol === 'moz-extension:';
}

/** Never fall back to an unfiltered browsingData operation. */
export function workerRemovalOptions(url: string, firefox: boolean) {
  if (!safeHttpUrl(url)) throw new Error('Preview URL must use HTTP or HTTPS');
  const parsed = new URL(url);
  return firefox ? { hostnames: [parsed.hostname] } : { origins: [parsed.origin] };
}

export function uncachedHeaders(headers: Array<{ name: string; value?: string }>, response = false) {
  return [
    ...headers.filter(h => !['cache-control', 'pragma'].includes(h.name.toLowerCase())),
    { name: 'Cache-Control', value: response ? 'no-store' : 'no-cache' },
    ...response ? [] : [{ name: 'Pragma', value: 'no-cache' }],
  ];
}

/** Site data for the previewed origins only; null when no HTTP(S) page is open. */
export function siteDataRemoval(urls: string[], firefox: boolean) {
  const parsed = urls.filter(safeHttpUrl).map(u => new URL(u));
  if (!parsed.length) return null;
  const options = firefox
    ? { hostnames: [...new Set(parsed.map(u => u.hostname))] }
    : { origins: [...new Set(parsed.map(u => u.origin))] };
  // Firefox scopes hostnames only for these types; Chromium also scopes Cache Storage.
  const dataToRemove = { cookies: true, indexedDB: true, localStorage: true, serviceWorkers: true, ...firefox ? {} : { cacheStorage: true } };
  return { options, dataToRemove, hosts: [...new Set(parsed.map(u => u.host))] };
}
