import React, { useMemo, useState } from 'react';
import { Icon } from '../common/Icon';
import { Checkbox } from '../common/Checkbox';
import { useStore } from './store';
import { MAX_VIEWPORTS, type DeviceCategory, type DeviceProfile, type Orientation } from '../../core/types';

const CATEGORY_ORDER: DeviceCategory[] = ['phone', 'tablet', 'watch', 'laptop', 'desktop', 'tv', 'custom'];
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { DEVICE_CATALOG, filterCatalog, type DeviceBrand } from '../../core/devices/catalog';
import { getDevicePickerTranslation } from './device-picker-i18n';
import s from './DevicePicker.module.css';
import { DeviceThumb } from './DeviceThumb';
import { Select } from '../common/Select';
import { TextInput } from '../common/TextInput';

export function DevicePicker() {
  const st = useStore();
  const t = getDevicePickerTranslation(st.language);

  const [activeCategory, setActiveCategory] = useState<DeviceCategory | 'all' | 'favorite' | 'recent'>('all');
  const [activeBrand, setActiveBrand] = useState<DeviceBrand | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedDirection, setSelectedDirection] = useState<Orientation | 'default'>('default');

  // Custom device draft & validation error
  const [customDraft, setCustomDraft] = useState({
    name: '',
    width: '390',
    height: '844',
    dpr: '3',
  });
  const [customError, setCustomError] = useState<string | null>(null);

  // Device group name draft
  const [groupNameInput, setGroupNameInput] = useState('');

  const currentCount = st.model.viewports.length;
  const remainingSlots = Math.max(0, MAX_VIEWPORTS - currentCount);
  const isLimitReached = remainingSlots <= 0;

  // Filtered devices list
  const filteredDevices = useMemo(() => {
    return filterCatalog({
      category: activeCategory,
      brand: activeBrand,
      query: searchQuery,
      favoriteIds: st.favoriteDeviceIds || [],
      recentIds: st.recentDeviceIds || [],
      customDevices: st.customDevices || [],
    });
  }, [
    activeCategory,
    activeBrand,
    searchQuery,
    st.favoriteDeviceIds,
    st.recentDeviceIds,
    st.customDevices,
  ]);

  // "All" lists devices grouped by category. Recent and favorite views keep their own order.
  const orderedDevices = useMemo(() => {
    if (activeCategory !== 'all') return filteredDevices;
    return [...filteredDevices].sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category));
  }, [activeCategory, filteredDevices]);

  const categoryLabel = (category: DeviceProfile['category']): string => {
    switch (category) {
      case 'phone': return t.phones;
      case 'tablet': return t.tablets;
      case 'watch': return t.watches;
      case 'laptop': return t.laptops;
      case 'desktop': return t.desktops;
      case 'tv': return t.tvs;
      default: return t.custom;
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        if (next.size < remainingSlots) {
          next.add(id);
        }
      }
      return next;
    });
  };

  const selectGroup = (ids: string[]) => {
    const next = new Set<string>();
    for (const id of ids) {
      if (next.size < remainingSlots) {
        next.add(id);
      }
    }
    setSelectedIds(next);
  };

  const handleCommitAdd = () => {
    if (selectedIds.size === 0) return;
    const all = [...DEVICE_CATALOG, ...(st.customDevices || [])];
    let addedCount = 0;

    for (const id of selectedIds) {
      if (currentCount + addedCount >= MAX_VIEWPORTS) break;
      const device = all.find((d) => d.id === id);
      if (device) {
        st.addDevice(device, selectedDirection === 'default' ? device.defaultOrientation : selectedDirection);
        addedCount += 1;
      }
    }

    st.setPickerOpen(false);
  };

  const handleAddSingle = (device: (typeof filteredDevices)[0]) => {
    if (isLimitReached) return;
    st.addDevice(device, selectedDirection === 'default' ? device.defaultOrientation : selectedDirection);
    st.setPickerOpen(false);
  };

  const handleCreateCustom = () => {
    setCustomError(null);
    const name = customDraft.name.trim();
    if (!name) {
      setCustomError(t.errCustomNameRequired);
      return;
    }

    const w = Number(customDraft.width);
    if (!Number.isFinite(w) || isNaN(w) || w < 100 || w > 10000) {
      setCustomError(t.errCustomWidthInvalid);
      return;
    }

    const h = Number(customDraft.height);
    if (!Number.isFinite(h) || isNaN(h) || h < 100 || h > 10000) {
      setCustomError(t.errCustomHeightInvalid);
      return;
    }

    const dpr = Number(customDraft.dpr);
    if (!Number.isFinite(dpr) || isNaN(dpr) || dpr < 0.5 || dpr > 6) {
      setCustomError(t.errCustomDprInvalid);
      return;
    }

    st.addCustom({ name, width: Math.floor(w), height: Math.floor(h), dpr });
    st.setPickerOpen(false);
  };

  const handleSaveGroup = () => {
    const name = groupNameInput.trim();
    if (!name || selectedIds.size === 0) return;
    st.saveDeviceGroup(name, Array.from(selectedIds));
    setGroupNameInput('');
  };

  return (
    <Modal
      isOpen={st.pickerOpen}
      onClose={() => st.setPickerOpen(false)}
      title={t.title}
      ariaLabel={t.title}
    >
      <div className={s.container}>
        {/* Search Bar */}
        <div className={s.searchBar}>
          <TextInput
            className={s.searchInput}
            placeholder={t.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label={t.searchPlaceholder}
          />
        </div>

        {/* Category Tabs */}
        <div className={s.categoryTabs} role="group" aria-label="Device categories">
          {[
            { id: 'all' as const, label: t.all },
            { id: 'phone' as const, label: t.phones },
            { id: 'tablet' as const, label: t.tablets },
            { id: 'laptop' as const, label: t.laptops },
            { id: 'desktop' as const, label: t.desktops },
            { id: 'watch' as const, label: t.watches },
            { id: 'tv' as const, label: t.tvs },
            { id: 'custom' as const, label: t.custom },
            { id: 'favorite' as const, label: t.favorites },
            { id: 'recent' as const, label: t.recents },
          ].map((cat) => (
            <Button
              key={cat.id}
              variant="default"
              className={[s.tabBtn, activeCategory === cat.id ? s.tabBtnActive : ''].join(' ')}
              aria-pressed={activeCategory === cat.id}
              onClick={() => { setActiveCategory(cat.id); setActiveBrand('all'); }}
            >
              {cat.label}
              {cat.id === 'favorite' && <Icon name="star" />}
            </Button>
          ))}
        </div>

        {/* Brand Filters (Brand label localized, Phone/Tablet/All context) */}
        {(activeCategory === 'all' || activeCategory === 'phone' || activeCategory === 'tablet') && (
          <div className={s.brandFilters}>
            <span className={s.brandLabel}>{t.brandLabel}:</span>
            {[
              { id: 'all' as const, label: t.brandAll },
              { id: 'apple' as const, label: t.brandApple },
              { id: 'google' as const, label: t.brandGoogle },
              { id: 'samsung' as const, label: t.brandSamsung },
            ].map((brand) => (
              <Button
                key={brand.id}
                variant="default"
                className={[s.brandChip, activeBrand === brand.id ? s.brandChipActive : ''].join(' ')}
                aria-pressed={activeBrand === brand.id}
                onClick={() => setActiveBrand(brand.id)}
              >
                {brand.label}
              </Button>
            ))}
          </div>
        )}

        {/* Slot Limits Status */}
        <div className={s.slotInfo}>
          <span>{t.slotsRemaining(remainingSlots, MAX_VIEWPORTS)}</span>
          {isLimitReached && <span className={s.slotWarning}>{t.limitReached(MAX_VIEWPORTS)}</span>}
        </div>

        {/* Devices Grid */}
        <div className={s.deviceGrid} role="list" aria-label="Device list">
          {filteredDevices.length === 0 ? (
            <div className={s.emptyList}>{t.noDevicesFound}</div>
          ) : (
            orderedDevices.map((device, index) => {
              const isSelected = selectedIds.has(device.id);
              const isFav = (st.favoriteDeviceIds || []).includes(device.id);
              const startsGroup = index === 0 || orderedDevices[index - 1]!.category !== device.category;

              return (
                <React.Fragment key={device.id}>
                {startsGroup && <h3 className={s.groupHeading}>{categoryLabel(device.category)}</h3>}
                <div
                  className={[s.deviceCard, isSelected ? s.deviceCardSelected : ''].join(' ')}
                  role="listitem"
                >
                  <label className={s.cardSelectArea}>
                    <Checkbox
                      checked={isSelected}
                      disabled={isLimitReached && !isSelected}
                      onChange={() => toggleSelect(device.id)}
                      aria-label={t.ariaSelectDevice(device.name)}
                    />
                    <DeviceThumb device={device} />
                    <div className={s.cardBody}>
                      <span className={s.deviceName} title={device.name}>
                        {device.name}
                      </span>
                      <span className={s.deviceMeta}>{device.width}×{device.height}</span>
                    </div>
                  </label>

                  <div className={s.cardActions}>
                    <Button
                      variant="default"
                      iconOnly
                      className={[s.favBtn, isFav ? s.favBtnActive : ''].join(' ')}
                      onClick={() => st.toggleDeviceFavorite(device.id)}
                      title={t.ariaFavoriteTitle}
                      aria-label={t.ariaToggleFavorite(device.name)}
                      aria-pressed={isFav}
                    >
                      <Icon name={isFav ? "starFilled" : "star"} />
                    </Button>

                    <Button
                      variant="default"
                      className={s.actionBtn}
                      disabled={isLimitReached}
                      onClick={() => handleAddSingle(device)}
                      title={t.addDevice}
                      aria-label={t.ariaAddSingle(device.name)}
                    >
                      +
                    </Button>
                  </div>
                </div>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Multi-selection Action Bar */}
        <div className={s.actionBar}>
          <div className={s.directionControls}>
            <span>{t.direction}:</span>
            <Select
              className={s.directionSelect}
              value={selectedDirection}
              onChange={(e) => setSelectedDirection(e.target.value as Orientation | 'default')}
              aria-label={t.direction}
            >
              <option value="default">{st.language === 'tr' ? 'Cihazın varsayılanı' : st.language === 'no' ? 'Enhetens standard' : 'Device default'}</option>
              <option value="portrait">{t.portrait}</option>
              <option value="landscape">{t.landscape}</option>
            </Select>
          </div>

          <Button
            variant="primary"
            disabled={selectedIds.size === 0 || isLimitReached}
            onClick={handleCommitAdd}
          >
            {selectedIds.size > 0 ? t.addSelected(selectedIds.size) : t.addDevice}
          </Button>
        </div>

        {/* Device Groups Section */}
        <div className={s.groupsSection}>
          <div className={s.sectionHeader}>{t.groupsTitle}</div>
          <div className={s.groupRow}>
            <TextInput
              className={s.inputName}
              placeholder={t.groupNamePlaceholder}
              value={groupNameInput}
              onChange={(e) => setGroupNameInput(e.target.value)}
              aria-label={t.groupNamePlaceholder}
            />
            <Button
              variant="default"
              disabled={selectedIds.size === 0 || !groupNameInput.trim()}
              onClick={handleSaveGroup}
            >
              {t.saveGroupBtn}
            </Button>
          </div>

          {st.deviceGroups && Object.keys(st.deviceGroups).length > 0 && (
            <div className={s.groupList}>
              {Object.entries(st.deviceGroups).map(([name, ids]) => (
                <DeviceGroupRow
                  key={name}
                  name={name}
                  count={ids.length}
                  language={st.language}
                  loadLabel={t.loadGroupBtn}
                  deleteLabel={t.ariaDeleteGroup(name)}
                  onLoad={() => selectGroup(ids)}
                  onDelete={() => st.deleteDeviceGroup(name)}
                  onRename={(to) => st.renameDeviceGroup(name, to)}
                  onDuplicate={() => st.duplicateDeviceGroup(name)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Create Custom Device Section with Explicit Validation */}
        <div className={s.customSection}>
          <div className={s.sectionHeader}>{t.customSectionTitle}</div>
          {customError && (
            <div className={s.validationError} role="alert">
              {customError}
            </div>
          )}
          <div className={s.customFormRow}>
            <TextInput
              className={s.inputName}
              placeholder={t.deviceName}
              value={customDraft.name}
              onChange={(e) => {
                setCustomDraft({ ...customDraft, name: e.target.value });
                if (customError) setCustomError(null);
              }}
              aria-label={t.deviceName}
            />
            <TextInput
              type="number"
              className={s.inputNum}
              min={100}
              max={10000}
              placeholder={t.width}
              value={customDraft.width}
              onChange={(e) => {
                setCustomDraft({ ...customDraft, width: e.target.value });
                if (customError) setCustomError(null);
              }}
              aria-label={t.width}
            />
            <TextInput
              type="number"
              className={s.inputNum}
              min={100}
              max={10000}
              placeholder={t.height}
              value={customDraft.height}
              onChange={(e) => {
                setCustomDraft({ ...customDraft, height: e.target.value });
                if (customError) setCustomError(null);
              }}
              aria-label={t.height}
            />
            <TextInput
              type="number"
              className={s.inputNum}
              min={0.5}
              max={6}
              step={0.25}
              placeholder={t.dpr}
              value={customDraft.dpr}
              onChange={(e) => {
                setCustomDraft({ ...customDraft, dpr: e.target.value });
                if (customError) setCustomError(null);
              }}
              aria-label={t.dpr}
            />
            <Button
              variant="default"
              disabled={isLimitReached}
              onClick={handleCreateCustom}
            >
              {t.addCustom}
            </Button>
          </div>
        </div>

        {/* Provenance and Testing Disclaimer */}
        <div className={s.disclaimer}>
          {t.provenanceDisclaimer}
        </div>
      </div>
    </Modal>
  );
}

const GROUP_ROW_LABELS: Record<string, { rename: string; duplicate: string; save: string; cancel: string; renameLabel: string }> = {
  en: { rename: 'Rename', duplicate: 'Duplicate', save: 'Save name', cancel: 'Cancel', renameLabel: 'Set name' },
  tr: { rename: 'Yeniden adlandır', duplicate: 'Kopyala', save: 'Adı kaydet', cancel: 'Vazgeç', renameLabel: 'Küme adı' },
  no: { rename: 'Gi nytt navn', duplicate: 'Dupliser', save: 'Lagre navn', cancel: 'Avbryt', renameLabel: 'Settnavn' },
};

interface DeviceGroupRowProps {
  name: string;
  count: number;
  language: string;
  loadLabel: string;
  deleteLabel: string;
  onLoad: () => void;
  onDelete: () => void;
  onRename: (to: string) => void;
  onDuplicate: () => void;
}

export function DeviceGroupRow({ name, count, language, loadLabel, deleteLabel, onLoad, onDelete, onRename, onDuplicate }: DeviceGroupRowProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const L = GROUP_ROW_LABELS[language] ?? GROUP_ROW_LABELS.en!;
  return (
    <div className={s.groupItem}>
      {draft === null ? (
        <span>
          <strong>{name}</strong> ({count})
        </span>
      ) : (
        <form
          className={s.groupRename}
          onSubmit={(event) => {
            event.preventDefault();
            onRename(draft);
            setDraft(null);
          }}
        >
          <TextInput
            className={s.groupRenameInput}
            aria-label={L.renameLabel}
            maxLength={60}
            value={draft}
            autoFocus
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button type="submit" variant="primary" className={s.actionBtn}>{L.save}</Button>
          <Button type="button" className={s.actionBtn} onClick={() => setDraft(null)}>{L.cancel}</Button>
        </form>
      )}
      <div className={s.cardActions}>
        <Button variant="default" className={s.actionBtn} onClick={onLoad}>{loadLabel}</Button>
        {draft === null && (
          <Button variant="default" className={s.actionBtn} onClick={() => setDraft(name)}>{L.rename}</Button>
        )}
        <Button variant="default" className={s.actionBtn} onClick={onDuplicate}>{L.duplicate}</Button>
        <Button variant="danger" iconOnly className={s.actionBtn} onClick={onDelete} aria-label={deleteLabel}>
          <Icon name="close" />
        </Button>
      </div>
    </div>
  );
}
