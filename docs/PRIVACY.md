# ViewGrid privacy (version 1.1.0)

ViewGrid does not send analytics, crash reports, screenshots, issue results or workspace settings to a ViewGrid server. There is no cloud proxy, account service or AI provider integration in this release.

## 2026-10-14: yerel analiz

Yerel Performans, SEO/erişilebilirlik ve GEO kontrolleri eklentiye paketlenen ViewGrid motorunda çalışır. Hedef URL, sayfa içeriği veya sonuçlar Google/CrUX, ViewGrid sunucusu ya da başka bir analiz servisine gönderilmez. API anahtarı veya ayrı uygulama kurulumu yoktur. Seçilen siteler normal tarayıcı isteklerini üretmeye devam eder; bu sitelerin gizlilik politikaları geçerlidir. localhost ve yerel ağdaki hazır görünümler de desteklenir.

Motor yalnız kullanıcı başlatınca yüklenir; hazır önizlemenin DOM'unu ve mevcut tarayıcı yükleme zamanlarını inceler. Form değerleri, HTML parçaları ve axe öğe hedefleri sonuçlara eklenmez. Ayrıntılı kapsam/bütçe: [Yerel analiz](ANALYSIS_SETUP.md).

Analiz geçmişi cihazdaki extension storage içinde en fazla 20 kayıt ve 256 KiB sınırıyla saklanır. Geçmiş/dışa aktarımda URL query/fragment, kullanıcı ajanı ve etkilenen öğenin metin/selector/snippet içeriği çıkarılır. Başarısız veya eksik ölçüm sıfır puan yapılmaz. Önceki harici analiz kayıtları kaynak etiketi korunarak okunabilir. İndirilen HTML/JSON/PDF dosyalarını kullanıcı ayrıca silmelidir. Responsive sorun raporları farklıdır; paylaşmadan içerik ve URL'leri inceleyin.

Rapor için ayrıca seçilen ekran görüntüsü çalışma alanında bellekte tutulur; dışarı gönderilmez ve analiz geçmişine yazılmaz. HTML/JSON/PDF içine kullanıcı seçimiyle eklenir. En fazla 6 MiB/32 megapiksel PNG kabul edilir. Görüntü pikselleri kişisel veri içerebilir; otomatik sansürlenmez. Paylaşmadan inceleyin.

## 1.1.0: page overlay, mobile signals, recording

**English.** The page overlay draws one device over the site in your current tab. It loads a second copy of that page inside the device frame, so the site receives one extra ordinary request, and its cookies and policies apply as usual. To make that possible on Chromium, ViewGrid removes `X-Frame-Options` and Content-Security-Policy response headers for sub-frames of the overlaid site in that tab only. It also removes `X-Frame-Options` for requests to that site started by the extension or by the site itself. Firefox uses its own scoped rules. Rules are removed when the overlay closes. The overlay sends nothing to a ViewGrid server.

Mobile browser signals change `navigator.userAgent`, `navigator.platform`, screen size, touch and pointer/hover media queries inside the preview only. HTTP request headers and CSS media queries are not changed, so a site that decides on the server still sees your real browser.

Video recording uses the browser's own screen-share picker. The recording and the trim/speed editor stay in memory on your device; a file is created only when you download it. Screenshots copied to the clipboard or saved as framed mockups follow the same rule.

**Türkçe.** Sayfa üstü cihaz, açık sekmedeki sitenin üstüne tek bir cihaz çizer. Sayfanın ikinci bir kopyasını cihaz çerçevesinde yükler; site bir ek olağan istek alır, çerezleri ve politikaları her zamanki gibi geçerlidir. Chromium'da bunu mümkün kılmak için ViewGrid yalnızca o sekmede, üstüne çizilen sitenin alt çerçeveleri için `X-Frame-Options` ve Content-Security-Policy yanıt başlıklarını kaldırır. Ayrıca eklentinin veya sitenin kendisinin başlattığı, o siteye giden isteklerde `X-Frame-Options` başlığını kaldırır. Firefox kendi kapsamlı kurallarını kullanır. Kurallar sayfa üstü cihaz kapanınca silinir. Hiçbir veri ViewGrid sunucusuna gitmez.

Mobil sinyaller `navigator.userAgent`, `navigator.platform`, ekran ölçüsü, dokunma ve pointer/hover medya sorgularını yalnızca önizleme içinde değiştirir. HTTP başlıkları ve CSS medya sorguları değişmez; sunucu tarafında karar veren bir site gerçek tarayıcınızı görmeye devam eder.

Video kaydı tarayıcının kendi ekran paylaşım seçicisini kullanır. Kayıt ve kırpma/hız editörü cihazınızda bellekte kalır; dosya yalnızca siz indirince oluşur. Panoya kopyalanan veya çerçeveli mockup olarak kaydedilen ekran görüntüleri de aynı kurala uyar.

**Norsk bokmål.** Enhet over siden tegner én enhet over nettstedet i den åpne fanen. Den laster en ekstra kopi av siden inne i enhetsrammen, slik at nettstedet mottar én ekstra vanlig forespørsel og dets cookies og regler gjelder som normalt. I Chromium fjerner ViewGrid `X-Frame-Options` og Content-Security-Policy-svarhoder bare for underrammer på det overliggende nettstedet i den fanen. Den fjerner også `X-Frame-Options` for forespørsler til det nettstedet som startes av utvidelsen eller nettstedet selv. Firefox bruker egne avgrensede regler. Reglene fjernes når overlegget lukkes. Ingenting sendes til en ViewGrid-server.

Mobile nettlesersignaler endrer `navigator.userAgent`, `navigator.platform`, skjermstørrelse, berøring og pointer/hover-mediespørringer bare inne i forhåndsvisningen. HTTP-forespørselshoder og CSS-mediespørringer endres ikke, så en server som tar valg på serversiden ser fortsatt den ekte nettleseren din.

Videoopptak bruker nettleserens egen skjermdelingsvelger. Opptaket og klippe-/hastighetseditoren blir i minnet på enheten din; en fil opprettes først når du laster den ned. Skjermbilder som kopieres til utklippstavlen eller lagres med enhetsramme følger samme regel.

## Data on your device

- `storage.local`: workspace URLs, saved workspaces, custom devices, language, theme and shortcut preferences.
- `storage.session`: active frame routing and the state of an open page overlay (device, size, page URL) needed when the extension background restarts.
- Workspace memory: scan results, element text snippets/selectors, page URLs and measured dimensions. Results are cleared when viewport configuration changes.
- Downloads/clipboard: screenshots and issue reports only when you request export/copy. A report can contain page URLs, visible text and selectors; review it before sharing.

Previews load your selected websites directly. Those sites make ordinary browsing requests and apply their own privacy policies. Zero extension telemetry does not mean the websites themselves make no network requests.

## Permissions and isolation

Host access allows the content agent to synchronize and inspect preview frames. Storage saves preferences; tabs identifies workspaces; scripting verifies frame topology and binds overlay/preview frames; downloads exports files; context menus opens a selected page, link or page overlay. `overlay.html` and its static assets are exposed as web-accessible resources so the page overlay can mount over a visited tab, bound with a one-time nonce so arbitrary pages cannot drive it. Framing permissions are used within verified workspace tabs and active page overlays.

Firefox removes XFO and CSP frame-ancestors while retaining other response policy directives. Chromium cannot edit an individual CSP directive using DNR, so CSP response headers are removed on subframes in workspace tabs, including nested frames and page-initiated navigations. Normal tabs are outside the workspace exception; the page overlay has its own narrower one (see 1.1.0 above). Firefox scopes its exceptions to direct previews.

Before loading a preview, ViewGrid waits for tab-scoped framing rules and removes service-worker registrations only for the selected site's origin (Chromium) or hostname (Firefox). This can also remove that site's worker registrations used by normal tabs; a normal visit can register them again. Cookies, localStorage, sessionStorage, IndexedDB and CacheStorage are not requested for removal, and no browser-wide cache cleanup is used. Preview agents prevent worker re-registration after workspace verification. Preview documents bypass stale HTTP cache headers. Browser third-party cookie and authentication policies still apply.

Delete saved workspaces through the workspace menu; uninstalling the extension clears its browser-managed extension storage. Exported downloads and clipboard contents are under your control and are not removed by uninstalling.

Questions: [contact@sinansarikaya.dev](mailto:contact@sinansarikaya.dev). Security reports: [security@sinansarikaya.dev](mailto:security@sinansarikaya.dev).
