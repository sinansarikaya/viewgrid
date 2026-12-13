# Changelog

All notable changes to ViewGrid will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.1.0] - 2026-12-06

Device on the page, a redesigned workspace and a recording editor. Not yet submitted to the stores. Full notes: [Türkçe · English · Norsk bokmål](docs/RELEASE_NOTES_1.1.0.md).

### Türkçe

- Sayfa üstü cihaz: ziyaret edilen sitenin üstünde tek, sürüklenebilir cihaz. Eklenti panelinden, Alt+Shift+D ile veya sağ tık menüsünden açılır; cihazın kendi araç çubuğu ve panel aynı ayarları paylaşır (cihaz, yön, boyut, sayfayla senkron, mobil sinyaller, kasa, ekran görüntüsü, panoya kopyalama, Workspace'te aç).
- Eklenti ikonu artık paneli açar. Workspace panelden veya üst çubuktaki "Sayfa üstünde göster" ile iki mod arasında geçilir. Güncellemeden sonra ikonda "NEW" rozeti görünür.
- Workspace yeniden tasarlandı: 32 hazır cihaz profili (telefon, tablet, dizüstü, masaüstü, saat ve geniş ekran), cihaz odaklı tuval, yakınlaştırma ve kaydırma, Denetleyici paneli, odak modu, tuval haritası, cihaz grupları ve tuval rengi.
- Video kaydı bitince editör açılır: kırpma, 1x/1.5x/2x hız, WebM veya MP4 (MP4 yalnız destekleyen tarayıcılarda).
- Çerçeveli mockup ve tam sayfa görünüm ekran görüntüleri; karşılaştırma penceresinde piksel farkı görünümü ve not ekleme editörü.
- Cihaz başına mobil tarayıcı sinyalleri (navigator.userAgent, platform, ekran ölçüsü, dokunma ve pointer/hover matchMedia). HTTP başlıkları ve CSS medya sorguları değişmez.
- Düzeltmeler: ekran görüntüsünde tuvalin veya düğmelerin görünmesi, dokunmatik imlecin görüntüde kalması.
- Tutarlılık: tüm form alanları ortak bileşenlerden gelir; satır içi stil kaldırıldı; kayıtlı düzenler okunurken doğrulanır; ayarlarda veri silme onay ister.

### English

- Device on the page: one draggable device over the visited site. Open it from the extension panel, with Alt+Shift+D or from the context menu; the device toolbar and the panel share the same settings (device, orientation, size, page sync, mobile signals, frame, screenshot, copy to clipboard, open in workspace).
- The toolbar icon now opens the panel. Switch between the two modes from the panel or with "Show on page" in the workspace top bar. A "NEW" badge marks the icon after an update.
- Redesigned workspace: 32 built-in device profiles (phones, tablets, laptops, desktops, watches and wide screens), device-first canvas, zoom and pan, Inspector panel, focus mode, board map, device groups and canvas colour.
- Finished video recordings open an editor: trim, 1x/1.5x/2x speed, WebM or MP4 (MP4 only where the browser can write it).
- Framed mockup and full-page viewport screenshots; pixel-diff view and screenshot annotation editor inside Compare.
- Per-device mobile browser signals (navigator.userAgent, platform, screen size, touch and pointer/hover matchMedia). HTTP headers and CSS media queries are not changed.
- Fixes: screenshots showing the canvas or controls, the touch cursor remaining in screenshots.
- Consistency: every form field comes from shared components; inline styles removed; saved layouts are validated when read; deleting data in settings asks for confirmation.

### Norsk bokmål

- Enhet over siden: én flyttbar enhet over nettstedet du besøker. Åpnes fra utvidelsespanelet, med Alt+Shift+D eller fra høyreklikkmenyen; enhetens verktøylinje og panelet deler de samme innstillingene (enhet, retning, størrelse, synkronisering med siden, mobile signaler, ramme, skjermbilde, kopier til utklippstavlen, åpne i arbeidsområdet).
- Verktøylinjeikonet åpner nå panelet. Bytt mellom modusene fra panelet eller med «Vis over siden» i arbeidsområdets topplinje. Et «NEW»-merke vises etter en oppdatering.
- Nytt arbeidsområde: 32 innebygde enhetsprofiler (mobil, nettbrett, bærbar, stasjonær, klokke og bredskjerm), enhetsfokusert lerret, zoom og panorering, inspektørpanel, fokusmodus, tavlekart, enhetsgrupper og lerretsfarge.
- Ferdige videoopptak åpner en editor: klipp, 1x/1,5x/2x hastighet, WebM eller MP4 (MP4 bare der nettleseren kan skrive det).
- Skjermbilder med enhetsramme og helsideopptak av visninger; pikselforskjell-visning og merknadseditor i sammenligningsvinduet.
- Mobile nettlesersignaler per enhet (navigator.userAgent, plattform, skjermstørrelse, berøring og pointer/hover i matchMedia). HTTP-hoder og CSS-mediespørringer endres ikke.
- Rettelser: skjermbilder som viste lerretet eller kontrollene, berøringsmarkøren som ble liggende i skjermbilder.
- Konsistens: alle skjemafelt kommer fra felles komponenter; innebygde stiler er fjernet; lagrede layouter valideres ved lesing; sletting av data i innstillingene ber om bekreftelse.

---

## [1.0.4] - 2026-10-14

Local analysis, workspace improvements and synchronization guards. Full notes: [Türkçe · English · Norsk bokmål](docs/RELEASE_NOTES_1.0.4.md).

### Türkçe

- Harici analiz servisi ve ek kurulum gerektirmeyen yerel motor: varsayılan mobil + masaüstü, yükleme gözlemleri, DOM tabanlı SEO, axe erişilebilirlik ve deneysel GEO.
- Bölüme özel Markdown kopyalama/indirme, rapor dili, doğru kapsam/kontrol sayıları, başarısız/belirsiz sonuç ayrımı ve oturumda korunup hedef değişince eski işaretlenen sonuçlar.
- Merkezden zoom, ortak profil kartları, yumuşak ve azaltılmış harekete duyarlı geçişler; aç/kapat panel düğmeleri ve dış tık/Escape ile kapanan menüler.
- Giriş/form/tuş senkronizasyonu aynı origin ile sınırlandırılır. Tür, autocomplete ve ad/ID üzerinden tanınan parola, tek kullanımlık kod ve ödeme alanlarında yakalama ve uygulama engellenir. Önizleme bağlantısı gerçek üst çalışma alanı, doğrudan iframe kimliği ve doğrulanmış frame/document kaydıyla kontrol edilir; sayfanın kendi oluşturduğu mesajlar bağlantı kanıtı sayılmaz.
- Yerel gözlemler Lighthouse/CrUX skoru, tam site crawl, DAST veya uygunluk sertifikası değildir. GEO görünürlük garantisi sunmaz; sıfır bulgu uygunluğu kanıtlamaz.

### English

- Local engine without an external analysis service or additional installation: mobile + desktop by default, loading observations, DOM-based SEO, axe accessibility and experimental GEO.
- Section-specific Markdown copy/download, report language, accurate scope/check counts, failed/uncertain outcomes and session results marked stale when the target changes.
- Centered zoom, shared profile cards, soft transitions respecting reduced motion; panel toggle buttons and outside-click/Escape menu dismissal.
- Input/form/key synchronization is restricted to the same origin. Capture and replay are blocked for password, one-time-code and payment fields recognized by type, autocomplete and name/ID guards. Preview binding checks the actual parent workspace, direct iframe identity and verified frame/document registration; page-created messages are not accepted as binding evidence.
- Local observations are not Lighthouse/CrUX scores, whole-site crawling, DAST or compliance certification. GEO offers no visibility guarantee; zero findings do not establish compliance.

### Norsk bokmål

- Lokal motor uten ekstern analysetjeneste eller ekstra installasjon: mobil + datamaskin som standard, observasjoner av innlasting, DOM-basert SEO, tilgjengelighet med axe og eksperimentell GEO.
- Markdown-kopiering/nedlasting for hver del, rapportspråk, riktige omfang-/sjekkantall, mislykkede/usikre resultater og øktresultater merket som utdaterte når målet endres.
- Zoom rundt midten, felles profilkort, myke overganger med redusert bevegelse; panelknapper som åpner/lukker og menylukking med klikk utenfor/Escape.
- Synkronisering av inndata/skjemaer/tastetrykk begrenses til samme origin. Innsamling og gjengivelse blokkeres for passord, engangskoder og betalingsfelt som gjenkjennes gjennom type, autocomplete og navn/ID. Forhåndsvisningen kontrolleres mot det faktiske overordnede arbeidsområdet, direkte iframe-identitet og bekreftet frame/document-registrering; meldinger opprettet av siden godtas ikke som bevis på tilknytning.
- Lokale observasjoner er ikke Lighthouse-/CrUX-poeng, gjennomgang av hele nettstedet, DAST eller samsvarssertifisering. GEO garanterer ikke synlighet; ingen funn beviser ikke samsvar.

---

## Scan reliability corrections to 1.0.3 - 2026-10-08

The version remains 1.0.3; changes are confined to scan metrics, assessment, reporting and related documentation/tests.

- Separate potential 24px minimum-target spacing concerns from ergonomic 44px advice. Evaluate 24px circles against neighboring target rectangles and other undersized-target circles. Exceptions and real hit areas still require review; this is not automatic WCAG certification.
- Move near-threshold 36–43px suggestions to an optional category, hidden by default with an explicit count/toggle. This cutoff is a product prioritization heuristic, not a WCAG threshold.
- Recognize native input labels, exclude inert/disabled and nested interactive decorations, and collect readable control labels. Do not mistake ellipsis text for a reason to skip actual control size checks.
- Group repeated sibling controls of the same component/style while retaining every selector and device measurement. Keep categories and page URLs separate; group counts no longer pretend each repeated item is an independent problem.
- Improve HTML reports with observation tables, full measurement evidence, export scope and omitted optional counts. Text/JSON reports use the same grouping and categories (JSON schema 3; extension version unchanged).
- Validate circle boundaries, generously spaced footer links, native labels, grouping, optional advice and real CastPost scans alongside browser regressions.

## Scan/report and website corrections to 1.0.3 - 2026-10-08

The extension remains 1.0.3. Changes are limited to scan collection/detectors, report UI, associated tests and website/documentation.

- Stop treating every overflow ancestor as intentional clipping. Preserve small-target checks inside scroll/overflow containers; exclude fully hidden off-canvas content and explicitly truncated text.
- Allow one CSS pixel of rounding tolerance for the 44px touch-target recommendation to avoid reporting 43.99px as a meaningful shortfall.
- Add fixed-height vertical text clipping detection, with measured height evidence.
- Display inspected DOM counts per viewport; keep failed and 5,000-element-limited scans distinguishable from successful zero-finding scans.
- Export an escaped standalone HTML report with URL, version, scan time, devices, scope, failures and filter status. It can be printed to PDF. Enable JSON/copy exports even with zero findings.
- Changelog now reuses the main site shell, typography, theme and language controls. All entries are available in EN/TR/NO, and language/theme choices persist across pages.
- Repair the website topbar with a separate version badge, non-overlapping tracks and responsive navigation.
- Update the website to 1.0.3, add a changelog page and locally hosted English/Turkish videos. Norwegian uses the English video; language switching stops and reloads the selected video.

## Same-version corrections to 1.0.3 - 2026-10-08

No manifest/package version increment. Corrected packages receive a source build ID; the original tag and original release ZIPs remain unchanged.

- Reproduced CastPost failure in both browsers after registering its real /sw.js in a normal tab. Prior clean-profile tests did not cover this case.
- Gate preview navigation on framing-rule readiness and selected-site service-worker removal. The first blocked document cannot run a content-script recovery hook, so cleanup now happens before any iframe request.
- Selected-site worker removal uses Chromium origin filters or Firefox hostname filters. It can affect workers used by normal tabs for the same site; no cookies, localStorage, sessionStorage, IndexedDB or CacheStorage removal is requested. No global cache cleanup is invoked.
- Preview document requests bypass stale HTTP cache headers. Ordinary-tab framing protections remain unchanged.
- Route scroll directly through the verified workspace parent instead of a background runtime round trip; apply instant target scrolling and remove the 120ms scroll input lock.
- Show installed manifest version and source build ID in the workspace; same-URL retry/reload recreates previews and fences previous-document events.
- Test CastPost with a warmed worker, repeated workspace reopening, Chromium browser restart, data-preservation checks and measured scroll relay latency. Publish distinct build-ID assets under the existing 1.0.3 release.

---

## [1.0.3] - 2026-10-08

### Fixed

- Protected Chromium previews now continue loading after page-initiated navigation and reload. Removed the extension-only initiator filter while retaining verified workspace-tab scoping. Chromium exceptions include nested workspace frames; normal browsing tabs retain their protections.
- Firefox uses Manifest V2: Firefox MV3 does not allow webRequest or DNR to relax X-Frame-Options/CSP. The Firefox build removes XFO and only CSP frame-ancestors on direct workspace previews, preserving other directives and cookies.
- Chromium previews recover their viewport identity from the verified workspace parent when cross-site navigation clears window.name, keeping worker isolation and synchronization active.
- URL changes replace preview documents and fence delayed events from the previous page, preventing slow navigation from being canceled by stale reload synchronization.
- Build manifests read the version from package.json. Packaging rejects stale manifests instead of shipping a mismatched build.

### Distribution and regression coverage

- Committed both ready-to-load builds under dist/chromium and dist/firefox; source ZIPs now include them. dist/README.md identifies the correct installation folder for each browser.
- Added real Firefox extension tests, protected document navigation/reload, normal-tab isolation, click synchronization, preview worker isolation and live CastPost checks. Chromium also covers protected navigation and preview-scoped worker registration blocking.
- Updated README, privacy/store text and website browser architecture. GitHub ZIPs remain separate from browser store approval; the Firefox ZIP supports temporary testing, not signed permanent installation.

Service-worker cached or synthetic responses and iframe authentication policies remain browser limitations. Both browser builds defer worker registration until the preview agent verifies its workspace tab, then disables registration and unregisters workers visible in that preview storage partition. Existing controlled previews reload once after unregistering. Normal tabs are untouched; cookies, localStorage, sessionStorage and CacheStorage are retained.

---

## [1.0.2] - 2026-10-08

This maintenance release fixes preview isolation and reload synchronization, improves screenshot completeness, and turns raw responsive detections into reviewable findings.

### Fixed

- Removed the globally scoped framing rule from 1.0.1; direct preview exceptions now require a verified workspace tab. Normal tabs and nested third-party frames are excluded.
- Firefox preserves non-framing CSP directives and all cookie attributes. Chromium's full-CSP removal is confined to direct workspace previews and documented explicitly.
- Removed automatic service worker/cache cleanup, cookie rewriting and storage deletion during refresh. Hard refresh uses browser bypass-cache reload.
- New document epochs preserve synchronization after iframe reload; stale events are rejected. Navigation works independently from click sync; SPA URL changes are detected.
- Input replay uses native setters. Key events reach application listeners; reserved browser shortcuts remain outside synthetic event capabilities.
- Viewport screenshots are tiled at logical size instead of silently clipped or reduced by UI zoom; cancellation, size limits and restoration are included.
- Workspace parsing validates custom profiles, duplicate IDs, finite dimensions and URL schemes. Auto color scheme preserves the site's original theme.
- Removed unsupported fixed RAM/latency claims and corrected shortcut/export documentation.

### Improved Issues panel

- Unique findings vs. per-device occurrences, with duplicate suppression.
- Device/rule/severity/search filters, affected-device highlighting and measured evidence.
- Copy finding, selector or filtered report; export filtered JSON.
- Hidden elements, intentional clipping, ellipsis and inline prose links receive fewer false positives.
- Touch target advice uses 44 CSS pixels on touch profiles and is identified as guidance, not a compliance verdict.
- Scan IDs, pending/failed frames, timestamps and bounded-scan warnings prevent stale or incomplete scans from masquerading as clean results.

### Validation and distribution

Unit/DOM integration tests, TypeScript, lint, Firefox manifest validation and real Chromium extension flows are required by CI. See the commit's Actions results for actual run status. Firefox/ESR and OS-specific manual smoke tests remain necessary; a Chromium result is not Firefox certification.

Browser stores have a separate submission/review process. These GitHub assets do not imply the Chrome Web Store or AMO versions have been updated. The Firefox ZIP is unsigned and can be loaded temporarily for testing.

Known limits: iframe authentication/third-party cookie restrictions and service-worker-served responses can still block a preview; profiles do not emulate hardware DPR or mobile browser engines; screenshots capture the current page viewport, not an arbitrarily long full document. See README for details.

---

## [1.0.1] - 2026-09-24

### Fixed
- **Service Worker & PWA Framing Isolation:** Fixed an issue where websites utilizing Service Workers (such as `castpost.app` with `sw.js`) blocked or failed iframe loading. In Firefox, Service Worker fetch interception caused runtime failures (`sw.js:78`) with unstripped `X-Frame-Options: DENY`. In Chromium, Service Worker `event.respondWith` responses bypassed declarativeNetRequest rules entirely. ViewGrid now automatically clears the target origin/hostname's Service Worker registrations and CacheStorage on URL launch/change via `browsingData`, and disables Service Worker re-registration within preview frames via `world-inject.js`.
- **Subframe Header Stripping on Redirect Chains:** Fixed an issue where `X-Frame-Options` and CSP `frame-ancestors` were not stripped on HTTP 307/302 redirects (such as `castpost.app` redirecting to `/en`).
- **Chromium DNR Dynamic Rules & Max Priority:** Elevated declarativeNetRequest rule priority to 9999 and synchronized persistent dynamic rules (`updateDynamicRules`) alongside session rules, ensuring framing header removal survives browser restarts and extension reload cycles.
- **Workspace Tab ID Auto-Learning:** Workspace tab IDs are now auto-discovered and registered during subframe requests, tab navigation, and initialization, ensuring framing rules apply reliably across all frames.
- **MV3 Storage Persistence:** Preserved active workspace tab state across service worker and event page sleep/wake cycles using `storage.session` and `storage.local` fallback.

### Added
- **Source Code Packaging for AMO:** Automated `viewgrid-<version>-source.zip` packaging for Mozilla Add-on store review and release verification.
- **Prominent Host Permission Banner:** Added a dedicated, non-intrusive banner on top of the workspace canvas when host permissions (`<all_urls>`) are not yet granted, allowing users to grant permission with a single click and automatically reloading all active device frames.
- **Consistent Host Access Detection:** Standardized `hasHostAccess` and `grantHostAccess` across both `<all_urls>` and `*://*/*` origin match patterns for Firefox and Chromium.
- **Cross-Browser BrowsingData Facade:** Added typed `browsingData` facade to `browser.ts` supporting targeted origin/hostname removal of Service Workers and cache across Firefox and Chromium.

---

## [1.0.0] - 2026-09-21

### Added
- **Multi-Viewport Workspace:** Render and test multiple responsive devices side-by-side in a single browser tab with custom widths, heights, and device pixel ratios (DPR).
- **21+ Built-in Device Profiles:** Quick-switch presets covering iPhones, iPads, Galaxy devices, MacBook, 4K desktops, and foldable screens.
- **Visual Comparison Engine:**
  - Dual Split Slider diffing between any two active viewports.
  - Proportional Overlay Curtain with full vertical scroll alignment.
  - Figma Mockup Overlay with opacity controls for sub-pixel design verification.
- **Zero-Echo Synchronization Hub:** Epoch-fenced protocol mirroring scroll, clicks, text typing, navigation, and reloads across viewports without feedback loops.
- **Managed Framing Engine:** Dynamically strips `X-Frame-Options`, `Content-Security-Policy: frame-ancestors`, and COOP/COEP/CORP embedding barriers strictly for workspace `sub_frame` requests.
- **Realistic Device Frames:** Hardware bezels with camera cutouts, speaker grills, and instant portrait/landscape rotation.
- **Per-Viewport User-Agent Spoofing:** Emulates client user-agents per viewport frame for responsive server-side rendering (SSR).
- **High-Resolution PNG Exports:** One-click pixel-perfect export of single viewport devices or the entire multi-device canvas.
- **Responsive Issue Scanner:** DOM inspector scanning viewports for horizontal page overflow, text clipping, and tap targets smaller than 44x44px.
- **Dual Manifest V3 Builds:**
  - Chromium build utilizing Service Workers and DeclarativeNetRequest.
  - Mozilla Firefox build utilizing persistent Event Pages and blocking webRequest filters.
- **Marketing Website:** Official landing page, documentation, and support pages deployed at [viewgrid.sinansarikaya.dev](https://viewgrid.sinansarikaya.dev).

### Security & Privacy
- 100% local browser execution—no telemetry, no external beacons, no remote servers.
- Scoped framing rules that leave all other regular browser tabs untouched.
