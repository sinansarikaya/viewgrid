# Uygulama Planı

## INTERACTION-SCAN-FIX (2026-10-12)

| Paket | Dosya alanı | Bağımlılık | Kabul / doğrulama |
| --- | --- | --- | --- |
| IS-1 | `AnalysisPanel.tsx/css`, `analysis-i18n.ts` | Scan/analysis akış teşhisi | Her sekmede gerçeğe uygun idle/loading/partial/error/cancel durumları; 429 hatası boş SEO/GEO gibi sunulmaz; kontrollü E2E |
| IS-2 | `Checkbox.tsx/css`, unit testi | Mevcut token ve `Icon` | Native input/label/checked/disabled/focus, controlled state, reduced-motion, ek bağımlılık yok |
| IS-3 | `Tooltip`, `Button`, `Sidebar`, `App`, `ViewportCard`, `store`, `scan`, `issues`, reorder/FLIP | IS-1, IS-2 | Pointer passthrough tooltip (250ms), deterministik ID reorder/drag handle/drop indicator/FLIP, reduced-motion, scan izin/no-data/cancel |
| IS-4 | Testler ve dokümanlar | IS-1..3 build | Permission/network/429/missing/retry/cancel, neighbor click, checkbox klavye, order persist, 1280/1920 regresyonu; lint/typecheck/unit/build/web-ext |

URL veya model değişiminde eski tarama durumunun (stale scan state) kalmaması için geçici alanlar temizlenir.

## ICON-GRID-POLISH (2026-10-12)

- **ICON-P1:** Ek ikon bağımlılığı olmadan yerel Feather MIT / Lucide ISC uyarlamaları ortak `Icon` bileşeninde toplandı (varsayılan 16px, 24×24 viewBox, erişilebilir ad ve hover/focus tooltip). Envanter `docs/UI_ICON_INVENTORY.md`, lisanslar `THIRD_PARTY_NOTICES.md` içinde güncellendi.
- **GRID-P2:** Ölçülen başlık/çerçeve boyutlarıyla uniform display scale hesaplanır; Fit geçici override olarak tutulur ve manual zoom'dan ayrıdır. Row, Column ve Freeform düzenleri ile kayıtlı model şeması korunur.
- **QA-P3:** İzole tarayıcı profilleriyle Chromium (`tabs.setZoom/getZoom`) ve Firefox üzerinde %80/%100/%125 gerçek browser zoom, 1280×800 ve 1920×1080 yerleşimleri, unit, lint, typecheck, build ve `web-ext lint` doğrulandı. Firefox %80 frame `innerHeight` 852→853 yuvarlaması ayrı belgelenir; iframe CSS boyutu kesin kontrol edilir.

## UI-REFINE (2026-10-12)

| Paket | Dosya alanı | Bağımlılık | Kabul / doğrulama |
| --- | --- | --- | --- |
| UI-R1 | `App`, `styles`, `ViewportCard`, `core/workspace/fit`, `store`, unit/E2E | Mevcut envanter | Üst kontrol isim/spacing/reflow, grid eşit kart hücresi ve uniform display zoom; kayıtlı ayarlar ve CSS boyut korunur; 1280/1920/320 doğrulaması |
| UI-R2 | `WorkspaceSidebar.module.css`, `WorkspaceActions.tsx/css` | Sidebar/Analysis davranışı | Okunaklı 2×2 panel sekmeleri, collapsed rail, Tools/Sync/Analyze grupları; EN/TR/NO; lint/typecheck |
| UI-R3 | Testler ve dokümanlar | UI-R1, UI-R2 | Chromium ve Firefox gerçek uzantı regresyonu, unit/lint/typecheck/build/web-ext |

## Sürüm ve Modül Planı

Başlangıç paket sürümü 1.0.3. Temel ilkeler: ücretsiz ve açık kaynak (MIT), zorunlu ücretli servis/hesap/barındırma yok, yerel öncelikli çalışma.

| Kimlik / sürüm | Dosya alanı | Amaç ve kapsam dışı | Bağımlılık | Kabul / doğrulama |
| --- | --- | --- | --- | --- |
| BASE-DOC / 1.0.4 | `ROADMAP`, `IMPLEMENTATION_PLAN`, `DECISIONS`, `FEATURE_INVENTORY`, `FEATURE_TEST_MATRIX` | Koddan koruma envanteri ve test kayıtları | Yok | Her özellik kaynak ve test durumuyla kayıtlı |
| BASE-FF / 1.0.4 | `content/agent`, `core/sync`, Firefox E2E ve unit testler | Firefox click-sync doğrulaması ve regresyon | Hazırlık | Yerel fixture Firefox ve Chromium regresyonu |
| UI-SHELL / 1.1.0 | `workspace/App`, `styles`, ortak UI ve çeviriler | Üst navigasyon, collapsible sidebar, ayrı sync, layout/fit/align, status bar | BASE | 1280×800, 1920×1080, dar ekran, klavye, tema/dil/persist E2E |
| UI-CARDS / 1.1.0 | `ViewportCard`, `DeviceFrame` ve CSS | Kompakt başlık, erişilebilir ikincil menü, CSS viewport ile display zoom ayrımı | UI-SHELL | CRUD/rotate/zoom/frame/capture regresyonu |
| DEVICES / 1.2.0 | `DevicePicker`, `core/devices`, `store/types` | Kategoriler, marka/model, multi-select, favorite/recent/custom/group | UI | CSS ölçü kaynakları, reload kalıcılığı, unit ve E2E |
| ANALYSIS-CORE / 1.3.0 | `lib/api`, `lib/validation`, `core/analysis` | Analiz adapter, timeout/retry/cancel/stale; secret paket içine konmaz | BASE | Kontrollü ağ testleri; hatalar sıfır puan değildir |
| ANALYSIS-UI / 1.3.0 | Analiz UI/CSS/i18n | Analiz paneli, engine/conditions/diagnostics | ANALYSIS-CORE, UI | Mobil/masaüstü/ikisi, error/abort/stale akışları |
| FIELD-SEO-A11Y / 1.4.0 | Analiz normalizasyonu ve filtre UI | SEO/a11y kontrolleri ve kategori/önem filtreleri | ANALYSIS | TBT ≠ INP, eksik veri puan değildir |
| REPORTS / 1.5.0 | Rapor şeması, geçmiş, karşılaştırma ve şablonlar | HTML/JSON/print PDF, geçmiş/silme/limit/median/screenshots | ANALYSIS + FIELD | Gerçek export dosyaları render ve XSS/CSP kontrolü |
| REPEAT-CORE / 1.5.0 | `lib/api/repeated-analysis.ts`, `core/analysis/repetition.ts` | İsteğe bağlı 1/3 sıralı ölçüm, ortanca hesabı, 429 sonrası durma | ANALYSIS-CORE | İptal, kısmi hata, kota ve koşul farkı unit testleri |
| GEO / 1.6.0 BETA | Sürümlü kriterler ve UI/doküman | Yerel deneysel crawl/semantic/source/date/schema sinyalleri; sıralama garantisi yok | REPORTS | Sürümlü checklist, unit/E2E ve açıklama |
| RELEASE-GATES | Tüm paketler | Kalite ve güvenlik kapıları | İlgili işler | lint, typecheck, unit, build, `web-ext lint`, Chromium ve Firefox E2E |

### Rapor ve Erişilebilirlik Alt Paketleri

| Kimlik | Dosya alanı | Bağımlılık | Kabul ve doğrulama |
| --- | --- | --- | --- |
| REPEAT-REPORT | `core/reports/repeated.ts` ve unit testi | REPEAT-CORE | Ortanca/sample count, ham turlar, koşul ve durma nedeni, query/içerik redaksiyonu, HTML kaçış/CSP, TR/EN/NO |
| REPEAT-UI | `AnalysisPanel.tsx/css`, `analysis-i18n.ts` | REPEAT-CORE, REPEAT-REPORT | 1/3 tur seçimi, sıralı çalışma/iptal/429 durma, HTML/JSON/PDF E2E |
| UI-CONTRAST | `global.css`, ortak `Button`, picker/panel CSS, `theme-contrast` unit | UI-SHELL | Açık/koyu normal metin ve primary/hover ≥ 4.5:1 kontrast |
| UI-NARROW-FOOTER | `styles.module.css`, `extension.spec.ts` | UI-SHELL | 320×800 durum çubuğu ≤ 72px, 1280/1920 regresyon E2E |
| REPORT-SCREENSHOT | `App.tsx`, `core/reports/screenshots.ts`, panel | REPORTS | İsteğe bağlı yerel viewport PNG, 6MiB/32MP sınırı, URL query redaksiyonu, kalıcı history/ağ aktarımı yok |

## LOCAL-ANALYSIS 1.0.4 (2026-10-14)

Yerel analiz motoru ve panel geçişleri tamamlandı. 332 unit testi, 24 Chromium headed E2E testi ve Firefox yerel akışı geçti; dış audit isteği gözlenmedi. Lint, typecheck, build ve Firefox paket lint doğrulandı. Kurulum ve mimari ayrıntıları `docs/ANALYSIS_SETUP.md` içindedir.
