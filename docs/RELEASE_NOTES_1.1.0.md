# ViewGrid 1.1.0

## Türkçe

ViewGrid 1.1.0, sayfa üstü cihazı, yeniden tasarlanan çalışma alanını ve kayıt editörünü getirir. GitHub yayını Chrome Web Store ve AMO incelemesinden ayrıdır; mağazalardaki mevcut sürüm inceleme tamamlanana kadar değişmeyebilir.

- Sayfa üstü cihaz: ziyaret edilen sitenin üstünde tek, sürüklenebilir cihaz. Eklenti panelinden, Alt+Shift+D ile veya sağ tık menüsünden açılır; cihazın kendi araç çubuğu ve panel aynı ayarları paylaşır (cihaz, yön, boyut, sayfayla senkron, mobil sinyaller, kasa, ekran görüntüsü, panoya kopyalama, Workspace'te aç).
- Eklenti ikonu artık paneli açar. Workspace panelden veya üst çubuktaki "Sayfa üstünde göster" ile iki mod arasında geçilir. Güncellemeden sonra ikonda "NEW" rozeti görünür.
- Workspace yeniden tasarlandı: 32 hazır cihaz profili (telefon, tablet, dizüstü, masaüstü, saat ve geniş ekran), cihaz odaklı tuval, yakınlaştırma ve kaydırma, Denetleyici paneli, odak modu, tuval haritası, cihaz grupları ve tuval rengi.
- Video kaydı bitince editör açılır: kırpma, 1x/1.5x/2x hız, WebM veya MP4 (MP4 yalnız destekleyen tarayıcılarda). Chrome’da açık ViewGrid sekmesi paylaşım seçicisinde görünür. İlk görüntü hazırlanırken kullanıcı kaydı iptal edebilir.
- Çerçeveli mockup ve tam sayfa görünüm ekran görüntüleri; karşılaştırma penceresinde piksel farkı görünümü ve not ekleme editörü.
- Cihaz başına mobil tarayıcı sinyalleri (navigator.userAgent, platform, ekran ölçüsü, dokunma ve pointer/hover matchMedia). HTTP başlıkları ve CSS medya sorguları değişmez.
- Düzeltmeler: ekran görüntüsünde tuvalin veya düğmelerin görünmesi, dokunmatik imlecin görüntüde kalması.
- Tutarlılık: tüm form alanları ortak bileşenlerden gelir; satır içi stil kaldırıldı; kayıtlı düzenler okunurken doğrulanır; ayarlarda veri silme onay ister.

Sayfa üstü cihaz, Chromium'da yalnızca üstüne çizilen sitenin alt çerçeveleri için çerçeveleme başlıklarını gevşetir; ayrıntı [gizlilik](PRIVACY.md) belgesinde. Mobil sinyaller sunucuya giden HTTP başlıklarını değiştirmez.

Paketler: `viewgrid-1.1.0-chromium.zip`, `viewgrid-1.1.0-firefox.zip`, `viewgrid-1.1.0-source.zip` ve `SHA256SUMS`. Chromium'da ZIP'i açıp `chrome://extensions` üzerinden paketlenmemiş yükleyin; Firefox'ta `about:debugging` ile `manifest.json` geçici yüklenir ve yeniden başlatınca kaldırılır. Kalıcı Firefox kurulumu için imzalı AMO paketi gerekir.

## English

ViewGrid 1.1.0 adds the device on the page, a redesigned workspace and a recording editor. GitHub publication is separate from Chrome Web Store and AMO review; the stores may keep the current version until review completes.

- Device on the page: one draggable device over the visited site. Open it from the extension panel, with Alt+Shift+D or from the context menu; the device toolbar and the panel share the same settings (device, orientation, size, page sync, mobile signals, frame, screenshot, copy to clipboard, open in workspace).
- The toolbar icon now opens the panel. Switch between the two modes from the panel or with "Show on page" in the workspace top bar. A "NEW" badge marks the icon after an update.
- Redesigned workspace: 32 built-in device profiles (phones, tablets, laptops, desktops, watches and wide screens), device-first canvas, zoom and pan, Inspector panel, focus mode, board map, device groups and canvas colour.
- Finished video recordings open an editor: trim, 1x/1.5x/2x speed, WebM or MP4 (MP4 only where the browser can write it). Chrome’s picker offers the current ViewGrid tab. Users can cancel while the first video frames are being prepared.
- Framed mockup and full-page viewport screenshots; pixel-diff view and screenshot annotation editor inside Compare.
- Per-device mobile browser signals (navigator.userAgent, platform, screen size, touch and pointer/hover matchMedia). HTTP headers and CSS media queries are not changed.
- Fixes: screenshots showing the canvas or controls, the touch cursor remaining in screenshots.
- Consistency: every form field comes from shared components; inline styles removed; saved layouts are validated when read; deleting data in settings asks for confirmation.

On Chromium, the page overlay relaxes framing headers only for sub-frames of the overlaid site; details are in the [privacy notes](PRIVACY.md). Mobile signals do not change the HTTP headers sent to servers.

Packages: `viewgrid-1.1.0-chromium.zip`, `viewgrid-1.1.0-firefox.zip`, `viewgrid-1.1.0-source.zip` and `SHA256SUMS`. Chromium: unzip and load unpacked through `chrome://extensions`; Firefox: load `manifest.json` temporarily through `about:debugging`, which removes it after restart. Permanent Firefox installation needs a signed AMO package.

## Norsk bokmål

ViewGrid 1.1.0 gir enhet over siden, et nytt arbeidsområde og en opptakseditor. GitHub-utgivelsen er adskilt fra Chrome Web Store- og AMO-vurderingen; butikkene kan beholde dagens versjon til vurderingen er ferdig.

- Enhet over siden: én flyttbar enhet over nettstedet du besøker. Åpnes fra utvidelsespanelet, med Alt+Shift+D eller fra høyreklikkmenyen; enhetens verktøylinje og panelet deler de samme innstillingene (enhet, retning, størrelse, synkronisering med siden, mobile signaler, ramme, skjermbilde, kopier til utklippstavlen, åpne i arbeidsområdet).
- Verktøylinjeikonet åpner nå panelet. Bytt mellom modusene fra panelet eller med «Vis over siden» i arbeidsområdets topplinje. Et «NEW»-merke vises etter en oppdatering.
- Nytt arbeidsområde: 32 innebygde enhetsprofiler (mobil, nettbrett, bærbar, stasjonær, klokke og bredskjerm), enhetsfokusert lerret, zoom og panorering, inspektørpanel, fokusmodus, tavlekart, enhetsgrupper og lerretsfarge.
- Ferdige videoopptak åpner en editor: klipp, 1x/1,5x/2x hastighet, WebM eller MP4 (MP4 bare der nettleseren kan skrive det). Chrome viser den aktive ViewGrid-fanen i delingsdialogen. Brukeren kan avbryte mens de første videobildene klargjøres.
- Skjermbilder med enhetsramme og helsideopptak av visninger; pikselforskjell-visning og merknadseditor i sammenligningsvinduet.
- Mobile nettlesersignaler per enhet (navigator.userAgent, plattform, skjermstørrelse, berøring og pointer/hover i matchMedia). HTTP-hoder og CSS-mediespørringer endres ikke.
- Rettelser: skjermbilder som viste lerretet eller kontrollene, berøringsmarkøren som ble liggende i skjermbilder.
- Konsistens: alle skjemafelt kommer fra felles komponenter; innebygde stiler er fjernet; lagrede layouter valideres ved lesing; sletting av data i innstillingene ber om bekreftelse.

I Chromium løser enhet over siden bare opp innramningshoder for underrammer på nettstedet den ligger over; detaljer står i [personvernnotatet](PRIVACY.md). Mobile signaler endrer ikke HTTP-hodene som sendes til servere.

Pakker: `viewgrid-1.1.0-chromium.zip`, `viewgrid-1.1.0-firefox.zip`, `viewgrid-1.1.0-source.zip` og `SHA256SUMS`. Chromium: pakk ut og last inn upakket via `chrome://extensions`; Firefox: last inn `manifest.json` midlertidig via `about:debugging`, som fjerner tillegget ved omstart. Permanent Firefox-installasjon krever en signert AMO-pakke.
