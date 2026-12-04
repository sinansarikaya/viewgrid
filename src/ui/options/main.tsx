import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../global.css';
import { b } from '../../platform/browser';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { detectBrowserLanguage, loadSharedPreferences, WORKSPACE_STORE_KEY, type UiLanguage } from '../common/language';
import s from './Options.module.css';

const COPY = {
  en: {
    title: 'ViewGrid settings',
    privacy: 'Local-first: no analytics, no tracking and no requests to our servers. Workspaces, devices and reports stay in this browser.',
    global: 'Browser shortcuts',
    globalItems: ['Alt+Shift+V: open the ViewGrid panel', 'Alt+Shift+D: show or hide the device on the current page'],
    globalHint: 'Change them in the browser: chrome://extensions/shortcuts or about:addons › Manage extension shortcuts.',
    workspace: 'Workspace shortcuts',
    workspaceItems: ['A: add device · C: screenshot of the focused device · Shift+C: all devices', 'S: sync on/off · G: next layout · F: focus mode · O: rotate', 'I: issue scan · Shift+R: reload all · 1–9: focus a device · Esc: close'],
    data: 'Data',
    clear: 'Delete all local ViewGrid data',
    clearing: 'Deleting…',
    confirmTitle: 'Delete all local data?',
    confirmText: 'Saved workspaces, custom devices, favourites and settings are removed from this browser. This cannot be undone.',
    cancel: 'Cancel',
    confirm: 'Delete',
    cleared: 'Local data deleted. Reload an open workspace to start fresh.',
    failed: 'Deleting failed. Try again.',
  },
  tr: {
    title: 'ViewGrid ayarları',
    privacy: 'Yerel öncelikli: analiz, izleme ve sunucularımıza istek yok. Workspace, cihaz ve raporlar bu tarayıcıda kalır.',
    global: 'Tarayıcı kısayolları',
    globalItems: ['Alt+Shift+V: ViewGrid panelini açar', 'Alt+Shift+D: geçerli sayfadaki cihazı gösterir veya gizler'],
    globalHint: 'Tarayıcıdan değiştirilebilir: chrome://extensions/shortcuts veya about:addons › Eklenti kısayollarını yönet.',
    workspace: 'Workspace kısayolları',
    workspaceItems: ['A: cihaz ekle · C: odaktaki cihazın ekran görüntüsü · Shift+C: tüm cihazlar', 'S: senkron aç/kapat · G: sonraki düzen · F: odak modu · O: döndür', 'I: sorun taraması · Shift+R: hepsini yenile · 1–9: cihaza odaklan · Esc: kapat'],
    data: 'Veriler',
    clear: 'Tüm yerel ViewGrid verilerini sil',
    clearing: 'Siliniyor…',
    confirmTitle: 'Tüm yerel veriler silinsin mi?',
    confirmText: 'Kayıtlı workspace düzenleri, özel cihazlar, favoriler ve ayarlar bu tarayıcıdan kaldırılır. Bu işlem geri alınamaz.',
    cancel: 'Vazgeç',
    confirm: 'Sil',
    cleared: 'Yerel veriler silindi. Açık bir workspace varsa yeniden yükleyin.',
    failed: 'Silinemedi. Tekrar deneyin.',
  },
  no: {
    title: 'ViewGrid-innstillinger',
    privacy: 'Lokalt først: ingen analyse, ingen sporing og ingen forespørsler til våre servere. Arbeidsområder, enheter og rapporter blir i denne nettleseren.',
    global: 'Nettlesersnarveier',
    globalItems: ['Alt+Shift+V: åpner ViewGrid-panelet', 'Alt+Shift+D: viser eller skjuler enheten på gjeldende side'],
    globalHint: 'Endres i nettleseren: chrome://extensions/shortcuts eller about:addons › Administrer snarveier for utvidelser.',
    workspace: 'Snarveier i arbeidsområdet',
    workspaceItems: ['A: legg til enhet · C: skjermbilde av enheten i fokus · Shift+C: alle enheter', 'S: synkronisering av/på · G: neste layout · F: fokusmodus · O: roter', 'I: problemskanning · Shift+R: last inn alle · 1–9: fokuser en enhet · Esc: lukk'],
    data: 'Data',
    clear: 'Slett alle lokale ViewGrid-data',
    clearing: 'Sletter…',
    confirmTitle: 'Slette alle lokale data?',
    confirmText: 'Lagrede arbeidsområder, egendefinerte enheter, favoritter og innstillinger fjernes fra denne nettleseren. Dette kan ikke angres.',
    cancel: 'Avbryt',
    confirm: 'Slett',
    cleared: 'Lokale data er slettet. Last inn et åpent arbeidsområde på nytt.',
    failed: 'Slettingen mislyktes. Prøv igjen.',
  },
};

function Options() {
  const [language, setLanguage] = useState<UiLanguage>(detectBrowserLanguage());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; error: boolean } | null>(null);
  const t = COPY[language];

  useEffect(() => {
    void loadSharedPreferences().then(prefs => setLanguage(prefs.language));
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const clearData = async () => {
    setBusy(true);
    try {
      await b.storage?.local.remove([WORKSPACE_STORE_KEY]);
      setStatus({ text: t.cleared, error: false });
      setConfirming(false);
    } catch {
      setStatus({ text: t.failed, error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className={s.page}>
      <section className={s.section}>
        <h1 className={s.title}>{t.title}</h1>
        <p className={s.muted}>{t.privacy}</p>
      </section>
      <section className={s.section} aria-labelledby="vg-global-shortcuts">
        <h2 id="vg-global-shortcuts" className={s.heading}>{t.global}</h2>
        <ul className={s.list}>{t.globalItems.map(item => <li key={item}>{item}</li>)}</ul>
        <p className={s.muted}>{t.globalHint}</p>
      </section>
      <section className={s.section} aria-labelledby="vg-workspace-shortcuts">
        <h2 id="vg-workspace-shortcuts" className={s.heading}>{t.workspace}</h2>
        <ul className={s.list}>{t.workspaceItems.map(item => <li key={item}>{item}</li>)}</ul>
      </section>
      <section className={s.section} aria-labelledby="vg-data">
        <h2 id="vg-data" className={s.heading}>{t.data}</h2>
        <Button variant="danger" onClick={() => setConfirming(true)}>{t.clear}</Button>
        <p className={status?.error ? s.error : s.muted} role="status" aria-live="polite">{status?.text ?? ''}</p>
      </section>
      <Modal
        isOpen={confirming}
        onClose={() => { if (!busy) setConfirming(false); }}
        title={t.confirmTitle}
        footer={(
          <div className={s.footer}>
            <Button disabled={busy} onClick={() => setConfirming(false)}>{t.cancel}</Button>
            <Button variant="danger" className={s.confirm} disabled={busy} aria-busy={busy} onClick={() => void clearData()}>
              {busy ? t.clearing : t.confirm}
            </Button>
          </div>
        )}
      >
        <p className={s.confirmText}>{t.confirmText}</p>
      </Modal>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Options />);
