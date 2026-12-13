import React, { useEffect } from 'react';
import { Icon } from '../common/Icon';
import { Button } from '../common/Button';
import { useStore } from './store';
import type { Language } from './i18n';
import s from './BenchmarkModal.module.css';

const TEXT: Record<Language, { title: string; close: string; body: string[] }> = {
  en: {
    title: 'Runtime and limitations',
    close: 'Close',
    body: [
      'Previews run in your local browser. Memory and speed depend on page content and the number of viewports. This panel does not measure live performance.',
      'Normal tabs and nested third-party frames are outside the framing exceptions. Chromium removes XFO and CSP headers only for direct ViewGrid previews. Firefox preserves other CSP directives while removing frame-ancestors.',
      "Cookies and localStorage are kept. Before a preview loads, ViewGrid removes only that site's service worker registrations, because a worker can block the frame; new registrations are also blocked inside previews. Browser third-party cookie and sign-in policies still apply; some sign-in flows need a separate tab.",
      "Device profiles set the CSS viewport size. Optional mobile browser signals change the user agent, platform, screen size, touch points and pointer/hover queries seen by the page's JavaScript. HTTP headers, the browser engine and phone hardware are not emulated.",
    ],
  },
  tr: {
    title: 'Çalışma biçimi ve sınırlar',
    close: 'Kapat',
    body: [
      'Önizlemeler yerel tarayıcıda çalışır. Bellek ve hız, sayfanın içeriğine ve açık ekran sayısına bağlıdır. Bu panel canlı performans ölçümü yapmaz.',
      'Normal sekmeler ve iç içe üçüncü taraf iframe’ler başlık istisnalarının dışında kalır. Chromium, yalnızca doğrudan ViewGrid önizlemelerinde XFO ve CSP başlıklarını kaldırır. Firefox diğer CSP yönergelerini koruyarak yalnızca frame-ancestors kısıtlamasını kaldırır.',
      'Çerezler ve localStorage korunur. Bir önizleme yüklenmeden önce ViewGrid yalnızca o sitenin service worker kayıtlarını siler, çünkü bir worker çerçeveyi engelleyebilir; önizleme içinde yeni kayıtlar da engellenir. Tarayıcının üçüncü taraf çerez ve oturum kuralları geçerlidir; bazı giriş akışları ayrı sekme gerektirir.',
      'Cihaz profilleri CSS ekran boyutunu belirler. İsteğe bağlı mobil tarayıcı sinyalleri, sayfanın JavaScript’inin gördüğü user agent, platform, ekran boyutu, dokunma noktası ve pointer/hover sorgularını değiştirir. HTTP başlıkları, tarayıcı motoru ve telefon donanımı taklit edilmez.',
    ],
  },
  no: {
    title: 'Kjøremåte og begrensninger',
    close: 'Lukk',
    body: [
      'Forhåndsvisningene kjører i din lokale nettleser. Minne og hastighet avhenger av sideinnholdet og antall visninger. Dette panelet måler ikke ytelse direkte.',
      'Vanlige faner og nestede tredjepartsrammer er utenfor rammeunntakene. Chromium fjerner XFO- og CSP-hoder bare for direkte ViewGrid-forhåndsvisninger. Firefox beholder andre CSP-direktiver og fjerner bare frame-ancestors.',
      'Informasjonskapsler og localStorage beholdes. Før en forhåndsvisning lastes, fjerner ViewGrid bare nettstedets service worker-registreringer, fordi en worker kan blokkere rammen; nye registreringer blokkeres også i forhåndsvisningen. Nettleserens regler for tredjeparts informasjonskapsler og pålogging gjelder fortsatt; noen påloggingsflyter trenger en egen fane.',
      'Enhetsprofiler setter CSS-visningsstørrelsen. Valgfrie mobilsignaler endrer user agent, plattform, skjermstørrelse, berøringspunkter og pointer/hover-spørringer som sidens JavaScript ser. HTTP-hoder, nettlesermotoren og telefonens maskinvare emuleres ikke.',
    ],
  },
};

export function BenchmarkModal() {
  const st = useStore();
  const t = TEXT[st.language] ?? TEXT.en;
  useEffect(() => { const close = (e: KeyboardEvent) => { if (e.key === 'Escape') st.setBenchmarkOpen(false); }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, [st]);
  return <div className={s.overlay} onClick={() => st.setBenchmarkOpen(false)}><div className={s.modal} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="vg-runtime-title">
    <div className={s.header}><strong id="vg-runtime-title">{t.title}</strong><Button iconOnly aria-label={t.close} onClick={() => st.setBenchmarkOpen(false)}><Icon name="close" /></Button></div>
    <div className={s.body}>
      {t.body.map((p) => <p key={p}>{p}</p>)}
    </div>
  </div></div>;
}
