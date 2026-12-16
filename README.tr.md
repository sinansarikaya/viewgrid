# ViewGrid · 1.1.0

[English](README.md) · [Türkçe](README.tr.md) · [Norsk bokmål](README.no.md)

[Website](https://viewgrid.sinansarikaya.dev/) · [Chrome Web Store](https://chromewebstore.google.com/detail/viewgrid-%E2%80%94-responsive-vie/hmlhooeamfmhdeichnghcklahfgimgef) · [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/viewgrid-responsive-viewer/) · [Video](https://www.youtube.com/watch?v=_FT-YnLnB_w) · [Releases](https://github.com/sinansarikaya/viewgrid/releases)

![ViewGrid çalışma alanı (CastPost)](website/public/screenshots/workspace.png)

[1.1.0 tanıtım videosunu YouTube'da izle](https://www.youtube.com/watch?v=_FT-YnLnB_w)

**Yerel analiz**

![ViewGrid yerel analiz (CastPost)](website/public/screenshots/local-analysis.png)

**Görünümleri karşılaştırın**

![ViewGrid karşılaştırma (CastPost)](website/public/screenshots/compare.png)

**Telefon, tablet ve masaüstü düzenlerini tek sekmede yan yana test edin veya baktığınız sayfanın üstünde tek bir cihaz açın.** ViewGrid, Chromium ve Firefox için ücretsiz, açık kaynaklı bir tarayıcı eklentisidir. Arayüz ve raporlar Türkçe, İngilizce ve Norveççe Bokmål sunulur.

- **Sayfa üstü cihaz:** açık sitenin üstünde sürüklenebilir tek cihaz. Eklenti panelinden, `Alt+Shift+D` (`Cmd+Shift+D` macOS) ile veya sağ tık menüsünden açılır; sayfa üstü cihaz ile çoklu görünüm çalışma alanı arasında istenen anda geçilir.
- **Yeniden tasarlanan çalışma alanı:** 32 hazır cihaz profili (telefon, tablet, dizüstü, masaüstü, saat ve geniş ekran), 5 hazır set, özel boyutlar ve 16'ya kadar görünüm; yakınlaştırma ve kaydırmalı cihaz odaklı tuval, Denetleyici paneli, odak modu, tuval haritası, tuval rengi, cihaz grupları, yerleşim modları ve yön değiştirme.
- **Senkronizasyon:** ayrı ayrı açılıp kapatılabilen kaydırma, tıklama, gezinme, yenileme, giriş/form ve tuş senkronizasyonu; yerel kayıtlı çalışma alanları ve ayarlar.
- **Cihaz başına mobil sinyaller:** önizleme içinde isteğe bağlı `navigator.userAgent`, `navigator.platform`, ekran ölçüsü, dokunma ve `pointer`/`hover` `matchMedia` sinyalleri. HTTP istek başlıkları ve CSS medya sorguları değişmez.
- **Karşılaştırma ve not ekleme:** bölünmüş, perde ve yan yana karşılaştırma, piksel farkı görünümü, ekran görüntüsü not editörü ve dışa aktarılan PNG/SVG tasarım katmanı. Figma API entegrasyonu değildir.
- **Ekran görüntüsü ve video kaydı:** tek görünüm PNG, tam sayfa görünüm yakalama, çerçeveli cihaz mockup'ı ve görünür tuval yakalama (büyük görünümlerde parçalı yakalama, 32 megapiksel sınırı ve Escape ile iptal). Biten ekran paylaşımı kayıtları yerel editörde açılır: kırpma, 1x/1.5x/2x hız ve WebM veya MP4 dışa aktarma (MP4 yalnız destekleyen tarayıcılarda).
- **Duyarlı tasarım bulguları:** cihaz, ölçüm ve selector kanıtlı gruplu bulgular, filtreler ve öğe vurgulama; Markdown kopyalama, JSON ve yazdırılabilir HTML raporları. Benzersiz bulgu ve cihaz tekrarları ayrı gösterilir; isteğe bağlı ergonomi önerileri ayrı tutulur.
- **Eklentiye paketlenen yerel analiz:** mobil, masaüstü veya varsayılan olarak ikisi; yükleme gözlemleri, DOM tabanlı SEO, axe erişilebilirlik kontrolleri ve deneysel GEO sinyalleri. Her bölüm kendi Markdown kopyalama ve indirmesini sunar. Sonuçlar oturumda korunur, hedef değişince eski olarak işaretlenir; kapsam ve başarısız kontroller görünürdür.

**Kurulum:** `viewgrid-1.1.0-chromium.zip` veya `viewgrid-1.1.0-firefox.zip` ile `SHA256SUMS` dosyasını Releases'ten alın. Chromium'da ZIP'i açın, `chrome://extensions` → Geliştirici modu → Paketlenmemiş öğe yükle. Firefox'ta `about:debugging#/runtime/this-firefox` → Geçici eklenti yükle → `manifest.json`; yeniden başlatınca kaldırılır. Kalıcı Firefox kurulumu için imzalı AMO paketini kullanın. Kaynak paket (`viewgrid-1.1.0-source.zip`) `dist/chromium` ve `dist/firefox` çıktılarını üretir. GitHub paketleri ile mağaza incelemesi ayrıdır; mağazalardaki önceki sürüm 1.1.0 incelemesi tamamlanana kadar kalabilir.

**Sınırlar ve güvenlik:** Analiz için harici API, Google/CrUX isteği, hesap veya ek motor kurulumu gerekmez. Yerel gözlemler Lighthouse skoru veya gerçek kullanıcı Core Web Vitals verisi değildir; tam site crawl, DAST ve uygunluk sertifikası sunulmaz. GEO sinyalleri sıralama veya yapay zekâ görünürlüğü garantisi değildir. Sıfır bulgu uygunluğu kanıtlamaz; tarama limitleri, gölge DOM ve iç içe çapraz origin çerçeveler kapsama engeli olabilir.

Giriş/form/tuş senkronizasyonu aynı origin ile sınırlandırılır. Tür, autocomplete ve ad/ID üzerinden tanınan parola, tek kullanımlık kod ve ödeme alanlarında yakalama ve uygulama engellenir. Önizleme bağlantısı gerçek üst çalışma alanı (veya doğrulanmış sayfa üstü çerçeve), doğrudan iframe kimliği ve doğrulanmış frame/document kaydıyla kontrol edilir; sayfanın kendi oluşturduğu mesajlar bağlantı kanıtı sayılmaz.

Eklentide telemetri ve bulut proxy yoktur; seçtiğiniz siteler olağan ağ isteklerini yapar. Çerçeveleme istisnaları doğrulanmış çalışma alanı sekmeleri veya etkin bir sayfa üstü cihaz ile sınırlıdır: çalışma alanı sekmelerinde Firefox doğrudan önizlemede XFO ve CSP `frame-ancestors` kaldırır; Chromium iç içe çerçeveler dahil çalışma alanı alt çerçevelerinde XFO ve tüm CSP yanıt başlıklarını kaldırır. Sayfa üstü cihazda Chromium yalnızca o sekmedeki sitenin alt çerçevelerinde XFO ve CSP kaldırır, ayrıca eklentinin veya sitenin kendisinin başlattığı o siteye giden isteklerde XFO kaldırır; Firefox kendi kapsamlı kurallarını kullanır ve cihaz kapanınca kurallar silinir. Normal sekmelerin çerçeveleme korumaları korunur. Çalışma alanı önizlemesi yüklenmeden seçili sitenin service worker kayıtları origin (Chromium) veya hostname (Firefox) kapsamıyla kaldırılır; bu aynı sitenin normal sekmelerdeki worker'larını da etkileyebilir. Cookie, localStorage, sessionStorage, IndexedDB ve CacheStorage silinmesi istenmez. İzin, oturum açma, üçüncü taraf cookie ve sandbox kısıtları önizlemeyi engelleyebilir. Profiller CSS görünüm boyutu ve isteğe bağlı JS mobil sinyalleri sağlar; gerçek mobil donanım, DPR veya tarayıcı motoru emülasyonu değildir. Sabit RAM/FPS/gecikme garantisi yoktur.

## Geliştirme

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

[Sürüm notları](docs/RELEASE_NOTES_1.1.0.md) · [Değişiklik günlüğü](CHANGELOG.md) · [Gizlilik](docs/PRIVACY.md) · [Güvenlik](SECURITY.md) · [Testler](docs/TESTING.md) · [MIT Lisansı](LICENSE)

[Sinan Sarıkaya](https://github.com/sinansarikaya) · [Destekleyin](https://github.com/sponsors/sinansarikaya)

[contact@sinansarikaya.dev](mailto:contact@sinansarikaya.dev) · [security@sinansarikaya.dev](mailto:security@sinansarikaya.dev)
