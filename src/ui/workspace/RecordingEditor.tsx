import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { TextInput } from '../common/TextInput';
import {
  RECORDING_SPEEDS,
  exportedSeconds,
  formatElapsed,
  needsReencode,
  normalizeTrim,
  pickExportMime,
  recordingFileName,
  type RecordingFormat,
  type RecordingSpeed,
} from '../../core/capture/recording';
import { clearPendingRecording, getPendingRecording, subscribeRecording } from './recording';
import { reencodeRecording } from './recording-export';
import { downloadBlob } from './bridge';
import { useStore } from './store';
import { useGeometryClass } from '../common/useGeometryClass';
import s from './RecordingEditor.module.css';

const COPY = {
  en: {
    title: 'Recording', start: 'Start (s)', end: 'End (s)', here: 'Use current position', speed: 'Speed', format: 'Format',
    mp4Unavailable: 'This browser cannot write MP4; WebM is used.', length: (v: string) => `Exported length: ${v}`,
    invalid: 'The clip must be at least 0.5 s and inside the recording.', save: 'Save', saving: 'Exporting…', cancelExport: 'Stop export',
    discard: 'Discard', confirmDiscard: 'Discard this recording? It has not been saved.', keep: 'Keep editing', discardNow: 'Discard recording',
    saved: (v: string) => `Recording saved (${v})`, failed: (v: string) => `Export failed: ${v}`, visible: 'Keep this tab visible while exporting.',
    empty: 'The recording contains no video. The shared tab or window may not have produced any frames; try again.',
  },
  tr: {
    title: 'Kayıt', start: 'Başlangıç (sn)', end: 'Bitiş (sn)', here: 'Şu anki konumu kullan', speed: 'Hız', format: 'Biçim',
    mp4Unavailable: 'Bu tarayıcı MP4 yazamıyor; WebM kullanılır.', length: (v: string) => `Dışa aktarılan uzunluk: ${v}`,
    invalid: 'Klip en az 0,5 sn olmalı ve kaydın içinde kalmalı.', save: 'Kaydet', saving: 'Dışa aktarılıyor…', cancelExport: 'Dışa aktarmayı durdur',
    discard: 'Vazgeç', confirmDiscard: 'Bu kayıt silinsin mi? Henüz kaydedilmedi.', keep: 'Düzenlemeye devam et', discardNow: 'Kaydı sil',
    saved: (v: string) => `Kayıt kaydedildi (${v})`, failed: (v: string) => `Dışa aktarılamadı: ${v}`, visible: 'Dışa aktarırken bu sekmeyi görünür tutun.',
    empty: 'Kayıtta görüntü yok. Paylaşılan sekme ya da pencere hiç kare üretmemiş olabilir; tekrar deneyin.',
  },
  no: {
    title: 'Opptak', start: 'Start (s)', end: 'Slutt (s)', here: 'Bruk nåværende posisjon', speed: 'Hastighet', format: 'Format',
    mp4Unavailable: 'Denne nettleseren kan ikke skrive MP4; WebM brukes.', length: (v: string) => `Eksportert lengde: ${v}`,
    invalid: 'Klippet må være minst 0,5 s og innenfor opptaket.', save: 'Lagre', saving: 'Eksporterer…', cancelExport: 'Stopp eksporten',
    discard: 'Forkast', confirmDiscard: 'Forkaste dette opptaket? Det er ikke lagret.', keep: 'Fortsett redigeringen', discardNow: 'Forkast opptaket',
    saved: (v: string) => `Opptak lagret (${v})`, failed: (v: string) => `Eksporten mislyktes: ${v}`, visible: 'Hold denne fanen synlig under eksporten.',
    empty: 'Opptaket inneholder ingen video. Den delte fanen eller vinduet laget kanskje ingen bilder; prøv igjen.',
  },
};

const supported = (mime: string) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime);

/** Trim, speed and container editor for a finished workspace recording. */
export function RecordingEditor() {
  const pending = useSyncExternalStore(subscribeRecording, getPendingRecording);
  return pending ? <Editor key={pending.startedAt.getTime()} /> : null;
}

function Editor() {
  const pending = getPendingRecording()!;
  const language = useStore((st) => st.language);
  const showToast = useStore((st) => st.showToast);
  const t = COPY[language] ?? COPY.en;
  const duration = Math.round(pending.seconds * 10) / 10;
  const [startText, setStartText] = useState('0');
  const [endText, setEndText] = useState(String(duration));
  const [touched, setTouched] = useState(false);
  const [speed, setSpeed] = useState<RecordingSpeed>(1);
  const mp4Mime = useMemo(() => pickExportMime('mp4', supported), []);
  const [format, setFormat] = useState<RecordingFormat>('webm');
  const [progress, setProgress] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const progressGeometry = useGeometryClass({ '--vg-progress': progress ?? 0 });
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewUrl = useMemo(() => URL.createObjectURL(pending.blob), [pending.blob]);
  useEffect(() => () => URL.revokeObjectURL(previewUrl), [previewUrl]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const trim = normalizeTrim(Number(startText), Number(endText), duration);
  const edit = trim ? { ...trim, speed, format } : null;
  const busy = progress !== null;

  const here = (setter: (v: string) => void) => {
    const now = videoRef.current?.currentTime;
    if (now !== undefined && Number.isFinite(now)) setter(String(Math.round(now * 10) / 10));
  };

  const save = async () => {
    setTouched(true);
    if (!edit || busy) return;
    const fileName = recordingFileName({ device: pending.device, startedAt: pending.startedAt, ext: format });
    try {
      let blob = pending.blob;
      if (needsReencode(edit, duration, 'webm')) {
        const mime = pickExportMime(format, supported);
        if (!mime) throw new Error('UNSUPPORTED_FORMAT');
        abortRef.current = new AbortController();
        setProgress(0);
        blob = await reencodeRecording(pending.blob, edit, mime, setProgress, abortRef.current.signal);
      }
      downloadBlob(blob, fileName);
      showToast(t.saved(formatElapsed(exportedSeconds(edit) * 1000)));
      clearPendingRecording();
    } catch (error) {
      if ((error as DOMException).name !== 'AbortError') showToast(t.failed((error as Error).message));
    } finally {
      abortRef.current = null;
      setProgress(null);
    }
  };

  const requestClose = () => {
    if (busy) return;
    setConfirming(true);
  };

  if (pending.blob.size === 0) {
    return (
      <Modal isOpen onClose={clearPendingRecording} title={t.title} footer={<div className={s.footer}><Button onClick={clearPendingRecording}>{t.discard}</Button></div>}>
        <p className={s.error} role="alert">{t.empty}</p>
      </Modal>
    );
  }

  const footer = confirming ? (
    <div className={s.footer}>
      <p className={s.warning} role="alert">{t.confirmDiscard}</p>
      <Button onClick={() => setConfirming(false)}>{t.keep}</Button>
      <Button variant="danger" onClick={clearPendingRecording}>{t.discardNow}</Button>
    </div>
  ) : (
    <div className={s.footer}>
      {busy ? <Button onClick={() => abortRef.current?.abort()}>{t.cancelExport}</Button> : <Button onClick={requestClose}>{t.discard}</Button>}
      <Button variant="primary" className={s.save} disabled={busy || (touched && !edit)} aria-busy={busy} onClick={() => void save()}>
        {busy ? t.saving : t.save}
      </Button>
    </div>
  );

  return (
    <Modal isOpen onClose={requestClose} title={`${t.title} · ${formatElapsed(duration * 1000)}`} size="wide" footer={footer}>
      <div className={s.editor}>
        <video ref={videoRef} className={s.preview} src={previewUrl} controls muted playsInline />
        <div className={s.grid}>
          <label className={s.field}>
            <span>{t.start}</span>
            <TextInput type="number" inputMode="decimal" min={0} max={duration} step={0.1} value={startText} disabled={busy}
              aria-invalid={touched && !trim} aria-describedby="vg-trim-error"
              onChange={(e) => setStartText(e.target.value)} onBlur={() => setTouched(true)} />
          </label>
          <Button disabled={busy} onClick={() => here(setStartText)}>{t.here}</Button>
          <label className={s.field}>
            <span>{t.end}</span>
            <TextInput type="number" inputMode="decimal" min={0} max={duration} step={0.1} value={endText} disabled={busy}
              aria-invalid={touched && !trim} aria-describedby="vg-trim-error"
              onChange={(e) => setEndText(e.target.value)} onBlur={() => setTouched(true)} />
          </label>
          <Button disabled={busy} onClick={() => here(setEndText)}>{t.here}</Button>
        </div>
        <p id="vg-trim-error" className={s.error} role={touched && !trim ? 'alert' : undefined}>{touched && !trim ? t.invalid : ''}</p>
        <div className={s.row} role="group" aria-label={t.speed}>
          <span className={s.label}>{t.speed}</span>
          {RECORDING_SPEEDS.map((value) => (
            <Button key={value} aria-pressed={speed === value} className={speed === value ? s.selected : ''} disabled={busy} onClick={() => setSpeed(value)}>
              {value}×
            </Button>
          ))}
        </div>
        <div className={s.row} role="group" aria-label={t.format}>
          <span className={s.label}>{t.format}</span>
          <Button aria-pressed={format === 'webm'} className={format === 'webm' ? s.selected : ''} disabled={busy} onClick={() => setFormat('webm')}>WebM</Button>
          <Button aria-pressed={format === 'mp4'} className={format === 'mp4' ? s.selected : ''} disabled={busy || !mp4Mime} onClick={() => setFormat('mp4')}>MP4</Button>
          {!mp4Mime && <span className={s.hint}>{t.mp4Unavailable}</span>}
        </div>
        {edit && <p className={s.hint}>{t.length(formatElapsed(exportedSeconds(edit) * 1000))}</p>}
        {busy && (
          <div className={s.progressBlock}>
            <div className={s.progress} role="progressbar" aria-label={t.saving} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((progress ?? 0) * 100)}>
              <span className={`${s.bar} ${progressGeometry}`} />
            </div>
            <p className={s.hint}>{t.visible}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
