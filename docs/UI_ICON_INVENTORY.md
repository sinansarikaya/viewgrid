# ViewGrid İkon Envanteri

## Başlangıç ve Karar

Önceki arayüz cihaz, sekme, capture, ayar ve fit araçlarında emoji, Unicode metin sembolleri ve yerel SVG'leri karıştırıyordu; ayrıca karışık ikonlar, Fit etiketi aralığı, sidebar sıkışması ve farklı cihazlarda ortak %50 display zoom ile alt kartların ekran dışına uzaması gözlemlendi.

Kurulu bağımlılıklarda ikon kütüphanesi yoktu. Yeni paket kurmadan ortak `Icon` bileşenine yerel 24×24 SVG çizimleri toplandı: `currentColor`, 2px stroke, yuvarlak uç/birleşim, varsayılan 16px ve küçülmeyen optik kutu. Feather MIT / Lucide ISC bildirimleri `THIRD_PARTY_NOTICES.md` üzerinden iki dağıtıma kopyalanır.

| Alan | Kontroller / ikon karşılığı |
| --- | --- |
| Üst çubuk | Geri/ileri okları, reload, cache çöp kutusu, Local masaüstü, Capture kamera, dil globe, tema güneş/ay, ayarlar dişli, menü |
| Sidebar | Devices telefon, Tools anahtar, Sync döngü okları, Workspace klasör; reorder okları, görünürlük göz, cihaz kategorileri |
| Yerleşim | Grid/Row/Column/Freeform SVG; Auto Align grid, Fit dört köşe |
| Kart | Drag tutacağı, cihaz kategorisi, yön değiştirme, capture, taşma menüsü; duplicate/copy, minimize/restore, hide, remove |
| Diğer | Compare terazi, tasarım katmanı palet, Issues arama, modal kapatma, favori yıldızı; semantik durum işaretleri |

Sayılar, DPR, CSS ölçüleri ve klavye kısayolu karakterleri ikon değildir; anlamlı metin olarak korunur. SVG dekoratiftir; düğmenin görünür etiketi veya `aria-label` erişilebilir isim sağlar. Ortak `Tooltip` hover ve focus ile açılır, `Escape` ile kapanır, tooltip üzerine taşınabilir. Fit yalnız gösterim ölçeğini değiştirir; gerçek iframe CSS boyutları ve kaydedilmiş kullanıcı zoom'u değişmez.

## Boyut ve Yükleme

Yeni npm bağımlılığı veya lockfile değişikliği yoktur. Harici ikon fontu veya asset isteği yoktur. Yerel switch alt kümesi bütün ikon kütüphanesi değildir. Referans ölçümde (`workspace` JS): 391.101 bayt (119.558 gzip) → 410.148 bayt (123.843 gzip); tüm polish paketinin farkı 19.047 bayt (4.285 gzip, yalnız ikon maliyeti değildir). `Icon.tsx` kaynağı 15.433 bayttır. Ölçüm Node `gzipSync` ile aynı koşullarda yapıldı.
