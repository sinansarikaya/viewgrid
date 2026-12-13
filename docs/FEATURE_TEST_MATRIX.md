# ViewGrid Özellik Test Matrisi

## INTERACTION-SCAN-FIX (2026-10-12)

| Senaryo / ortam / adım | Beklenen | Gerçekleşen / durum | Kanıt |
| --- | --- | --- | --- |
| Chromium izole headed eklenti; Sync tooltip açıkken Devices tıklama | Tooltip tıklamayı engellemez | Geçti; `pointer-events: none` ve komşu işlem açıldı | `interaction-headed-3.log` |
| Chromium gerçek checkbox; Space ve label tıklama | Native checked state değişir | Geçti | `interaction-headed-3.log` |
| Chromium yerel bulgulu / temiz sayfa, Sorunları Tara | Bulgu veya açık bulgusuz sonuç, kapsam bilgisi | Geçti; iki durum ayrı doğrulandı | `interaction-headed-3.log` |
| Chromium dört kart, sağ altı sol üste bırakma | Deterministik sıra, iframe içeriği ve kalıcılık korunur | Geçti; pointerup, yeni sıra, form değeri, storage ve reload; Alt+Arrow ve reduced-motion geçti | `interaction-headed-final.log` |
| Kontrollü analiz 429/ağ/503/eksik yanıt/45s timeout/iptal, tüm sekmeler | Hata boş başarılı sonuç gibi görünmez; otomatik retry yok | Geçti; her hata başına tek istek, 429 yalnız manuel retry ile ikinci istek | `interaction-headed-final.log` |
| Gerçek CastPost dört iframe ve yerel Sorunları Tara | Gerçek içerik yüklenir, tarama kapsamı ve sonuç görünür | Geçti; site içeriğine müdahale edilmedi | `chromium-evidence.json` |
| Firefox tooltip/checkbox/scan/reorder senaryoları | Chromium ile ayrı gerçek eklenti doğrulaması | Baseline click-sync, 6 gerçek browser zoom, consent ve tooltip/checkbox/tarama geçti | `interaction-firefox-retest.log` |
| Gerçek PSI/CrUX | Gerçek ölçüm, kota veya anahtar engeli açık | Engelli (429 / CrUX anahtarı yok); mock başarı gerçek servis sayılmaz | `docs/ANALYSIS_SETUP.md` |

## ICON-GRID-POLISH kabul kayıtları (2026-10-12)

| Senaryo / ortam, ön koşul ve adım | Beklenen | Gerçekleşen / durum | Kanıt |
| --- | --- | --- | --- |
| Chromium gerçek extension, izole headed X11, 1280×800 ve 1920×1080; tabs API %80/%100/%125 zoom + Fit | Tüm grid kartları ve iframe uniform ölçeği canvas içinde; CSS 393×852 / 820×1180 / 1280×800 / 1920×1080 sabit; wrapper scrollbarsız | Geçti (6 ölçüm); native screenshot boyutu doğrulandı | `icon-final-headed.log` |
| Fit ikon/metin aralığı ve kontrol assetleri | İkon/metin üst üste gelmez; yerel SVG yüklenir, pageerror/asset hatası yok | Geçti (6 zoomda ≥ 6 CSS px aralık, 0 hata) | `icon-final-headed.log` |
| Chromium dar gerçek pencere | Kontroller reflow olur, yerleşimler korunur; tooltip hover/focus | Geçti; 640px pencere boyutunda Grid/Row/Column/Freeform CSS boyutları sabit | `chromium-evidence.json` |
| Chromium koruma E2E | CRUD, rotasyon, custom/fav/group/kalıcılık, sidebar, compare, issues, nav, scroll/click, screenshot ve kontrollü analiz | Geçti (32 test; 1 isteğe bağlı canlı CastPost testi atlandı) | `icon-accepted-e2e.log` |
| Firefox gerçek ZIP addon, headed izole X11, baseline ve 6 browser zoom | Click-sync, protected nav, reload, normal tab, SW, version, onay; SVG, tooltip, 4 layout ve CSS ölçüsü korunur | Geçti; %80 Firefox `innerHeight` 852→853 1px yuvarlaması ayrı kaydedildi, iframe CSS 852 kesin | `icon-firefox-final.log` |
| Firefox kontrollü analiz (BiDi runner) | PSI 200 lab/field ayrı, 429 tek istek/puan yok, dış istek 0 | Geçti (headless transport regresyonu; canlı servis kanıtı değil) | `icon-firefox-bidi.log` |
| Fit state ve tooltip karma pointer/keyboard | Fit model/persist'i değiştirmez; manual/loadSaved temizler; hoverable/focus/Escape/blur | Geçti (3 fit-state, 5 fit-geometry, 3 tooltip unit testi) | `tests/unit/workspace-fit-state.test.ts`, `tooltip.test.ts`, `workspace-fit.test.ts` |
| Genel kalite kapısı | Lint, typecheck, unit, iki build, `web-ext lint` | Geçti (269 unit / 31 dosya; `web-ext lint` 0 error, 0 notice) | `icon-final-unit.log`, `icon-final-webext.log` |

Yeni ikon fontu veya harici asset indirmesi yoktur; lisanslar `THIRD_PARTY_NOTICES.md` üzerinden iki dağıtıma kopyalanır.

## UI-REFINE kabul kayıtları (2026-10-12)

| Senaryo / ortam ve adımlar | Beklenen | Gerçekleşen / durum | Kanıt |
| --- | --- | --- | --- |
| Chromium gerçek eklenti, tam E2E | CRUD, custom/group/recent/fav, compare, issues, capture, sync, nav, analiz mock ve kalıcılık | 32 geçti (1 isteğe bağlı canlı CastPost atlandı) | `ui-refine-regression-complete.log` |
| Grid display / CSS / kayıt | 1920 fit, x/y uniform scale, manual %50 storage write + reload | Dengeli yükseklik (< 1.4 oran), CSS ölçüsü sabit, manual zoom korunur: Geçti | `tests/e2e/extension.spec.ts`, `tests/unit/workspace-fit.test.ts` |
| Kısa pencere panel/klavye | 640×480 GEO `scrollIntoView` + click + Escape; collapse focus + Enter, Devices expand | Geçti | `tests/e2e/extension.spec.ts` |
| Chromium 1280/1920/320, light TR | Fit, menü, minimize/restore, sidebar kalıcılığı, tema/dil | Geçti | `ui-refine-evidence/` |
| Firefox gerçek geçici addon | Yerel ZIP; 4 frame, click, protected nav, reload, normal tab, SW, version, onay | Geçti | `ui-refine-firefox-retest.log` |
| Firefox UI gerçek CSS 1280×800 / 1920×1080 | Row/Grid/Fit, logical dims assert | Geçti | `ui-refine-firefox-retest.log` |
| Firefox kontrollü analiz | Native BiDi 200/429, deny proxy | Geçti (canlı Google değil) | `ui-refine-firefox-analysis.log` |
| Görünür Chromium canlı CastPost | Ayrı profil, sandbox açık, 4 iframe h1, Row/Grid/Fit, 32px ölçüm | Geçti | `ui-refine-visible-complete.log` |
| Unit/lint/typecheck/build/`web-ext` | Tüm unit ve iki target | 262 unit / 29 dosya, lint/typecheck/build geçti | `ui-refine-unit-complete.log` |

Bu matris, kod tabanındaki mevcut özellikler ve testler (`tests/unit/*`, `tests/e2e/*`) temel alınarak hazırlanmıştır.

> **Kural:** Unit, gerçek eklenti ve manuel sonuçlar ayrı değerlendirilir. Bir screenshot, capture özelliğinin test edildiği anlamına gelmez.

## Yeniden Test Kayıtları (2026-10-11 / 2026-10-12)

| Özellik / ortam ve adımlar | Beklenen | Gerçekleşen / durum | Kanıt |
| --- | --- | --- | --- |
| Firefox gerçek addon, BiDi controlled 200/429 | TBT ve saha INP ayrı; 429 puan değil; dış Google isteği yok | Geçti (210ms/180ms, tek 429 isteği, 0 proxy girişimi) | `firefox-analysis-bidi.log` |
| Chromium üç tur/iptal/kota/PNG rapor | Medyan 2000ms, 3 örnek; 429 ve iptal sonrası durma; 393×852 gerçek PNG yalnız raporda | 4 test geçti | `repeated-screenshot-e2e-retest.log` |
| Sidebar reorder/hide/show/named workspace | ID/sıra/reload ve yeniden görünürlük korunur | Geçti | `preservation-groups-workspace.log` |
| Cihaz çoklu grup/recent/duplicate | Grup reload kalıcı, iki tekrar yeni ID | Geçti | `preservation-groups-workspace.log` |
| Tasarım PNG/opacity/difference/remove | Katman ayarı uygulanır, site h1 değişmez | Geçti | `figma-overlay-e2e-retest.log` |
| Bütün unit ve storage race | 260 test, concurrent save/clear sırası, redaksiyon | Geçti (29 dosya) | `tests/unit/analysis-history.test.ts` |
| Layout/fit/align reload | Row/Column/Freeform/Grid CSS ölçüsü sabit; center/space-between kayıtlı | Geçti | `layout-alignment-retest.log` |
| Dar ekran footer / shell | 320×800 footer ≤ 72px; 1280/1920 ve layout kalıcılığı | Geçti (`border-box` düzeltmesi sonrası) | `footer-layout-final.log` |
| M-08 Firefox click-sync | Firefox paket ZIP yerel GeckoDriver; korumalı sayfa reload sonrası sayaç tıklama | Geçti (dört iframe sayacı tam 1) | `firefox-v104-final.log` |
| M-18/M-19 Firefox framing/worker | Workspace protected preview, normal tab blocked, iframe SW kayıt denemesi | Geçti | `firefox-v104-final.log` |

---

## 1. Mevcut Özellikler Test Matrisi (v1.0.x)

| No | Özellik / Alan | Test Senaryosu | Beklenen Sonuç | Test Kaynağı |
| --- | --- | --- | --- | --- |
| M-01 | Viewport CRUD | Ekleme, çoğaltma, gizleme ve 16 limit kontrolü | 16'dan fazla eklenemez; çoğaltılan yeni ID alır; gizlenen görünmez | `tests/unit/layout.test.ts`, `tests/unit/serialize.test.ts` |
| M-02 | Viewport Reorder | Sürükle-bırak ile kart yer değiştirme | Dizi elemanları doğru sıraya geçer, ID'ler korunur | `tests/unit/layout.test.ts` |
| M-03 | Ölçü & Yönelim | Portre ve manzara eksen değişimi | Boyutlar en/boy takas edilir | `tests/unit/layout.test.ts` |
| M-04 | Zoom & Fit to Screen | Görsel zoom ölçekleme ve ekrana sığdırma | Zoom 0.1–3.0 arasına kırpılır (`clampZoom`); pencereye uygun zoom hesaplanır | `tests/unit/layout.test.ts`, `tests/unit/workspace-fit.test.ts` |
| M-05 | Donanım Kasası | `DeviceFrame` SVG ve çerçeve render | Donanım çerçeveleri profil türüne göre doğru ölçekle çizilir | `src/ui/workspace/DeviceFrame.tsx` |
| M-06 | Yerleşim Modları | Grid, Row, Col ve Free-form tuval | Izgara sütunları doğru hesaplanır; snap kılavuzları 10px eşikle hizalar | `tests/unit/layout.test.ts` |
| M-07 | Scroll Senkronizasyonu | Oran bazlı kaydırma eşitleme | Sayfa yükseklik farkına rağmen oransal olarak aynı yere kaydırılır | `tests/unit/sync.test.ts`, `tests/unit/agent-integration.test.ts` |
| M-08 | Tıklama Senkronizasyonu | CSS seçici ve normalize koordinat eşitleme | Diğer viewport'ta aynı seçiciye veya koordinata tıklama tetiklenir | `tests/e2e/firefox_extension.py`, `tests/e2e/extension.spec.ts` |
| M-09 | Form ve Girdi Eşitleme | Input ve Checkbox senkronizasyonu | Hassas alanlar hariç diğer pencerelerde değerler eşitlenir | `tests/unit/sync.test.ts` |
| M-10 | Senkronizasyon Döngü Koruması | Echo fırtınalarını ve geri beslemeyi önleme | `LoopGuard` monotonic seq ve epoch fencing ile döngüyü önler | `tests/unit/sync.test.ts` |
| M-11 | Dual Split Karşılaştırma | İkili bölücü perde ile karşılaştırma | Her iki görünüm tek sahnede belirtilen oranda kesilerek gösterilir | `tests/unit/compare-split-layout.test.ts` |
| M-12 | Tasarım Mockup Katmanı | Görsel yükleme, opacity ve karışım modu | Tasarım iframe üzerine saydam olarak bindirilir | `src/ui/workspace/CompareModal.tsx` |
| M-13 | Yatay Taşma Taraması | Sayfa taşması ve sorun tespiti | `scrollWidth > innerWidth` durumunda bulgu ve taşan eleman listesi üretilir | `tests/unit/issues.test.ts`, `tests/unit/metrics.test.ts` |
| M-14 | Kırpılan Metin Taraması | `overflow: hidden` metin kesilmeleri | Görünmeyen kırpılmış metin raporlanır | `tests/unit/issues.test.ts` |
| M-15 | Dokunma Hedefi & Aralık | Küçük butonlar ve aralık çakışması | SC 2.5.8 24px çakışmaları ve ergonomik 44px önerileri ayrıştırılır | `tests/unit/target-spacing.test.ts` |
| M-16 | Tekil Viewport Ekran Görüntüsü | Görünür alan kırpma (Kısayol: `c`) | Belirlenen viewport alanından PNG üretilir | `tests/unit/capture.test.ts`, `tests/e2e/extension.spec.ts` |
| M-17 | Parçalı Tam Sayfa Yakalama | Ekrandan büyük viewport capture | Parçalar alınıp 32MP altında birleştirilir | `tests/unit/capture-tiles.test.ts` |
| M-18 | Framing & Başlık Temizleme | XFO ve CSP `frame-ancestors` kaldırma | Workspace/overlay preview yüklenir; normal tab korumaları sürer | `tests/e2e/extension.spec.ts`, `tests/e2e/firefox_extension.py` |
| M-19 | Service Worker İzolasyonu | İframe'lerin SW önbelleğine takılmaması | Service Worker iframe isteklerine müdahale edemez | `tests/unit/security-and-lifecycle.test.ts` |
| M-20 | Çoklu Dil (i18n) | `tr`, `en`, `no` dilleri arasında geçiş | UI metinleri eksiksiz çevrilir; tarayıcı dili doğru algılanır | `tests/unit/i18n.test.ts` |
| M-21 | Çalışma Alanı Depolama | Workspace save/load ve persist | Ayarlar ve özel cihazlar `storage.local` üzerinden geri yüklenir | `tests/unit/serialize.test.ts` |

---

## 2. Kontrollü Doğrulama ve Yerel Analiz (v1.0.4)

| Özellik / senaryo | Ortam / adım | Sonuç | Durum |
| --- | --- | --- | --- |
| Analiz girdi, timeout/retry/cancel/stale, field/lab, history, report | Yerel Vitest (mock yanıtlar) | 68 test geçti; başarısızlık puan olmaz, TBT/INP ayrıdır | Geçti |
| Cihaz kaynak durumu | Unit (`device-catalog.test.ts`) | 8 test geçti | Geçti |
| Analiz consent/eskime/quota UI ve cihaz filtre/favori kalıcılığı | Chromium gerçek eklenti | Onaysız istek yok; filtre ve favoriler reload sonrası korunur | Geçti |
| Kontrollü analiz UI geniş kapsam (filtre, history, delete, Escape, export, TR/EN/NO, light) | Chromium gerçek eklenti (5 kalıcı E2E) | Geçti (canlı dış servis çağrısı yok) | Geçti |
| Kontrollü rapor dosyaları (HTML/JSON/PDF) | HTML/JSON/PDF E2E | Güvenli HTML escape, CSP uyumu, taşma yok | Geçti |
| Tekrarlı ölçüm UA doğruluğu | Kontrollü unit | 36 test geçti | Geçti |
| Açık/koyu token kontrastı | Unit (`theme-contrast.test.ts`) | Seçilen renk çiftlerinde ≥ 4.5:1 | Geçti |
| Rapor screenshot güvenlik sınırı | Unit | Query redaksiyonu, HTML escape, 32MP sınırı | Geçti |

## LOCAL-ANALYSIS 1.0.4 (2026-10-14)

Yerel analiz motoru ve panel geçişleri tamamlandı. 332 unit testi, 24 Chromium headed E2E testi ve Firefox yerel akışı geçti; bir isteğe bağlı canlı CastPost testi atlandı. Dış audit isteği gözlenmedi. Lint, typecheck, build ve `web-ext lint` (0 hata) geçti. Kurulum ayrıntıları `docs/ANALYSIS_SETUP.md` içindedir.
