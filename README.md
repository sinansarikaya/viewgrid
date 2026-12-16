# ViewGrid · 1.1.0

[English](README.md) · [Türkçe](README.tr.md) · [Norsk bokmål](README.no.md)

[Website](https://viewgrid.sinansarikaya.dev/) · [Chrome Web Store](https://chromewebstore.google.com/detail/viewgrid-%E2%80%94-responsive-vie/hmlhooeamfmhdeichnghcklahfgimgef) · [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/viewgrid-responsive-viewer/) · [Video](https://www.youtube.com/watch?v=_FT-YnLnB_w) · [Releases](https://github.com/sinansarikaya/viewgrid/releases)

![ViewGrid workspace (CastPost)](website/public/screenshots/workspace.png)

[Watch the 1.1.0 walkthrough on YouTube](https://www.youtube.com/watch?v=_FT-YnLnB_w)

**Local analysis**

![ViewGrid local analysis (CastPost)](website/public/screenshots/local-analysis.png)

**Compare layouts**

![ViewGrid comparison (CastPost)](website/public/screenshots/compare.png)

**Test phone, tablet and desktop layouts side by side in one tab, or open a single device directly over the page you are viewing.** ViewGrid is a free, open-source extension for Chromium and Firefox. The interface and reports support English, Turkish and Norwegian Bokmål.

- **Device on the page:** open one draggable device over the current site from the toolbar panel, with `Alt+Shift+D` (`Cmd+Shift+D` on macOS) or from the context menu. Switch between the page overlay and the multi-viewport workspace at any time.
- **Redesigned workspace:** 32 built-in device profiles (phones, tablets, laptops, desktops, watches and wide screens), 5 preset sets, custom dimensions and up to 16 viewports; device-first canvas with zoom and pan, Inspector panel, focus mode, board map, canvas colour, device groups, layout modes and rotation.
- **Synchronization:** independently switchable scroll, click, navigation, reload, input/form and key synchronization; locally saved workspaces and preferences.
- **Per-device mobile signals:** optional `navigator.userAgent`, `navigator.platform`, screen size, touch and `pointer`/`hover` `matchMedia` signals per preview. HTTP request headers and CSS media queries are not changed.
- **Comparison and annotations:** split, curtain and side-by-side comparison, pixel-diff view, screenshot annotation editor and exported PNG/SVG design overlays. No Figma API integration.
- **Screenshots and video recording:** PNG capture for one viewport, full-page viewport capture, framed device mockups and visible workspace canvas capture (tiled large captures, 32-megapixel limit and Escape cancellation). Finished screen-share recordings open a local editor with trim, 1x/1.5x/2x speed and WebM or MP4 export (MP4 only where the browser supports it).
- **Responsive findings:** grouped findings with device, measurement and selector evidence, filters and element highlighting; Markdown copy, JSON and printable HTML reports. Unique findings and device occurrences stay separate; optional ergonomic advice stays separate.
- **Bundled local analysis:** mobile, desktop or both by default; loading observations, DOM-based SEO, axe accessibility checks and experimental GEO signals. Each section offers scoped Markdown copy and download. Session results persist and become stale when the target changes; coverage and failed checks remain visible.

**Install:** Download `viewgrid-1.1.0-chromium.zip` or `viewgrid-1.1.0-firefox.zip` and `SHA256SUMS` from Releases. Chromium: unzip, open `chrome://extensions`, enable Developer mode and choose Load unpacked. Firefox: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `manifest.json`; it disappears after restart. Use signed AMO packages for permanent Firefox installation. Source packages (`viewgrid-1.1.0-source.zip`) build into `dist/chromium` and `dist/firefox`. GitHub packages and store reviews are separate; stores may keep the previous version until 1.1.0 review completes.

**Limits and security:** Analysis needs no external API, Google/CrUX request, account or extra engine installation. Local observations are not Lighthouse scores or real-user Core Web Vitals data; there is no whole-site crawl, DAST or compliance certification. GEO signals do not guarantee ranking or AI visibility. Zero findings do not establish compliance; scan limits, shadow DOM and nested cross-origin frames can limit coverage.

Input/form/key synchronization is restricted to the same origin. Capture and replay are blocked for password, one-time-code and payment fields recognized by type, autocomplete and name/ID guards. Preview binding checks the actual parent workspace (or verified overlay frame), direct iframe identity and verified frame/document registration; page-created messages are not accepted as binding evidence.

There is no extension telemetry or cloud proxy; selected sites make their usual network requests. Framing exceptions require verified workspace tabs or an active page overlay: in workspace tabs, Firefox removes XFO and CSP `frame-ancestors` on direct previews while Chromium removes XFO and all CSP response headers on workspace subframes (including nested frames). In the page overlay, Chromium removes XFO and CSP on sub-frames of the overlaid site in that tab only, plus XFO on requests to that site initiated by the extension or the site itself; Firefox uses its own scoped rules, and rules are removed when the overlay closes. Normal tabs retain their framing protections. Before loading workspace previews, selected-site service-worker registrations are removed by origin (Chromium) or hostname (Firefox), which may also affect workers used by normal tabs of that site. Removal of cookies, localStorage, sessionStorage, IndexedDB and CacheStorage is not requested. Permissions, login, third-party cookies and sandbox policies can block previews. Profiles set CSS viewport dimensions and optional JS mobile signals, without real mobile hardware, DPR or browser-engine emulation. No fixed RAM/FPS/latency guarantee is made.

## Development

```bash
pnpm install --frozen-lockfile
pnpm run lint
pnpm run typecheck
pnpm run typecheck:website
pnpm test
pnpm run build:all
pnpm run lint:web-ext
pnpm exec playwright install --with-deps chromium
pnpm run test:e2e
pnpm run build:website
pnpm run package:release
```

[Release notes](docs/RELEASE_NOTES_1.1.0.md) · [Changelog](CHANGELOG.md) · [Privacy](docs/PRIVACY.md) · [Security](SECURITY.md) · [Testing](docs/TESTING.md) · [MIT License](LICENSE)

[Sinan Sarıkaya](https://github.com/sinansarikaya) · [Sponsor](https://github.com/sponsors/sinansarikaya)

[contact@sinansarikaya.dev](mailto:contact@sinansarikaya.dev) · [security@sinansarikaya.dev](mailto:security@sinansarikaya.dev)
