# Store submission copy · 1.1.0

Use the matching localized text for Chrome Web Store and Firefox AMO. These descriptions are prepared copy; this file does not publish a store update.

## Short descriptions

- **Türkçe:** Duyarlı tasarımları yan yana veya sayfa üstü cihazla test edin: senkron etkileşim, kayıt editörü ve yerel analiz.
- **English:** Test responsive layouts side by side or with a device on the page: synced interactions, recording editor and local analysis.
- **Norsk bokmål:** Test responsive oppsett side om side eller med enhet over siden: synkron samhandling, opptakseditor og lokal analyse.

## Türkçe: tam açıklama

Telefon, tablet ve masaüstü düzenlerini tek sekmede yan yana test edin veya baktığınız sayfanın üstünde tek bir cihaz açın. ViewGrid, tarayıcıyı sürekli yeniden boyutlandırmadan kırılma noktalarını karşılaştırmanıza yardımcı olan ücretsiz, açık kaynaklı bir Chromium ve Firefox eklentisidir.

Arayüz ve raporlar İngilizce, Türkçe ve Norveççe Bokmål destekler.

Sayfa üstü cihaz ve çalışma alanı
- Sayfa üstü cihaz: açık sitenin üstünde sürüklenebilir tek cihaz. Eklenti panelinden, Alt+Shift+D ile veya sağ tık menüsünden açılır; sayfa üstü cihaz ile çoklu görünüm çalışma alanı arasında istenen anda geçilir.
- 32 hazır cihaz profili (telefon, tablet, dizüstü, masaüstü, saat ve geniş ekran), 5 hazır set, özel boyutlar ve 16'ya kadar görünüm.
- Cihaz odaklı tuval, yakınlaştırma ve kaydırma, Denetleyici paneli, odak modu, tuval haritası, tuval rengi, cihaz grupları, yön değiştirme ve yerel kayıtlı çalışma alanları.
- Kaydırma, tıklama, gezinme, yenileme ve isteğe bağlı giriş/form/tuş senkronizasyonu; kanallar ayrı yönetilir.
- Cihaz başına isteğe bağlı mobil JS sinyalleri (navigator.userAgent, platform, ekran ölçüsü, dokunma ve pointer/hover matchMedia). HTTP istek başlıkları ve CSS medya sorguları değişmez.

Karşılaştırma, yakalama ve raporlama
- Bölünmüş, perde ve yan yana karşılaştırma, piksel farkı görünümü, ekran görüntüsü not editörü ve dışa aktarılan PNG/SVG tasarımları için katman.
- Tek görünüm PNG, tam sayfa görünüm yakalama, çerçeveli cihaz mockup'ı ve görünür çalışma alanı yakalama (büyük görünümlerde parçalı yakalama ve 32 megapiksel sınırı).
- Video kaydı bitince yerel editör açılır: kırpma, 1x/1.5x/2x hız ve WebM veya MP4 dışa aktarma (MP4 yalnız destekleyen tarayıcılarda).
- Taşma, kırpılan metin ve küçük hedefler için gruplu bulgular; cihaz ölçümleri, filtreler ve öğe vurgulama. Markdown kopyalama, JSON ve yazdırılabilir HTML raporları.

Yerel analiz
- Mobil, masaüstü veya varsayılan olarak ikisi: yükleme gözlemleri, DOM tabanlı SEO, axe erişilebilirlik kontrolleri ve deneysel GEO sinyalleri.
- Her analiz bölümü kendi Markdown raporunu kopyalar veya indirir. Kapsam, başarısız ve belirsiz kontroller görünür; hedef değişince sonuçlar eski olarak işaretlenir.
- Harici analiz API'si, Google/CrUX isteği, hesap veya ek motor kurulumu gerekmez.

Gizlilik ve sınırlar
Telemetri ve bulut proxy yoktur. Ayarlar tarayıcıda yerel saklanır; önizlediğiniz siteler olağan ağ isteklerini yapar. Yerel gözlemler Lighthouse skoru veya gerçek kullanıcı Core Web Vitals verisi değildir. Bulgular manuel inceleme gerektirir; uygunluk sertifikası, tam site crawl veya DAST sunulmaz. GEO, arama sıralaması veya yapay zekâ görünürlüğü garantisi değildir.

Profiller CSS boyutlarını ve isteğe bağlı JS mobil sinyallerini sağlar; gerçek mobil donanımı, HTTP başlıklarını veya tarayıcı motorunu emüle etmez. Tasarım katmanı Figma API entegrasyonu değildir. Oturum açma, üçüncü taraf cookie ve sandbox kısıtları bazı önizlemeleri engelleyebilir.

Giriş/form/tuş senkronizasyonu aynı origin ile sınırlandırılır. Tür, autocomplete ve ad/ID üzerinden tanınan parola, tek kullanımlık kod ve ödeme alanlarında yakalama ve uygulama engellenir. Önizleme bağlantısı gerçek üst çalışma alanı (veya doğrulanmış sayfa üstü çerçeve), doğrudan iframe kimliği ve doğrulanmış frame/document kaydıyla kontrol edilir; sayfanın kendi oluşturduğu mesajlar bağlantı kanıtı sayılmaz.

Çerçeveleme istisnaları doğrulanmış çalışma alanı sekmeleri veya etkin sayfa üstü cihaz ile sınırlıdır. Çalışma alanı sekmelerinde Firefox doğrudan önizlemelerde XFO ve CSP frame-ancestors kaldırır; Chromium iç içe çerçeveler dahil çalışma alanı alt çerçevelerinde XFO ve tüm CSP yanıt başlıklarını kaldırır. Sayfa üstü cihazda Chromium yalnızca o sekmedeki sitenin alt çerçevelerinde XFO ve CSP kaldırır, ayrıca eklentinin veya sitenin kendisinin başlattığı o siteye giden isteklerde XFO kaldırır; Firefox kendi kapsamlı kurallarını kullanır ve cihaz kapanınca kurallar silinir. Normal sekmelerin çerçeveleme korumaları korunur. Seçili sitenin service worker kayıtlarını kaldırmak aynı sitenin normal sekmelerini de etkileyebilir; cookie veya site depolaması silinmesi istenmez.

## English: full description

Test phone, tablet and desktop layouts side by side in one tab, or open a single device directly over the page you are viewing. ViewGrid is a free, open-source Chromium and Firefox extension that helps you compare breakpoints without continually resizing your browser.

The interface and reports support English, Turkish and Norwegian Bokmål.

Page overlay and workspace
- Device on the page: one draggable device over the current site. Open it from the extension panel, with Alt+Shift+D or from the context menu; switch between the page overlay and the multi-viewport workspace at any time.
- 32 built-in device profiles (phones, tablets, laptops, desktops, watches and wide screens), 5 preset sets, custom sizes and up to 16 viewports.
- Device-first canvas with zoom and pan, Inspector panel, focus mode, board map, canvas colour, device groups, rotation and locally saved workspaces.
- Scroll, click, navigation, reload and optional input/form/key synchronization, with independent channel controls.
- Optional per-device mobile JS signals (navigator.userAgent, platform, screen size, touch and pointer/hover matchMedia). HTTP request headers and CSS media queries are not changed.

Comparison, capture and reporting
- Split, curtain and side-by-side comparisons, pixel-diff view, screenshot annotation editor and overlays for exported PNG/SVG designs.
- Single-viewport PNG, full-page viewport capture, framed device mockups and visible workspace canvas capture (tiled large captures and a 32-megapixel limit).
- Finished video recordings open a local editor: trim, 1x/1.5x/2x speed and WebM or MP4 export (MP4 only where the browser supports it).
- Grouped findings for overflow, clipped text and small targets, with device measurements, filters and element highlighting. Markdown copy, JSON and printable HTML reports.

Local analysis
- Mobile, desktop or both by default: loading observations, DOM-based SEO, axe accessibility checks and experimental GEO signals.
- Each analysis section copies or downloads its own Markdown report. Coverage, failed and uncertain checks remain visible; results become stale when the target changes.
- No external analysis API, Google/CrUX request, account or additional engine installation is required.

Privacy and limits
No telemetry or cloud proxy. Settings stay in local browser storage; previewed sites make their usual network requests. Local observations are not Lighthouse scores or real-user Core Web Vitals data. Findings need human review; there is no compliance certification, whole-site crawl or DAST. GEO does not guarantee search ranking or AI visibility.

Profiles provide CSS dimensions and optional JS mobile signals, without emulating mobile hardware, HTTP headers or browser engines. Design overlays are not a Figma API integration. Login, third-party cookies and sandbox restrictions can block some previews.

Input/form/key synchronization is restricted to the same origin. Capture and replay are blocked for password, one-time-code and payment fields recognized by type, autocomplete and name/ID guards. Preview binding checks the actual parent workspace (or verified overlay frame), direct iframe identity and verified frame/document registration; page-created messages are not accepted as binding evidence.

Framing exceptions require verified workspace tabs or an active page overlay. In workspace tabs, Firefox removes XFO and CSP frame-ancestors on direct previews; Chromium removes XFO and all CSP response headers on workspace subframes, including nested frames. In the page overlay, Chromium removes XFO and CSP on sub-frames of the overlaid site in that tab only, plus XFO on requests to that site initiated by the extension or the site itself; Firefox uses its own scoped rules, and rules are removed when the overlay closes. Normal tabs retain their framing protections. Removing selected-site service-worker registrations may also affect normal tabs for that site; removal of cookies or site storage is not requested.

## Norsk bokmål: full beskrivelse

Test oppsett for mobil, nettbrett og datamaskin side om side i én fane, eller åpne én enhet rett over siden du besøker. ViewGrid er en gratis Chromium- og Firefox-utvidelse med åpen kildekode som hjelper deg å sammenligne brytepunkter uten stadig å endre nettleserstørrelsen.

Grensesnittet og rapportene støtter engelsk, tyrkisk og norsk bokmål.

Enhet over siden og arbeidsområde
- Enhet over siden: én flyttbar enhet over gjeldende nettsted. Åpnes fra utvidelsespanelet, med Alt+Shift+D eller fra høyreklikkmenyen; bytt mellom enhet over siden og arbeidsområdet når som helst.
- 32 innebygde enhetsprofiler (mobil, nettbrett, bærbar, stasjonær, klokke og bredskjerm), 5 forhåndsdefinerte sett, egne størrelser og opptil 16 visninger.
- Enhetsfokusert lerret med zoom og panorering, inspektørpanel, fokusmodus, tavlekart, lerretsfarge, enhetsgrupper, rotasjon og lokalt lagrede arbeidsområder.
- Synkronisering av rulling, klikk, navigasjon, oppdatering og valgfrie inndata/skjemaer/tastetrykk, med separate kanalvalg.
- Valgfrie mobile JS-signaler per enhet (navigator.userAgent, plattform, skjermstørrelse, berøring og pointer/hover i matchMedia). HTTP-forespørselshoder og CSS-mediespørringer endres ikke.

Sammenligning, opptak og rapporter
- Delt visning, gardin og sammenligning side om side, pikselforskjell-visning, merknadseditor for skjermbilder og lag for eksporterte PNG/SVG-design.
- PNG for én visning, helsideopptak av visninger, skjermbilder med enhetsramme og opptak av synlig arbeidsområde (oppdelt opptak og grense på 32 megapiksler).
- Ferdige videoopptak åpner en lokal editor: klipping, 1x/1,5x/2x hastighet og WebM- eller MP4-eksport (MP4 bare der nettleseren støtter det).
- Grupperte funn for innhold utenfor visningen, avkuttet tekst og små klikkmål, med enhetsmålinger, filtre og fremheving av elementer. Kopiering av Markdown, JSON og utskriftsvennlige HTML-rapporter.

Lokal analyse
- Mobil, datamaskin eller begge som standard: observasjoner av innlasting, DOM-basert SEO, tilgjengelighetssjekker med axe og eksperimentelle GEO-signaler.
- Hver analysedel kopierer eller laster ned sin egen Markdown-rapport. Dekning, mislykkede og usikre sjekker vises; resultater merkes som utdaterte når målet endres.
- Ingen ekstern analyse-API, Google/CrUX-forespørsel, konto eller ekstra installasjon av analysemotor kreves.

Personvern og begrensninger
Ingen telemetri eller skyproxy. Innstillinger lagres lokalt i nettleseren; nettstedene du forhåndsviser, gjør sine vanlige nettverksforespørsler. Lokale observasjoner er ikke Lighthouse-poeng eller Core Web Vitals fra virkelige brukere. Funn krever manuell vurdering; ingen samsvarssertifisering, gjennomgang av hele nettstedet eller DAST tilbys. GEO garanterer ikke søkerangering eller synlighet i KI-tjenester.

Profilene gir CSS-størrelser og valgfrie mobile JS-signaler uten å emulere mobilmaskinvare, HTTP-hoder eller nettlesermotorer. Designlag er ikke en Figma API-integrasjon. Innlogging, tredjepartscookies og sandbox-regler kan hindre enkelte forhåndsvisninger.

Synkronisering av inndata/skjemaer/tastetrykk begrenses til samme origin. Innsamling og gjengivelse blokkeres for passord, engangskoder og betalingsfelt som gjenkjennes gjennom type, autocomplete og navn/ID. Forhåndsvisningen kontrolleres mot det faktiske overordnede arbeidsområdet (eller bekreftet overleggsramme), direkte iframe-identitet og bekreftet frame/document-registrering; meldinger opprettet av siden godtas ikke som bevis på tilknytning.

Unntak for innramming krever bekreftede arbeidsområdefaner eller en aktiv enhet over siden. I arbeidsområdefaner fjerner Firefox XFO og CSP frame-ancestors i direkte forhåndsvisninger; Chromium fjerner XFO og alle CSP-svarhoder i arbeidsområdets underrammer, også nestede rammer. For enhet over siden fjerner Chromium XFO og CSP bare for underrammer på nettstedet i den fanen, samt XFO for forespørsler til det nettstedet fra utvidelsen eller nettstedet selv; Firefox bruker egne avgrensede regler, og reglene fjernes når overlegget lukkes. Vanlige faner beholder innrammingsvernet. Fjerning av nettstedets service worker-registreringer kan også påvirke vanlige faner for nettstedet; sletting av cookies eller nettstedslagring forespørres ikke.

## Submission checklist

- Use each short description in its matching locale (all are within 132 characters).
- Upload the matching Chromium or Firefox package; provide `viewgrid-1.1.0-source.zip` for AMO review.
- Verify manifest version 1.1.0 and `SHA256SUMS`; retain historical release assets.
- Link the privacy policy and retain Firefox/ESR and OS smoke-test evidence.
- Store review/publication is independent of GitHub release publication.

[Website](https://viewgrid.sinansarikaya.dev/) · [Privacy](https://viewgrid.sinansarikaya.dev/privacy/) · [Support](https://viewgrid.sinansarikaya.dev/support/) · [Source](https://github.com/sinansarikaya/viewgrid)
