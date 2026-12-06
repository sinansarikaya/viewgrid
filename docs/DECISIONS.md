# Kararlar

## ICON-GRID arayüz polish (2026-10-12)

- Tek yerel stroke SVG sistemi kullanılır; harici ikon paketi, font veya CDN yoktur. Feather MIT ve Lucide ISC bildirimleri dağıtımlarda tutulur. Çalışma zamanı ağ isteği, secret veya telemetri eklenmez.
- Grid, cihaz başına uniform gösterim ölçeği kullanır; CSS cihaz ölçüsü değişmez. `fitZooms` geçici store alanıdır, persist payload'a girmez; manual zoom seçimi ve saved workspace yükleme Fit'i sıfırlar. Resize, orientation ve visibility değişiminde sessiz refit yapılır, capture sırasında refit yapılmaz.
- Kartta cihaz adı, CSS ölçüsü ve capture görünür; DPR, orientation ve display zoom erişilebilir taşma menüsündedir. Fit seçili ölçek ayrıca etiketlenir; kayıtlı kullanıcı zoom'u farklıdır.
- Performance, SEO ve Reports panelleri korunur; GEO deneysel Beta kalır.
- E2E testleri izole tarayıcı profilleriyle çalışır; normal kullanıcı tarayıcısına dokunulmaz. Chromium native screenshot ve Firefox CSS normalize screenshot metadata ayrı tutulur. Firefox %80 iç ölçüsündeki 1px yuvarlama CSS boyut değişikliği olarak yorumlanmaz; kesin iframe CSS boyutu ayrıca doğrulanır.

## Öncelikli ürün ve barındırma kararı (2026-10-11)

- ViewGrid ücretsiz ve açık kaynak (MIT) kalır. Zorunlu lisans, ücretli API, SaaS veya barındırma yoktur. Temel responsive test, sync, capture ve compare sunucusuz çalışır; analiz isteğe bağlıdır.
- PSI (tarihsel 1.0.3 akışı) yalnız açık kullanıcı onayıyla anahtarsız kamu endpointine giderdi; 429 kota sınırları nedeniyle güvenilir canlı ölçüm doğrulanamadı.
- Dağıtılan bundle, istemci, repo, log ve screenshot'lara API anahtarı konmaz. BYO-key ekranı uygulanmaz.
- CrUX resmî olarak ücretsizdir (proje başına 150 sorgu/dakika, Cloud API anahtarı gerekir). Ayrıntılar `docs/ANALYSIS_SETUP.md` içindedir.
- Açık kaynak Lighthouse (Apache-2.0) yerel/kendi sunucusunda alternatiftir; Chrome/Chromium ve Node gerektirir. Saha CrUX verisini yerel Lighthouse üretmez.
- Zod 4.6.5 MIT lisanslıdır; dağıtım bildirimi `THIRD_PARTY_NOTICES.md` içinde korunur.
- Tasarım referansı koyu lacivert/cyan shell, sol panel ve düzenli kart yerleşimidir. Mevcut tema, dil ve ayarlar geriye uyumlu varsayılanlarla korunur; CSS viewport ölçüsü ile görsel zoom ayrı tutulur.
- Paket sürümü `package.json` ve üretilen manifest ile doğrulanır; UI sürümü runtime manifest kaynağından gelir.
- PSI laboratuvar ölçümü preview iframe yükünden bağımsızdır; CrUX saha verisi ayrıdır. API başarısızlığı veya eksik veri sıfır puan değildir. Otomatik SEO/a11y/GEO bulguları tam uygunluk veya görünürlük garantisi değildir.
- Resmî API referansları: [PSI başlangıç](https://developers.google.com/speed/docs/insights/v5/get-started), [runPagespeed sözleşmesi](https://developers.google.com/speed/docs/insights/rest/v5/pagespeedapi/runpagespeed), [CrUX API](https://developer.chrome.com/docs/crux/api), [TBT](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time).

## ViewGrid yerel analiz motoru (2026-10-14)

1.0.4 analiz yolu dış Google/CrUX API'sinden ayrıldı. Eklenti içinde özgün ViewGrid DOM/SEO/GEO kuralları ve talep üzerine paketlenen `axe-core` kullanılır. Ayrı native kurulum, sunucu, anahtar veya CDN yoktur. Tam Lighthouse, DAST veya çok sayfalı crawl bu motorun parçası değildir. Skor üretilmez; gerçek navigation/FCP gözlemleri ve kontrol sonuçları raporlanır. Profil/URL/frame doğrulaması, sıra, sınır, iptal ve eski rapor uyumluluğu korunur. Panel ve Sorunlar çekmecesi aynı düğmeyle kapanır; ortak açılış/kapanış geçişleri hareket azaltma ayarına uyar.
