import React, { useEffect, useState } from 'react';
import { Icon } from '../common/Icon';
import { Button } from '../common/Button';
import s from './SettingsModal.module.css';
import { useStore, DEFAULT_SHORTCUTS } from './store';
import { b } from '../../platform/browser';
import { isFirefoxWorkspace, siteDataRemoval } from '../../core/security/preview';
import { settingsText } from './settings-i18n';

function formatEventKeyCombo(e: React.KeyboardEvent): string {
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.metaKey) parts.push('⌘');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');

  const key = e.key;
  if (!['Control', 'Shift', 'Alt', 'Meta'].includes(key)) {
    // Normal key
    parts.push(key.length === 1 ? key.toUpperCase() : key);
  }

  return parts.join('+');
}

export function SettingsModal() {
  const st = useStore();
  const [recordingAction, setRecordingAction] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const c = settingsText(st.language);
  const removal = siteDataRemoval([st.model.url, ...st.model.viewports.map((v) => v.url)], isFirefoxWorkspace(location.href));
  const hosts = removal ? removal.hosts.join(', ') : '';

  // Some browsers never focus a clicked button, so blur alone cannot disarm the confirm step.
  useEffect(() => {
    if (!confirmClear) return;
    const timer = window.setTimeout(() => setConfirmClear(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmClear]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (recordingAction) {
          setRecordingAction(null);
        } else {
          st.setSettingsOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [recordingAction, st]);


  const handleRecordKey = (e: React.KeyboardEvent, actionKey: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;

    const combo = formatEventKeyCombo(e);
    if (combo) {
      st.setShortcut(actionKey, combo);
      setRecordingAction(null);
      st.showToast(c.shortcutUpdated(combo));
    }
  };

  const handleClearSiteData = async () => {
    if (!removal) return;
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    setClearing(true);
    try {
      if (!b.browsingData) throw new Error('browsingData unavailable');
      await b.browsingData.remove(removal.options, removal.dataToRemove);
      st.reloadAllFrames();
      st.showToast(c.clearDone);
    } catch {
      st.showToast(c.clearFailed);
    } finally {
      setClearing(false);
    }
  };

  const shortcutKeys = ['openWorkspace', 'reloadAll', 'hardReload', 'addDevice', 'focusMode', 'toggleFrames', 'shotFocused', 'shotAll', 'compare'];

  return (
    <div className={s.overlay} onClick={() => st.setSettingsOpen(false)}>
      <div className={s.modal} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="vg-settings-title">
        <div className={s.header}>
          <div className={s.headerTitle}>
            <Icon name="settings" />
            <span id="vg-settings-title">{c.title}</span>
          </div>
          <Button
            className={s.closeBtn}
            onClick={() => st.setSettingsOpen(false)}
            title={c.close}
            aria-label={c.close}
          >
            <Icon name="close" />
          </Button>
        </div>

        <div className={s.body}>
          {/* Section 1: Keyboard Shortcuts */}
          <div className={s.section}>
            <div className={s.sectionTitle}>
              <Icon name="keyboard" />
              <span>{c.shortcuts}</span>
            </div>
            <div className={s.sectionDesc}>
              {c.shortcutsHint}
            </div>

            <div className={s.shortcutGrid}>
              {shortcutKeys.map((key) => {
                const isRecording = recordingAction === key;
                const combo = st.shortcuts[key] || DEFAULT_SHORTCUTS[key] || '—';

                return (
                  <React.Fragment key={key}>
                    <span className={s.shortcutLabel}>{c.actions[key]}</span>
                    <Button
                      className={`${s.shortcutKeyBtn} ${isRecording ? s.recording : ''}`}
                      onClick={() => setRecordingAction(isRecording ? null : key)}
                      onKeyDown={(e) => isRecording && handleRecordKey(e, key)}
                      title={isRecording ? c.recordTitle : c.editTitle}
                      aria-label={`${c.actions[key]}: ${combo}`}
                    >
                      {isRecording ? c.pressKeys : combo}
                    </Button>
                  </React.Fragment>
                );
              })}
            </div>

            <div className={s.btnRowRight}>
              <Button
                className={s.actionBtn}
                onClick={() => {
                  st.resetShortcuts();
                  st.showToast(c.shortcutsReset);
                }}
              >
                {c.resetShortcuts}
              </Button>
            </div>
          </div>

          {/* Section 2: Cache & Network Behavior */}
          <div className={s.section}>
            <div className={s.sectionTitle}>
              <Icon name="zap" />
              <span>{c.network}</span>
            </div>

            <div className={s.settingRow}>
              <div className={s.settingInfo}>
                <div className={s.settingTitle}>{c.bypassTitle}</div>
                <div className={s.settingDesc}>
                  {c.bypassDesc}
                </div>
              </div>
              <Button
                className={`${s.toggle} ${st.bypassCacheOnLoad ? s.toggleActive : ''}`}
                onClick={() => st.setBypassCacheOnLoad(!st.bypassCacheOnLoad)}
                aria-label={c.bypassTitle}
                aria-pressed={st.bypassCacheOnLoad}
              >
                <div className={s.toggleThumb} />
              </Button>
            </div>

            <div className={s.settingRow}>
              <div className={s.settingInfo}>
                <div className={s.settingTitle}>{c.clearTitle}</div>
                <div className={s.settingDesc}>
                  {removal ? c.clearDesc(hosts) : c.clearNoSite}
                </div>
              </div>
              <Button
                className={`${s.actionBtn} ${s.dangerBtn}`}
                onClick={handleClearSiteData}
                onBlur={() => setConfirmClear(false)}
                disabled={!removal || clearing}
                aria-busy={clearing}
              >
                <Icon name="trash" /> {confirmClear ? c.clearConfirm : c.clearBtn}
              </Button>
            </div>
          </div>

          {/* Section 3: Appearance & Defaults */}
          <div className={s.section}>
            <div className={s.sectionTitle}>
              <Icon name="palette" />
              <span>{c.appearance}</span>
            </div>

            <div className={s.settingRow}>
              <div className={s.settingInfo}>
                <div className={s.settingTitle}>{c.framesTitle}</div>
                <div className={s.settingDesc}>
                  {c.framesDesc}
                </div>
              </div>
              <Button
                className={`${s.toggle} ${st.model.frames ? s.toggleActive : ''}`}
                onClick={() => st.toggleFrames()}
                aria-label={c.framesTitle}
                aria-pressed={st.model.frames}
              >
                <div className={s.toggleThumb} />
              </Button>
            </div>

            <div className={s.settingRow}>
              <div className={s.settingInfo}>
                <div className={s.settingTitle}>{c.touchTitle}</div>
                <div className={s.settingDesc}>
                  {c.touchDesc}
                </div>
              </div>
              <Button
                className={`${s.toggle} ${st.model.touchCursor ? s.toggleActive : ''}`}
                onClick={() => st.toggleTouchCursor()}
                aria-label={c.touchTitle}
                aria-pressed={st.model.touchCursor}
              >
                <div className={s.toggleThumb} />
              </Button>
            </div>
          </div>
        </div>

        <div className={s.footer}>
          <Button className={s.actionBtn} onClick={() => st.setSettingsOpen(false)}>
            {c.done}
          </Button>
        </div>
      </div>
    </div>
  );
}
