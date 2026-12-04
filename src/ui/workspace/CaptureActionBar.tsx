import React, { useSyncExternalStore } from 'react';
import { Button } from '../common/Button';
import { downloadBlob } from './bridge';
import { useStore } from './store';
import { copyCaptureToClipboard, dismissCapture, getPendingCapture, subscribeCapture } from './capture-actions';
import s from './CaptureActionBar.module.css';

const LABELS: Record<string, { saved: string; download: string; copy: string; copied: string; unsupported: string; close: string }> = {
  en: { saved: 'Screenshot ready', download: 'Download', copy: 'Copy image', copied: 'Image copied to clipboard', unsupported: 'Copying images is not supported here. Use Download instead.', close: 'Close' },
  tr: { saved: 'Ekran görüntüsü hazır', download: 'İndir', copy: 'Görüntüyü kopyala', copied: 'Görüntü panoya kopyalandı', unsupported: 'Bu tarayıcıda görüntü kopyalanamıyor. İndir seçeneğini kullanın.', close: 'Kapat' },
  no: { saved: 'Skjermbilde klart', download: 'Last ned', copy: 'Kopier bilde', copied: 'Bildet er kopiert til utklippstavlen', unsupported: 'Kopiering av bilder støttes ikke her. Bruk Last ned i stedet.', close: 'Lukk' },
};

/** Shows the latest single capture with download and copy actions until the user dismisses it. */
export function CaptureActionBar() {
  const pending = useSyncExternalStore(subscribeCapture, getPendingCapture, getPendingCapture);
  const language = useStore((state) => state.language);
  if (!pending) return null;
  const L = LABELS[language] ?? LABELS.en!;

  const copy = async () => {
    try {
      await copyCaptureToClipboard(pending.blob);
      useStore.getState().showToast(L.copied);
    } catch {
      useStore.getState().showToast(L.unsupported);
    }
  };

  return (
    <div className={s.bar} role="status" aria-label={L.saved}>
      <span className={s.label}>{L.saved}: {pending.filename}</span>
      <Button type="button" variant="primary" onClick={() => downloadBlob(pending.blob, pending.filename)}>{L.download}</Button>
      <Button type="button" onClick={() => void copy()}>{L.copy}</Button>
      <Button type="button" iconOnly onClick={dismissCapture} aria-label={L.close} title={L.close}>×</Button>
    </div>
  );
}
