import React, { useMemo, useState } from 'react';
import { BUILTIN_DEVICES, BUILTIN_PRESETS } from '../../core/devices/builtin';
import { mergeDeviceDb } from '../../core/devices/merge';
import {
  DEFAULT_CANVAS_VIEW,
  DEFAULT_GRID_CONFIGURATION,
  DEFAULT_INSPECTOR_VIEW,
  DEFAULT_VIEWPORT_APPEARANCE,
  ZOOM_PRESETS,
  CANVAS_BACKGROUNDS,
  type AlignItemsMode,
  type CanvasBackground,
  type JustifyContentMode,
  type LayoutMode,
  type ViewportAppearance,
} from '../../core/types';
import { clampZoom, effectiveSize } from '../../core/workspace/layout';
import { b } from '../../platform/browser';
import { Button } from '../common/Button';
import { Icon } from '../common/Icon';
import { Switch } from '../common/Switch';
import { useGeometryClass } from '../common/useGeometryClass';
import { getTranslation } from './i18n';
import { useStore } from './store';
import { sendAgentCmd } from './bridge';
import ps from './InspectorPanel.module.css';
import { Select } from '../common/Select';
import { Slider } from '../common/Slider';
import { TextInput } from '../common/TextInput';

const DIMENSION_MIN = 120;
const DIMENSION_MAX = 4096;

/** Keeps typed digits as a draft and commits on Enter or blur, so partial values never resize the device. */
function DimensionInput({ label, value, onCommit }: { label: string; value: number; onCommit(v: number): void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const n = Math.min(DIMENSION_MAX, Math.max(DIMENSION_MIN, Math.round(Number(draft))));
    setDraft(null);
    if (draft.trim() && Number.isFinite(n) && n !== value) onCommit(n);
  };
  return (
    <TextInput
      type="number"
      min={DIMENSION_MIN}
      max={DIMENSION_MAX}
      className={`${ps.input} ${ps.monoInput}`}
      aria-label={label}
      value={draft ?? value}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') setDraft(null);
      }}
    />
  );
}

interface Props {
  onFitRequest: () => void;
}

const GRID_PRESETS: { label: string; columns: number | null; rows: number | null }[] = [
  { label: 'Auto', columns: null, rows: null },
  { label: '2×2', columns: 2, rows: 2 },
  { label: '3×2', columns: 3, rows: 2 },
  { label: '4×2', columns: 4, rows: 2 },
  { label: '4×3', columns: 4, rows: 3 },
];

export function InspectorPanel({ onFitRequest }: Props) {
  const st = useStore();
  const t = getTranslation(st.language);
  const inspector = { ...DEFAULT_INSPECTOR_VIEW, ...st.model.inspector };
  const canvas = { ...DEFAULT_CANVAS_VIEW, ...st.model.canvas };
  const grid = { ...DEFAULT_GRID_CONFIGURATION, ...st.model.grid };

  const [resizing, setResizing] = useState(false);
  const [newLayoutName, setNewLayoutName] = useState('');
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const copy = {
    tr: {
      inspector: 'Denetleyici',
      resize: 'Denetleyiciyi yeniden boyutlandır',
      layout: 'Düzen',
      open: 'Denetleyiciyi aç',
      close: 'Denetleyiciyi gizle',
      selection: 'Seçili cihaz',
      properties: 'Özellikler',
      deviceName: 'Cihaz adı',
      url: 'URL',
      preset: 'Cihaz şablonu',
      viewport: 'Viewport (CSS px)',
      scale: 'Cihaz ölçeği',
      orientation: 'Yön',
      portrait: 'Dikey',
      landscape: 'Yatay',
      dpr: 'DPR (metadata)',
      appearance: 'Görünüm',
      showFrame: 'Çerçeve göster',
      showName: 'Cihaz adını göster',
      showViewport: 'Viewport ölçüsünü göster',
      toolbarMode: 'Araç çubuğu',
      toolbarAlways: 'Her zaman',
      toolbarHover: 'Üzerine gelince',
      toolbarHidden: 'Gizli',
      shadow: 'Cihaz gölgesi',
      emulateMobile: 'Mobil tarayıcı sinyalleri (JS)',
      emulateMobileHint: 'Yalnız bu cihazda, sayfa çalışmaya başladıktan sonra navigator.userAgent, dokunma noktası ve pointer/hover matchMedia değerlerini değiştirir. HTTP başlıkları ve CSS medya sorguları değişmez.',
      emulateMobileReload: 'Değişiklik bir sonraki yenilemede uygulanır.',
      colorScheme: 'Renk şeması',
      resetDevice: 'Varsayılana sıfırla',
      canvasGrid: 'Tuval & Izgara',
      gridPreset: 'Izgara düzeni',
      columns: 'Sütun',
      rows: 'Satır',
      spacing: 'Aralık (px)',
      position: 'Konum (Freeform)',
      snap: 'Kılavuzlara yasla',
      rulers: 'Cetvelleri göster',
      dotted: 'Noktalı arka plan',
      minimap: 'Tuval haritası (taşınca)',
      background: 'Tuval rengi',
      backgrounds: { theme: 'Temaya göre', white: 'Beyaz', slate: 'Arduvaz', sky: 'Gökyüzü', purple: 'Mor', black: 'Siyah' },
      autoFit: 'Otomatik sığdır (Smart Fit)',
      fitNow: 'Şimdi sığdır',
      resetLayout: 'Düzeni sıfırla',
      presets: 'Kayıtlı düzenler',
      saveLayout: 'Düzeni kaydet',
      rename: 'Yeniden adlandır',
      duplicate: 'Çoğalt',
      noSelection: 'Denetlemek için bir cihaz seçin.',
      openBrowser: 'Tarayıcıda aç',
    },
    en: {
      inspector: 'Inspector',
      resize: 'Resize Inspector',
      layout: 'Layout',
      open: 'Open Inspector',
      close: 'Collapse Inspector',
      selection: 'Selection',
      properties: 'Properties',
      deviceName: 'Device name',
      url: 'URL',
      preset: 'Device preset',
      viewport: 'Viewport (CSS px)',
      scale: 'Device zoom',
      orientation: 'Orientation',
      portrait: 'Portrait',
      landscape: 'Landscape',
      dpr: 'Device pixel ratio',
      appearance: 'Appearance',
      showFrame: 'Show frame',
      showName: 'Show device name',
      showViewport: 'Show viewport size',
      toolbarMode: 'Action toolbar',
      toolbarAlways: 'Always visible',
      toolbarHover: 'Hover only',
      toolbarHidden: 'Hidden',
      shadow: 'Device shadow',
      emulateMobile: 'Mobile browser signals (JS)',
      emulateMobileHint: 'Changes navigator.userAgent, touch points and pointer/hover matchMedia for this device only, after the page starts running. HTTP headers and CSS media queries are not changed.',
      emulateMobileReload: 'The change applies on the next reload.',
      colorScheme: 'Color scheme',
      resetDevice: 'Reset to default',
      canvasGrid: 'Canvas & Grid',
      gridPreset: 'Grid preset',
      columns: 'Columns',
      rows: 'Rows',
      spacing: 'Spacing (px)',
      position: 'Position (Freeform)',
      snap: 'Snap to guides',
      rulers: 'Show rulers',
      dotted: 'Dotted canvas',
      minimap: 'Board map (when it overflows)',
      background: 'Canvas colour',
      backgrounds: { theme: 'Follow theme', white: 'White', slate: 'Slate', sky: 'Sky', purple: 'Purple', black: 'Black' },
      autoFit: 'Auto Smart Fit',
      fitNow: 'Fit now',
      resetLayout: 'Reset layout',
      presets: 'Layout presets',
      saveLayout: 'Save layout',
      rename: 'Rename',
      duplicate: 'Duplicate',
      noSelection: 'Select a device to inspect.',
      openBrowser: 'Open in browser',
    },
    no: {
      inspector: 'Inspektør',
      resize: 'Endre størrelse på inspektøren',
      layout: 'Oppsett',
      open: 'Åpne inspektør',
      close: 'Skjul inspektør',
      selection: 'Valgt enhet',
      properties: 'Egenskaper',
      deviceName: 'Enhetsnavn',
      url: 'URL',
      preset: 'Enhetsmal',
      viewport: 'Viewport (CSS px)',
      scale: 'Enhetszoom',
      orientation: 'Retning',
      portrait: 'Stående',
      landscape: 'Liggende',
      dpr: 'Pikseltetthet (DPR)',
      appearance: 'Utseende',
      showFrame: 'Vis ramme',
      showName: 'Vis enhetsnavn',
      showViewport: 'Vis viewport-størrelse',
      toolbarMode: 'Verktøylinje',
      toolbarAlways: 'Alltid synlig',
      toolbarHover: 'Ved peker',
      toolbarHidden: 'Skjult',
      shadow: 'Enhetsskygge',
      emulateMobile: 'Mobile nettlesersignaler (JS)',
      emulateMobileHint: 'Endrer navigator.userAgent, berøringspunkter og pointer/hover i matchMedia bare for denne enheten, etter at siden har startet. HTTP-hoder og CSS-mediespørringer endres ikke.',
      emulateMobileReload: 'Endringen gjelder ved neste innlasting.',
      colorScheme: 'Fargetema',
      resetDevice: 'Tilbakestill til standard',
      canvasGrid: 'Lerret & Rutenett',
      gridPreset: 'Rutenettmal',
      columns: 'Kolonner',
      rows: 'Rader',
      spacing: 'Avstand (px)',
      position: 'Posisjon (Friform)',
      snap: 'Fest til hjelpelinjer',
      rulers: 'Vis linjaler',
      dotted: 'Prikket bakgrunn',
      minimap: 'Tavlekart (ved overflyt)',
      background: 'Lerretsfarge',
      backgrounds: { theme: 'Følg tema', white: 'Hvit', slate: 'Skifer', sky: 'Himmel', purple: 'Lilla', black: 'Svart' },
      autoFit: 'Automatisk Smart Fit',
      fitNow: 'Tilpass nå',
      resetLayout: 'Tilbakestill oppsett',
      presets: 'Lagrede oppsett',
      saveLayout: 'Lagre oppsett',
      rename: 'Gi nytt navn',
      duplicate: 'Dupliser',
      noSelection: 'Velg en enhet for å inspisere.',
      openBrowser: 'Åpne i nettleser',
    },
  }[st.language];

  const allDevices = useMemo(() => mergeDeviceDb(st.customDevices).devices, [st.customDevices]);
  const selected =
    st.model.viewports.find((v) => v.id === st.focusedId) ??
    st.model.viewports.find((v) => !v.hidden) ??
    st.model.viewports[0] ??
    null;
  const profile = selected ? st.profileOf(selected) : null;
  const logical = selected && profile ? effectiveSize(profile, selected.orientation) : null;
  const appearance = selected ? { ...DEFAULT_VIEWPORT_APPEARANCE, ...selected.appearance } : DEFAULT_VIEWPORT_APPEARANCE;

  const panelGeometry = useGeometryClass({ '--vg-inspector-width': inspector.width });

  const toggleSection = (key: string) => {
    const current = inspector.sections[key] ?? true;
    st.setInspectorState({ sections: { ...inspector.sections, [key]: !current } });
  };

  const handleResizeStart = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setResizing(true);
    const startX = e.clientX;
    // the CSS max-width can render the panel narrower than the stored width; start from what is shown
    const startWidth = Math.min(inspector.width, e.currentTarget.parentElement?.offsetWidth ?? inspector.width);
    const onMove = (moveEvent: MouseEvent) => {
      const nextWidth = Math.max(240, Math.min(480, Math.round(startWidth + (startX - moveEvent.clientX))));
      useStore.getState().setInspectorState({ width: nextWidth });
    };
    const onUp = () => {
      setResizing(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  if (!inspector.open) {
    return (
      <div className={ps.reopenRail}>
        <Button
          iconOnly
          onClick={() => st.setInspectorState({ open: true })}
          title={copy.open}
          aria-label={copy.open}
          tooltipPlacement="left"
        >
          <Icon name="chevronLeft" size={14} />
        </Button>
      </div>
    );
  }

  return (
    <aside className={`${ps.panel} ${panelGeometry}`} aria-label={copy.inspector}>
      <div
        className={`${ps.resizeHandle} ${resizing ? ps.resizeHandleActive : ''}`}
        role="separator"
        aria-orientation="vertical"
        aria-label={copy.resize}
        onMouseDown={handleResizeStart}
      />

      <div className={ps.header}>
        <div className={ps.tabs} role="tablist">
          <Button
            role="tab"
            aria-selected={inspector.tab === 'inspector'}
            className={`${ps.tabBtn} ${inspector.tab === 'inspector' ? ps.tabBtnActive : ''}`}
            onClick={() => st.setInspectorState({ tab: 'inspector' })}
          >
            <Icon name="sliders" size={13} /> {copy.inspector}
          </Button>
          <Button
            role="tab"
            aria-selected={inspector.tab === 'layout'}
            className={`${ps.tabBtn} ${inspector.tab === 'layout' ? ps.tabBtnActive : ''}`}
            onClick={() => st.setInspectorState({ tab: 'layout' })}
          >
            <Icon name="layoutGrid" size={13} /> {copy.layout}
          </Button>
        </div>
        <Button
          iconOnly
          className={ps.smallBtn}
          onClick={() => st.setInspectorState({ open: false })}
          title={copy.close}
          aria-label={copy.close}
          tooltipPlacement="left"
        >
          <Icon name="close" size={13} />
        </Button>
      </div>

      <div className={ps.body}>
        {inspector.tab === 'inspector' ? (
          !selected || !profile || !logical ? (
            <div className={ps.emptyHint}>{copy.noSelection}</div>
          ) : (
            <>
              {/* Selection switcher */}
              <div className={ps.section}>
                <label className={ps.field}>
                  <span className={ps.fieldLabel}>{copy.selection}</span>
                  <Select
                    className={ps.select}
                    value={selected.id}
                    onChange={(e) => st.focus(e.target.value)}
                    aria-label={copy.selection}
                  >
                    {st.model.viewports.map((v) => {
                      const p = st.profileOf(v);
                      const sz = effectiveSize(p, v.orientation);
                      return (
                        <option key={v.id} value={v.id}>
                          {p.name} ({sz.width}×{sz.height})
                        </option>
                      );
                    })}
                  </Select>
                </label>
              </div>

              {/* Device Properties */}
              <div className={ps.section}>
                <Button className={ps.sectionHeader} onClick={() => toggleSection('device')}>
                  <span>{copy.properties}</span>
                  <Icon name={inspector.sections.device !== false ? 'chevronUp' : 'chevronDown'} size={13} />
                </Button>

                {inspector.sections.device !== false && (
                  <>
                    <label className={ps.field}>
                      <span className={ps.fieldLabel}>{copy.deviceName}</span>
                      <TextInput
                        className={ps.input}
                        value={profile.name}
                        onChange={(e) => st.updateViewportDevice(selected.id, { name: e.target.value })}
                      />
                    </label>

                    <label className={ps.field}>
                      <span className={ps.fieldLabel}>{copy.url}</span>
                      <div className={ps.row}>
                        <TextInput
                          className={`${ps.input} ${ps.monoInput}`}
                          value={selected.url}
                          onChange={(e) => st.setViewportUrl(selected.id, e.target.value)}
                        />
                        <Button
                          iconOnly
                          className={ps.smallBtn}
                          title={copy.openBrowser}
                          aria-label={copy.openBrowser}
                          onClick={() => {
                            if (selected.url) void b.tabs?.create?.({ url: selected.url });
                          }}
                        >
                          <Icon name="externalLink" size={12} />
                        </Button>
                      </div>
                    </label>

                    <label className={ps.field}>
                      <span className={ps.fieldLabel}>{copy.preset}</span>
                      <Select
                        className={ps.select}
                        value={allDevices.some((d) => d.id === selected.deviceId) ? selected.deviceId : BUILTIN_DEVICES[0]!.id}
                        onChange={(e) => st.applyViewportPreset(selected.id, e.target.value)}
                      >
                        {allDevices.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.width}×{d.height})
                          </option>
                        ))}
                      </Select>
                    </label>

                    <div className={ps.field}>
                      <span className={ps.fieldLabel}>{copy.viewport}</span>
                      <div className={ps.grid2}>
                        <DimensionInput
                          key={`width-${selected.id}`}
                          label="Viewport width"
                          value={logical.width}
                          onCommit={(width) => st.updateViewportDevice(selected.id, { width })}
                        />
                        <DimensionInput
                          key={`height-${selected.id}`}
                          label="Viewport height"
                          value={logical.height}
                          onCommit={(height) => st.updateViewportDevice(selected.id, { height })}
                        />
                      </div>
                    </div>

                    <div className={ps.grid2}>
                      <label className={ps.field}>
                        <span className={ps.fieldLabel}>{copy.scale}</span>
                        <Select
                          className={`${ps.select} ${ps.monoInput}`}
                          value={selected.zoom}
                          onChange={(e) => st.setZoom(selected.id, clampZoom(Number(e.target.value)))}
                        >
                          {[...ZOOM_PRESETS, selected.zoom]
                            .filter((z, i, a) => a.indexOf(z) === i)
                            .sort((a, bVal) => a - bVal)
                            .map((z) => (
                              <option key={z} value={z}>
                                {Math.round(z * 100)}%
                              </option>
                            ))}
                        </Select>
                      </label>

                      <label className={ps.field}>
                        <span className={ps.fieldLabel}>{copy.dpr}</span>
                        <TextInput
                          type="number"
                          min={1}
                          max={4}
                          step={0.5}
                          className={`${ps.input} ${ps.monoInput}`}
                          value={profile.devicePixelRatio}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (val >= 1 && val <= 4) st.updateViewportDevice(selected.id, { devicePixelRatio: val });
                          }}
                        />
                      </label>
                    </div>

                    <div className={ps.field}>
                      <span className={ps.fieldLabel}>{copy.orientation}</span>
                      <div className={ps.grid2}>
                        <Button
                          className={selected.orientation === 'portrait' ? ps.presetBtnActive : ''}
                          onClick={() => {
                            if (selected.orientation !== 'portrait') st.toggleOrientation(selected.id);
                          }}
                        >
                          {copy.portrait}
                        </Button>
                        <Button
                          className={selected.orientation === 'landscape' ? ps.presetBtnActive : ''}
                          onClick={() => {
                            if (selected.orientation !== 'landscape') st.toggleOrientation(selected.id);
                          }}
                        >
                          {copy.landscape}
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Appearance */}
              <div className={ps.section}>
                <Button className={ps.sectionHeader} onClick={() => toggleSection('appearance')}>
                  <span>{copy.appearance}</span>
                  <Icon name={inspector.sections.appearance !== false ? 'chevronUp' : 'chevronDown'} size={13} />
                </Button>

                {inspector.sections.appearance !== false && (
                  <>
                    <label className={ps.toggleRow}>
                      <span>{copy.showFrame}</span>
                      <Switch
                        checked={appearance.frame}
                        onChange={(checked) => st.setViewportAppearance(selected.id, { frame: checked })}
                      />
                    </label>
                    <label className={ps.toggleRow}>
                      <span>{copy.showName}</span>
                      <Switch
                        checked={appearance.showName}
                        onChange={(checked) => st.setViewportAppearance(selected.id, { showName: checked })}
                      />
                    </label>
                    <label className={ps.toggleRow}>
                      <span>{copy.showViewport}</span>
                      <Switch
                        checked={appearance.showViewport}
                        onChange={(checked) => st.setViewportAppearance(selected.id, { showViewport: checked })}
                      />
                    </label>
                    <label className={ps.toggleRow}>
                      <span>{copy.shadow}</span>
                      <Switch
                        checked={appearance.shadow}
                        onChange={(checked) => st.setViewportAppearance(selected.id, { shadow: checked })}
                      />
                    </label>
                    <label className={ps.toggleRow}>
                      <span>{copy.emulateMobile}</span>
                      <Switch
                        checked={Boolean(selected.emulateMobile)}
                        ariaLabel={copy.emulateMobile}
                        describedBy="vg-emulate-mobile-hint"
                        onChange={(checked) => {
                          st.setEmulateMobile(selected.id, checked);
                          void sendAgentCmd([selected.id], 'reload').catch(() => st.showToast(copy.emulateMobileReload));
                        }}
                      />
                    </label>
                    <p id="vg-emulate-mobile-hint" className={ps.hint}>{copy.emulateMobileHint}</p>

                    <label className={ps.field}>
                      <span className={ps.fieldLabel}>{copy.toolbarMode}</span>
                      <Select
                        className={ps.select}
                        value={appearance.toolbar}
                        onChange={(e) =>
                          st.setViewportAppearance(selected.id, { toolbar: e.target.value as ViewportAppearance['toolbar'] })
                        }
                      >
                        <option value="always">{copy.toolbarAlways}</option>
                        <option value="hover">{copy.toolbarHover}</option>
                        <option value="hidden">{copy.toolbarHidden}</option>
                      </Select>
                    </label>

                    <label className={ps.field}>
                      <span className={ps.fieldLabel}>{copy.colorScheme}</span>
                      <Select
                        className={ps.select}
                        value={selected.colorScheme || 'auto'}
                        onChange={(e) => st.setColorScheme(selected.id, e.target.value as 'auto' | 'dark' | 'light')}
                      >
                        <option value="auto">{t.colorSchemeAuto}</option>
                        <option value="dark">{t.colorSchemeDark}</option>
                        <option value="light">{t.colorSchemeLight}</option>
                      </Select>
                    </label>

                    <Button onClick={() => st.resetViewportToDefault(selected.id)}>
                      <Icon name="refresh" size={13} /> {copy.resetDevice}
                    </Button>
                  </>
                )}
              </div>
            </>
          )
        ) : (
          <>
            {/* Layout Tab */}
            <div className={ps.section}>
              <Button className={ps.sectionHeader} onClick={() => toggleSection('layout')}>
                <span>{copy.canvasGrid}</span>
                <Icon name={inspector.sections.layout !== false ? 'chevronUp' : 'chevronDown'} size={13} />
              </Button>

              {inspector.sections.layout !== false && (
                <>
                  <div className={ps.grid2}>
                    {(['grid', 'row', 'col', 'free'] as LayoutMode[]).map((mode) => (
                      <Button
                        key={mode}
                        className={st.model.layout === mode ? ps.presetBtnActive : ''}
                        onClick={() => {
                          st.setLayout(mode);
                          if (mode === 'free' && !st.model.viewports.some((v) => !!v.position)) st.autoAlignAll();
                        }}
                      >
                        {mode === 'grid' ? t.layoutGrid : mode === 'row' ? t.layoutRow : mode === 'col' ? t.layoutCol : t.layoutFree}
                      </Button>
                    ))}
                  </div>

                  {st.model.layout === 'grid' && (
                    <>
                      <div className={ps.field}>
                        <span className={ps.fieldLabel}>{copy.gridPreset}</span>
                        <div className={ps.grid4}>
                          {GRID_PRESETS.map((preset) => {
                            const active = grid.columns === preset.columns && grid.rows === preset.rows;
                            return (
                              <Button
                                key={preset.label}
                                className={`${ps.presetBtn} ${active ? ps.presetBtnActive : ''}`}
                                onClick={() => st.setGridConfiguration({ columns: preset.columns, rows: preset.rows })}
                              >
                                {preset.label}
                              </Button>
                            );
                          })}
                        </div>
                      </div>

                      <div className={ps.grid2}>
                        <label className={ps.field}>
                          <span className={ps.fieldLabel}>{copy.columns}</span>
                          <TextInput
                            type="number"
                            min={1}
                            max={16}
                            placeholder="Auto"
                            className={`${ps.input} ${ps.monoInput}`}
                            value={grid.columns ?? ''}
                            onChange={(e) =>
                              st.setGridConfiguration({ columns: e.target.value ? Number(e.target.value) : null })
                            }
                          />
                        </label>
                        <label className={ps.field}>
                          <span className={ps.fieldLabel}>{copy.rows}</span>
                          <TextInput
                            type="number"
                            min={1}
                            max={16}
                            placeholder="Auto"
                            className={`${ps.input} ${ps.monoInput}`}
                            value={grid.rows ?? ''}
                            onChange={(e) => st.setGridConfiguration({ rows: e.target.value ? Number(e.target.value) : null })}
                          />
                        </label>
                      </div>
                    </>
                  )}

                  {st.model.layout === 'free' && selected && (
                    <div className={ps.field}>
                      <span className={ps.fieldLabel}>{copy.position}</span>
                      <div className={ps.grid2}>
                        <TextInput
                          type="number"
                          min={0}
                          className={`${ps.input} ${ps.monoInput}`}
                          aria-label={`${copy.position} X`}
                          value={Math.round(selected.position?.x ?? 24)}
                          onChange={(e) => {
                            st.beginPositionHistory();
                            st.setPosition(selected.id, {
                              x: Math.max(0, Number(e.target.value) || 0),
                              y: Math.round(selected.position?.y ?? 24),
                            });
                          }}
                        />
                        <TextInput
                          type="number"
                          min={0}
                          className={`${ps.input} ${ps.monoInput}`}
                          aria-label={`${copy.position} Y`}
                          value={Math.round(selected.position?.y ?? 24)}
                          onChange={(e) => {
                            st.beginPositionHistory();
                            st.setPosition(selected.id, {
                              x: Math.round(selected.position?.x ?? 24),
                              y: Math.max(0, Number(e.target.value) || 0),
                            });
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <label className={ps.field}>
                    <span className={ps.fieldLabel}>
                      <span>{copy.spacing}</span>
                      <span>{canvas.spacing}px</span>
                    </span>
                    <Slider
                      min={0}
                      max={96}
                      step={4}
                      value={canvas.spacing}
                      onChange={(e) => st.setCanvasState({ spacing: Number(e.target.value) })}
                    />
                  </label>

                  {st.model.layout !== 'free' && (
                    <div className={ps.grid2}>
                      <Select
                        className={ps.select}
                        value={st.model.alignItems || 'flex-start'}
                        onChange={(e) => st.setAlignItems(e.target.value as AlignItemsMode)}
                        title={t.alignItemsTitle}
                      >
                        <option value="flex-start">{t.alignTop}</option>
                        <option value="center">{t.alignCenterV}</option>
                        <option value="flex-end">{t.alignBottom}</option>
                      </Select>
                      <Select
                        className={ps.select}
                        value={st.model.justifyContent || 'flex-start'}
                        onChange={(e) => st.setJustifyContent(e.target.value as JustifyContentMode)}
                        title={t.justifyContentTitle}
                      >
                        <option value="flex-start">{t.alignLeft}</option>
                        <option value="center">{t.alignCenterH}</option>
                        <option value="flex-end">{t.alignRight}</option>
                        <option value="space-between">{t.alignSpaceBetween}</option>
                      </Select>
                    </div>
                  )}

                  <label className={ps.toggleRow}>
                    <span>{copy.autoFit}</span>
                    <Switch
                      checked={canvas.autoFit}
                      onChange={(checked) => {
                        st.setCanvasState({ autoFit: checked });
                        if (checked) onFitRequest();
                      }}
                    />
                  </label>

                  <label className={ps.toggleRow}>
                    <span>{copy.snap}</span>
                    <Switch checked={canvas.snap} onChange={(checked) => st.setCanvasState({ snap: checked })} />
                  </label>

                  <label className={ps.toggleRow}>
                    <span>{copy.rulers}</span>
                    <Switch checked={canvas.rulers} onChange={(checked) => st.setCanvasState({ rulers: checked })} />
                  </label>

                  <label className={ps.toggleRow}>
                    <span>{copy.dotted}</span>
                    <Switch checked={canvas.dotted} onChange={(checked) => st.setCanvasState({ dotted: checked })} />
                  </label>

                  <label className={ps.toggleRow}>
                    <span>{copy.minimap}</span>
                    <Switch checked={canvas.minimap} onChange={(checked) => st.setCanvasState({ minimap: checked })} />
                  </label>

                  <label className={ps.field}>
                    <span className={ps.fieldLabel}>{copy.background}</span>
                    <Select
                      className={ps.select}
                      value={canvas.background}
                      onChange={(e) => st.setCanvasState({ background: e.target.value as CanvasBackground })}
                    >
                      {CANVAS_BACKGROUNDS.map((value) => (
                        <option key={value} value={value}>{copy.backgrounds[value]}</option>
                      ))}
                    </Select>
                  </label>

                  <div className={ps.grid2}>
                    <Button onClick={onFitRequest}>
                      <Icon name="cornerExpand" size={12} /> {copy.fitNow}
                    </Button>
                    <Button onClick={() => st.resetLayout()}>
                      <Icon name="refresh" size={12} /> {copy.resetLayout}
                    </Button>
                  </div>
                </>
              )}
            </div>

            {/* Layout Presets */}
            <div className={ps.section}>
              <Button className={ps.sectionHeader} onClick={() => toggleSection('presets')}>
                <span>{copy.presets}</span>
                <Icon name={inspector.sections.presets ? 'chevronUp' : 'chevronDown'} size={13} />
              </Button>

              {inspector.sections.presets && (
                <>
                  <div className={ps.row}>
                    <TextInput
                      className={ps.input}
                      placeholder={t.workspaceName}
                      value={newLayoutName}
                      onChange={(e) => setNewLayoutName(e.target.value)}
                    />
                    <Button
                      variant="primary"
                      onClick={() => {
                        st.saveAs(newLayoutName || st.model.name);
                        setNewLayoutName('');
                      }}
                    >
                      {t.save}
                    </Button>
                  </div>

                  {Object.keys(st.savedWorkspaces).map((name) => (
                    <div key={name} className={ps.savedItem}>
                      {renamingKey === name ? (
                        <>
                          <TextInput
                            className={ps.input}
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                st.renameSaved(name, renameDraft);
                                setRenamingKey(null);
                              } else if (e.key === 'Escape') {
                                setRenamingKey(null);
                              }
                            }}
                          />
                          <Button
                            className={ps.smallBtn}
                            onClick={() => {
                              st.renameSaved(name, renameDraft);
                              setRenamingKey(null);
                            }}
                          >
                            <Icon name="check" size={12} />
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className={ps.savedName} title={name}>
                            {name}
                          </span>
                          <div className={ps.savedActions}>
                            <Button className={ps.smallBtn} onClick={() => st.loadSaved(name)}>
                              {t.load}
                            </Button>
                            <Button
                              iconOnly
                              className={ps.smallBtn}
                              title={copy.rename}
                              aria-label={`${copy.rename}: ${name}`}
                              onClick={() => {
                                setRenamingKey(name);
                                setRenameDraft(name);
                              }}
                            >
                              <Icon name="sliders" size={11} />
                            </Button>
                            <Button
                              iconOnly
                              className={ps.smallBtn}
                              title={copy.duplicate}
                              aria-label={`${copy.duplicate}: ${name}`}
                              onClick={() => st.duplicateSaved(name)}
                            >
                              <Icon name="copy" size={11} />
                            </Button>
                            <Button
                              variant="danger"
                              iconOnly
                              className={ps.smallBtn}
                              aria-label={`${t.remove}: ${name}`}
                              onClick={() => st.deleteSaved(name)}
                            >
                              <Icon name="close" size={11} />
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}

                  {BUILTIN_PRESETS.map((preset) => (
                    <div key={preset.name} className={ps.savedItem}>
                      <span className={ps.savedName}>{preset.name}</span>
                      <Button className={ps.smallBtn} onClick={() => st.addPreset(preset.name)}>
                        {t.add}
                      </Button>
                    </div>
                  ))}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
