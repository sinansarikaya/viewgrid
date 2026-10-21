# Chrome kullanıcı sayısı ve rakip araştırması — 21 Ekim 2026

Durum: Kamuya açık metrikler ve mevcut kaynak incelemesi tamamlandı; gerçek kaldırma nedeni **Blocked: tarih serisi eksik**. Ürün, mağaza ve veri toplama davranışı değiştirilmedi.

## Kesinleşen gözlemler

- Kullanıcı yaklaşık bir hafta önce Chrome'da 8, şimdi 5 kullanıcı gördüğünü bildirdi. Güncel 5 sayısı hem geliştirici paneli görüntüsünde hem herkese açık mağazada var. Önceki 8 için tarihli kayıt yok.
- Chrome geliştirici görüntüsü sürüm **1.0.4**, yayımlandı/herkese açık ve 14 Ekim son güncelleme gösteriyor. 21 Ekim'deki canlı mağaza HTTP yanıtı **1.0.4**, 5 kullanıcı ve 15 Ekim güncelleme tarihi gösteriyor. Gönderim/panel tarihi ile mağaza tarihi eşit varsayılmadı.
- Firefox görüntüsü ve aynı gün resmi AMO API yanıtı: **9 average_daily_users**, **4 weekly_downloads**, sürüm **1.0.4**. Ekrandaki 4 indirme, kullanıcının hatırladığı önceki 4 aktif kullanıcıyla aynı metrik değildir.
- README/TASKS içindeki “Chrome incelemesi bekliyor” kaydı geçmiş durumu anlatıyor; güncel sürüm farkı kanıtı değildir.
- Chrome resmi belgeleri haftalık Users, günlük yükleme ve kaldırmaları ayrı açıklar; Users ürün içindeki aktif kullanım ölçümü değildir. Firefox API alanı günlük ortalama kullanıcıdır. Aynı kişiler ve aynı zaman aralığı varsayılamaz.
- 8→5 aritmetik olarak %37,5 düşüştür; üç birimlik ve tek karşılaştırmalı değişim tek başına kalıcı eğilim, memnuniyetsizlik, Firefox'a geçiş veya üç kaldırma kanıtı değildir.

Kaynaklar: [Chrome metrikleri](https://developer.chrome.com/docs/webstore/metrics), [AMO API alanları](https://mozilla.github.io/addons-server/topics/api/addons.html), [canlı Firefox API](https://addons.mozilla.org/api/v5/addons/addon/viewgrid-responsive-viewer/), [Chrome mağaza kaydı](https://chromewebstore.google.com/detail/hmlhooeamfmhdeichnghcklahfgimgef).

## Teknik inceleme: davranış var, kayıpla nedensellik yok

| Gözlem | Kaynak | Kullanıcı açısından araştırılacak etki |
| --- | --- | --- |
| Chromium MV3 service worker; Firefox MV2 background script | `scripts/manifest.mjs:9–94` | Chrome'un arka plan yaşam döngüsü için yeniden açma/uzun bekleme testi gerekli. Statik fark bir hata kanıtı değildir. |
| Chromium workspace alt çerçevelerinde tüm CSP yanıt başlıkları kaldırılıyor; normal sekmeler kapsam dışı | `src/core/security/framing.ts:10–35` | İç içe çerçeveli/oturum isteyen gerçek sitelerde davranış farkı incelenmeli. Firefox yalnız doğrudan önizlemelerde framing yönergesini gevşetiyor. |
| Seçilen sitenin service worker kayıtları kaldırılıyor; Chromium origin, Firefox hostname ile kapsamlanıyor | `src/core/security/preview.ts:8–12`, `src/platform/browser.ts:362–370`, README | Normal sekmedeki offline/PWA davranışını etkileyebilir. Bu yalnız Chrome'a ait bir risk değildir; Chromium kapsamı daha dar olabilir. Cookie/storage silindiği iddia edilmedi. |
| Görüntü yakalama parçalara ayrılıyor, her parçada 550 ms bekliyor; 32 MP sınırı ve boyut değişimi iptali var | `src/ui/workspace/capture.ts:10–62` | Büyük cihazlarda bekleme veya beklenmedik kesilme ihtimali için gerçek headed ölçüm gerekli. Başka sekmeye geçiş, pencere boyutu ve çoklu yakalama senaryoları denenmeli. |
| Her iki hedef geniş site izinleri ve tüm çerçevelerde content script kullanıyor | `scripts/manifest.mjs` | İzin güveni/ilk kullanım anlaşılabilirliği incelenmeli; izin uyarısının bu üç değişime sebep olduğuna dair veri yok. Chromium manifestinde debugger izni yok. |

Öncelik yeni özellik eklemekten önce ilk açılış → site yüklenmesi → senkron etkileşim → PNG alma akışını yayımlanmış Chrome paketiyle doğrulamak. Kaynak HEAD'i ile mağaza paketinin aynı baytlar olduğu kanıtlanmadı. Gerçek headed tarayıcı testi bu araştırmada yapılmadı.

## Rakipler: eşit kategorilerle karşılaştırma

Rakip özellikleri üreticilerin güncel belgelerinde beyan ettikleridir; bu ürünler kurulup davranış testinden geçirilmedi. Kullanıcı sayısı ve puanlar siteler arasında tutarsız olabildiğinden pazar payı hesabı yapılmadı. Eski `docs/COMPETITIVE_ANALYSIS.md` planlanmış V2/V3 özelliklerini de içerdiği için güncel uygulama matrisi olarak kullanılmadı.

| Rakip ve kategori | Doğrulanan teklif | ViewGrid karşılığı / farkı |
| --- | --- | --- |
| [Responsive Viewer](https://responsiveviewer.org/) — doğrudan uzantı | Çoklu ekran, sync, tasarım görüntüsü katmanı, ekran görüntüsü işaretleme; [webde deneme](https://try.responsiveviewer.org/) | Çoklu ekran/sync/tasarım katmanı zaten var. Ekran görüntüsüne ok/metin çizme editörü ve kurmadan etkileşimli deneme, mevcut ViewGrid kaynak/README incelemesinde doğrulanamadı. Bunlar öncelikli boşluk adayları. |
| [Window Resizer](https://dev.coolx10.com/window-resizer/) — daha dar kapsamlı uzantı | Ölçü önayarları, klavye kullanımı, canlı ölçüm, ayar senkronizasyonu/aktarımı | ViewGrid zaten özel boyut, kısayol ve yerel çalışma alanı sunuyor. Tarayıcılar arası/bulut ayar senkronizasyonunu var saymıyoruz. Bir özellik uğruna zorunlu hesap eklenmemeli. |
| [Responsively](https://responsively.app/) — ücretsiz masaüstü tarayıcı alternatifi | Birleşik öğe inceleyicisi, cihazların tam sayfa görüntüleri; [resmi depoda MCP](https://github.com/responsively-org/responsively-app) | ViewGrid'in bulgu vurgulaması tam bir birleşik canlı inspector değildir. Yakalama görünüm boyutuyla sınırlı; uzun belge tam sayfa yakalama ve MCP kontrol arayüzü mevcut uygulamada doğrulanmadı. Ayrı masaüstü kurulum maliyeti var. |
| [Polypane](https://polypane.app/docs/) — masaüstü tarayıcı alternatifi | [DPR/UA/ağ ve medya özelliği emülasyonu](https://polypane.app/docs/emulation/), CSS breakpoint ve session araçları | ViewGrid CSS viewport boyutu sağlar; DPR metadata olması gerçek emülasyon değildir. Bu yetki farkı uzantıya küçük bir eklemeyle kapanmaz. İki ürün de gerçek Safari/iOS donanımının yerine geçmez. |
| [Sizzy](https://sizzy.co/) — masaüstü tarayıcı alternatifi | Cihaz başına cookies/cache/storage oturumu, birleşik console/API araçları ve koşul simülasyonları | ViewGrid'in aynı origin önizlemeleri bağımsız kullanıcı oturumu garantisi sunmuyor. İzole çoklu hesap akışı büyük mimari iş; üç kişilik düşüş nedeniyle doğrudan öncelik verilmemeli. |

### Mevcut güçlü yanlar ve öncelik

ViewGrid'de zaten 21 cihaz profili, 16 viewport'a kadar yerleşim, ayrı açılıp kapanabilen sync kanalları, PNG/SVG tasarım katmanları, yerel SEO/axe/GEO analizi, kanıtlı bulgu raporları ve üç dil var. Çoklu ekran veya overlay yeniden geliştirilmemeli. Ücretsiz/açık kaynak, Firefox desteği ve harici analiz hesabı gerektirmemesi korunmalı; rakiplerin hepsinde bulunmadığı iddia edilmedi.

1. **P0 — Ölçümü ve Chrome temel akışını doğrula.** Son 28 günlük yükleme/kaldırma, haftalık Users ve sürüm dağılımı; yayımlanmış pakette site/login/capture ve yeniden açma senaryoları. Müşteri kaybına dair en yüksek bilgi kazancı burada.
2. **P1 — İlk değere ulaşmayı kolaylaştır.** Kısa yönlendirme, örnek siteyle anlaşılır başlangıç ve gerekirse web demosu. Mağaza açıklaması mevcut özellikleri zaten içeriyor; “özellikler hiç görünmüyor” sonucu çıkarılmadı. Açıklama yoğunluğu ve ilk ekran anlaşılabilirliği kullanılabilirlik hipotezidir.
3. **P1/P2 — Paylaşılabilir bulgu akışı.** Önce hafif ok/metin işaretleme ve anlaşılır çıktı; ardından gerçek talep doğrulanırsa uzun sayfa yakalama/birleşik inspector. Ağ emülasyonu, çoklu izole oturum ve MCP için ayrı fizibilite gerekir.

Hiçbir rakip özelliğinin mevcut düşüşü açıkladığı kanıtlanmadı. Bu liste uygulanmış özellikler değil, araştırmadan çıkan önerilerdir.

## Doğrulama ve açık engeller

- **Pass:** `pnpm exec vitest run tests/unit/security-and-lifecycle.test.ts` — 1 dosya, **7 test geçti**, 21 Ekim'de yeniden çalıştırıldı. Kanıt: `.ai-team/research/chrome-retention-20261021/security-and-lifecycle-test.log`.
- **Pass:** Kullanıcı görüntüleri ile canlı kamuya açık Chrome HTML ve Firefox API alanlarının çapraz kontrolü. HTML/API kopyaları aynı araştırma klasöründe.
- **Blocked:** Bağlı tarayıcıda geliştirici paneline `Page.navigate` çağrısı `Not allowed` döndürdü. Özel Analytics okunmadı. Oturum anahtarı dosyaya/komuta/Git'e eklenmedi.
- **Blocked:** Kaldırma/yeniden yükleme, devre dışı durumları ve sürüm kırılımına ilişkin tarih serisi yok. Ürün telemetrisi bulunmadığından kullanıcıların hangi özellikte ayrıldığı ölçülemiyor; yeni telemetri eklenmedi.
- **N/A:** Ürün değişmediği için tam build/lint ve geniş regresyon tekrarı yapılmadı. Canlı E2E, performans veya rakip ürün işlev testi Pass sayılmadı.

Gerekli sonraki veri: aynı son 28 günlük aralıkta Chrome **Installs & Uninstalls**, **Weekly Users** ve mevcutsa **enabled/disabled + sürüm dağılımı** ekranı/CSV; önceki 8'in yaklaşık tarihi ve kendi test profillerindeki değişiklikler. Kaldırma artışı görülse bile nedenini belirlemek için geri bildirim veya yeniden üretilebilir hata gerekir. Sıfır kaldırma tek başına tüm alternatif nedenleri elemez.

Araştırma kanıtları ve görev kayıtları: `.ai-team/research/chrome-retention-20261021/` ve `.ai-team/tasks/chrome-retention-*-20261021/`. Özel ekran görüntüleri ve çalıştırıcı kayıtları Git'e eklenmedi.

### Gerçek ekip yürütme sonucu

- `qa-expert` / `chrome-retention-technical-20261021`: 300 saniyelik zaman aşımı; geçerli sonuç yok, **failed**.
- `data-analyst` / `chrome-retention-metrics-20261021`: çıktı üretildi, ancak doğrulanmamış kontrol ve eski Chrome yayın bilgisini güncel kabul etmesi nedeniyle **failed**, liderce reddedildi. Reddetme kaydı `metrics-leader-rejection.json`; çıktının sürüm/nedensellik iddiaları rapora alınmadı.
- `ux-researcher` / `chrome-competitor-review-20261021`: salt okunur sözleşmede CLI'nin `RunCommand` izni otomatik reddedildi, **blocked**. Güvenlik/izin geçişi açılmadı ve yeniden deneme zinciri kurulmadı.
- Yukarıdaki araştırma ve 7 test liderin doğruladığı kanıtlardır. Başarılı bağımsız uzman/reviewer kabulü yapıldığı iddia edilmez. Ekip çalıştırıcısının salt okunur kaynak incelemesindeki izin uyumu ayrıca düzeltilmesi gereken altyapı maddesidir; bu araştırma sırasında ortak ai-team sistemi değiştirilmedi.
