# ViewGrid · 1.1.0

[English](README.md) · [Türkçe](README.tr.md) · [Norsk bokmål](README.no.md)

[Website](https://viewgrid.sinansarikaya.dev/) · [Chrome Web Store](https://chromewebstore.google.com/detail/viewgrid-%E2%80%94-responsive-vie/hmlhooeamfmhdeichnghcklahfgimgef) · [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/viewgrid-responsive-viewer/) · [Video](https://www.youtube.com/watch?v=_FT-YnLnB_w) · [Releases](https://github.com/sinansarikaya/viewgrid/releases)

![ViewGrid arbeidsområde (CastPost)](website/public/screenshots/workspace.png)

[Se 1.1.0-gjennomgangen på YouTube](https://www.youtube.com/watch?v=_FT-YnLnB_w)

**Lokal analyse**

![ViewGrid lokal analyse (CastPost)](website/public/screenshots/local-analysis.png)

**Sammenlign visninger**

![ViewGrid sammenligning (CastPost)](website/public/screenshots/compare.png)

**Test oppsett for mobil, nettbrett og datamaskin side om side i én fane, eller åpne én enhet rett over siden du besøker.** ViewGrid er en gratis utvidelse med åpen kildekode for Chromium og Firefox. Grensesnittet og rapportene støtter engelsk, tyrkisk og norsk bokmål.

- **Enhet over siden:** én flyttbar enhet over gjeldende nettsted fra utvidelsespanelet, med `Alt+Shift+D` (`Cmd+Shift+D` på macOS) eller fra høyreklikkmenyen. Bytt mellom enhet over siden og arbeidsområdet når som helst.
- **Nytt arbeidsområde:** 32 innebygde enhetsprofiler (mobil, nettbrett, bærbar, stasjonær, klokke og bredskjerm), 5 forhåndsdefinerte sett, egne størrelser og opptil 16 visninger; enhetsfokusert lerret med zoom og panorering, inspektørpanel, fokusmodus, tavlekart, lerretsfarge, enhetsgrupper, oppsettmoduser og rotasjon.
- **Synkronisering:** rulling, klikk, navigasjon, oppdatering, inndata/skjemaer og tastetrykk kan slås av og på hver for seg; arbeidsområder og innstillinger lagres lokalt.
- **Mobile signaler per enhet:** valgfrie JS-signaler for `navigator.userAgent`, `navigator.platform`, skjermstørrelse, berøring og `pointer`/`hover` i `matchMedia` inne i forhåndsvisningen. HTTP-forespørselshoder og CSS-mediespørringer endres ikke.
- **Sammenligning og merknader:** delt visning, gardin og sammenligning side om side, pikselforskjell-visning, merknadseditor for skjermbilder og eksporterte PNG/SVG-designlag. Ingen Figma API-integrasjon.
- **Skjermbilder og videoopptak:** PNG for én visning, helsideopptak av en visning, skjermbilder med enhetsramme og opptak av det synlige arbeidsområdet (oppdelt opptak for store visninger, grense på 32 megapiksler og avbryt med Escape). Ferdige skjermopptak åpnes i en lokal editor med klipping, 1x/1,5x/2x hastighet og WebM- eller MP4-eksport (MP4 bare der nettleseren støtter det).
- **Responsive funn:** grupperte funn med enhet, målinger og selektorer, filtre og fremheving av elementer; kopiering av Markdown, JSON og utskriftsvennlige HTML-rapporter. Unike funn og forekomster på enheter vises separat; valgfrie ergonomiske råd holdes adskilt.
- **Innebygd lokal analyse:** mobil, datamaskin eller begge som standard; observasjoner av innlasting, DOM-basert SEO, tilgjengelighetssjekker med axe og eksperimentelle GEO-signaler. Hver del tilbyr kopiering og nedlasting av sin egen Markdown-rapport. Resultater beholdes i økten og merkes som utdaterte når målet endres; dekning og mislykkede sjekker vises.

**Installasjon:** Last ned `viewgrid-1.1.0-chromium.zip` eller `viewgrid-1.1.0-firefox.zip` og `SHA256SUMS` fra Releases. Chromium: pakk ut, åpne `chrome://extensions`, aktiver utviklermodus og velg Last inn upakket. Firefox: `about:debugging#/runtime/this-firefox` → Last inn midlertidig tillegg → `manifest.json`; tillegget fjernes ved omstart. Bruk signerte AMO-pakker for permanent Firefox-installasjon. Kildepakken (`viewgrid-1.1.0-source.zip`) bygger til `dist/chromium` og `dist/firefox`. GitHub-pakker og butikkgodkjenning er separate; butikkene kan beholde forrige versjon til vurderingen av 1.1.0 er fullført.

**Begrensninger og sikkerhet:** Analysen krever ingen ekstern API, Google/CrUX-forespørsel, konto eller ekstra analyseverktøy. Lokale observasjoner er ikke Lighthouse-poeng eller Core Web Vitals fra virkelige brukere; full nettstedsgjennomgang, DAST og samsvarssertifisering tilbys ikke. GEO-signaler garanterer ikke rangering eller synlighet i KI-tjenester. Ingen funn beviser ikke samsvar; skannegrenser, shadow DOM og nestede rammer fra andre opprinnelser kan begrense dekningen.

Synkronisering av inndata/skjemaer/tastetrykk begrenses til samme origin. Innsamling og gjengivelse blokkeres for passord, engangskoder og betalingsfelt som gjenkjennes gjennom type, autocomplete og navn/ID. Forhåndsvisningen kontrolleres mot det faktiske overordnede arbeidsområdet (eller bekreftet overleggsramme), direkte iframe-identitet og bekreftet frame/document-registrering; meldinger opprettet av siden godtas ikke som bevis på tilknytning.

Utvidelsen har ingen telemetri eller skyproxy; valgte nettsteder gjør sine vanlige nettverksforespørsler. Unntak for innramming krever bekreftede arbeidsområdefaner eller en aktiv enhet over siden: i arbeidsområdefaner fjerner Firefox XFO og CSP `frame-ancestors` i direkte forhåndsvisninger, mens Chromium fjerner XFO og alle CSP-svarhoder i arbeidsområdets underrammer (også nestede rammer). For enhet over siden fjerner Chromium XFO og CSP bare for underrammer på nettstedet i den fanen, samt XFO for forespørsler til det nettstedet fra utvidelsen eller nettstedet selv; Firefox bruker egne avgrensede regler, og reglene fjernes når overlegget lukkes. Vanlige faner beholder innrammingsvernet. Før forhåndsvisninger i arbeidsområdet lastes, fjernes nettstedets service worker-registreringer etter origin (Chromium) eller vertsnavn (Firefox); dette kan også påvirke workerne i vanlige faner for samme nettsted. Sletting av cookies, localStorage, sessionStorage, IndexedDB og CacheStorage forespørres ikke. Tillatelser, innlogging, tredjepartscookies og sandbox-regler kan hindre forhåndsvisning. Profilene angir CSS-visningsstørrelser og valgfrie mobile JS-signaler uten å emulere mobilmaskinvare, DPR eller nettlesermotorer. Ingen fast garanti for RAM, FPS eller forsinkelse gis.

## Utvikling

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

[Utgivelsesnotater](docs/RELEASE_NOTES_1.1.0.md) · [Endringslogg](CHANGELOG.md) · [Personvern](docs/PRIVACY.md) · [Sikkerhet](SECURITY.md) · [Testing](docs/TESTING.md) · [MIT-lisens](LICENSE)

[Sinan Sarıkaya](https://github.com/sinansarikaya) · [Støtt prosjektet](https://github.com/sponsors/sinansarikaya)

[contact@sinansarikaya.dev](mailto:contact@sinansarikaya.dev) · [security@sinansarikaya.dev](mailto:security@sinansarikaya.dev)
