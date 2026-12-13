import React, { useEffect, useState } from 'react';
import { Icon } from '../common/Icon';
import { Checkbox } from '../common/Checkbox';
import { useStore } from './store';
import { getTranslation } from './i18n';
import { getShellTranslation } from './shell-i18n';
import { effectiveSize } from '../../core/workspace/layout';
import { BUILTIN_PRESETS } from '../../core/devices/builtin';
import { b } from '../../platform/browser';
import { Button } from '../common/Button';
import { getDeviceCategoryIconName } from './utils';
import s from './WorkspaceSidebar.module.css';
import { TextInput } from '../common/TextInput';

const COLLAPSE_KEY = 'viewgrid.sidebar.collapsed';

interface Props {
  onScan: () => void;
  onScrollToTop: () => void;
  onFitRequest?: () => void;
  children?: React.ReactNode;
}

type TabType = 'devices' | 'tools' | 'sync' | 'workspace';

export function WorkspaceSidebar({ onScan, onScrollToTop, onFitRequest, children }: Props) {
  const st = useStore();
  const t = getTranslation(st.language);
  const stText = getShellTranslation(st.language);

  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('devices');
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [draggedDeviceId, setDraggedDeviceId] = useState<string | null>(null);
  const [dragOverDeviceId, setDragOverDeviceId] = useState<string | null>(null);
  const [renamingLayout, setRenamingLayout] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Hydrate collapsed state from separate storage key (without touching store.ts)
  useEffect(() => {
    let mounted = true;
    b.storage?.local?.get(COLLAPSE_KEY).then((res) => {
      if (mounted && res && typeof res[COLLAPSE_KEY] === 'boolean') {
        setCollapsed(res[COLLAPSE_KEY]);
      }
    }).catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    void b.storage?.local?.set({ [COLLAPSE_KEY]: next }).catch(() => {});
  };

  const handleTabClick = (tab: TabType) => {
    setActiveTab(tab);
    if (collapsed) {
      setCollapsed(false);
      void b.storage?.local?.set({ [COLLAPSE_KEY]: false }).catch(() => {});
    }
  };

  const allViewports = st.model.viewports;
  const hiddenCount = allViewports.filter((v) => v.hidden).length;

  return (
    <aside
      className={[
        s.sidebar,
        collapsed ? s.sidebarCollapsed : s.sidebarExpanded,
      ].join(' ')}
      aria-label="Workspace tools and devices"
    >
      <div className={s.header}>
        {!collapsed && <span className={s.headerTitle}>{stText.workspace}</span>}
        <Button
          variant="default"
          iconOnly
          className={s.toggleBtn}
          onClick={toggleCollapse}
          title={collapsed ? stText.expandSidebar : stText.collapseSidebar}
          aria-label={collapsed ? stText.expandSidebar : stText.collapseSidebar}
        >
          <Icon name={collapsed ? "chevronRight" : "chevronLeft"} />
        </Button>
      </div>

      <nav className={s.navTabs} aria-label="Sidebar sections">
        <Button
          variant="default"
          className={[s.navTab, activeTab === 'devices' ? s.navTabActive : ''].join(' ')}
          onClick={() => handleTabClick('devices')}
          title={stText.devices}
          tooltipPlacement="right"
          aria-label={stText.devices}
        >
          <span className={s.tabIcon}><Icon name="deviceMobile" /></span>
          {!collapsed && <span>{stText.devices}</span>}
        </Button>

        <Button
          variant="default"
          className={[s.navTab, activeTab === 'tools' ? s.navTabActive : ''].join(' ')}
          onClick={() => handleTabClick('tools')}
          title={stText.tools}
          tooltipPlacement="right"
          aria-label={stText.tools}
        >
          <span className={s.tabIcon}><Icon name="tools" /></span>
          {!collapsed && <span>{stText.tools}</span>}
        </Button>

        <Button
          variant="default"
          className={[s.navTab, activeTab === 'sync' ? s.navTabActive : ''].join(' ')}
          onClick={() => handleTabClick('sync')}
          title={stText.sync}
          tooltipPlacement="right"
          aria-label={stText.sync}
        >
          <span className={s.tabIcon}><Icon name="refresh" /></span>
          {!collapsed && <span>{stText.sync}</span>}
        </Button>

        <Button
          variant="default"
          className={[s.navTab, activeTab === 'workspace' ? s.navTabActive : ''].join(' ')}
          onClick={() => handleTabClick('workspace')}
          title={stText.workspace}
          tooltipPlacement="right"
          aria-label={stText.workspace}
        >
          <span className={s.tabIcon}><Icon name="folder" /></span>
          {!collapsed && <span>{stText.workspace}</span>}
        </Button>
      </nav>

      {!collapsed && (
        <div className={s.content}>
          {/* —— DEVICES TAB —— */}
          {activeTab === 'devices' && (
            <div className={s.section}>
              <div className={s.sectionTitle}>
                <span>{stText.devices} ({allViewports.length})</span>
                <div className={s.deviceActions}>
                  {hiddenCount > 0 && (
                    <span className={s.badge}>{stText.hiddenCount(hiddenCount)}</span>
                  )}
                  <Button
                    iconOnly
                    className={s.sectionAddBtn}
                    onClick={() => st.setPickerOpen(true)}
                    title={st.language === 'tr' ? 'Hızlı cihaz ekle' : st.language === 'no' ? 'Legg til enhet raskt' : 'Quick add device'}
                    aria-label={st.language === 'tr' ? 'Hızlı cihaz ekle' : st.language === 'no' ? 'Legg til enhet raskt' : 'Quick add device'}
                  >
                    <Icon name="plus" size={12} />
                  </Button>
                </div>
              </div>

              <div className={s.deviceList}>
                {allViewports.length === 0 ? (
                  <div className={s.emptyHint}>{stText.noDevices}</div>
                ) : (
                  allViewports.map((v, idx) => {
                    const profile = st.profileOf(v);
                    const size = effectiveSize(profile, v.orientation);
                    const isFocused = st.focusedId === v.id;

                    return (
                      <div
                        key={v.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedDeviceId(v.id);
                          e.dataTransfer.setData('text/plain', v.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragOver={(e) => {
                          if (!draggedDeviceId || draggedDeviceId === v.id) return;
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          setDragOverDeviceId(v.id);
                        }}
                        onDragLeave={() => {
                          if (dragOverDeviceId === v.id) setDragOverDeviceId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const fromId = draggedDeviceId || e.dataTransfer.getData('text/plain');
                          if (fromId && fromId !== v.id) st.reorderById(fromId, v.id);
                          setDraggedDeviceId(null);
                          setDragOverDeviceId(null);
                        }}
                        onDragEnd={() => {
                          setDraggedDeviceId(null);
                          setDragOverDeviceId(null);
                        }}
                        className={[
                          s.deviceItem,
                          isFocused ? s.deviceFocused : '',
                          v.hidden ? s.deviceHidden : '',
                          dragOverDeviceId === v.id ? s.deviceItemDragOver : '',
                        ].join(' ')}
                      >
                        <span className={s.dragHandle} aria-hidden="true">
                          <Icon name="grip" size={12} />
                        </span>
                        <Button
                          variant="default"
                          className={s.deviceSelectBtn}
                          onClick={() => st.focus(v.id)}
                          title={`${profile.name} (${size.width}×${size.height})`}
                          aria-label={`${profile.name} ${size.width}x${size.height}`}
                        >
                          <span className={s.deviceIcon}>
                            <Icon name={getDeviceCategoryIconName(profile.category)} size={15} />
                          </span>
                          <span className={s.deviceText}>
                            <span className={s.deviceName}>{profile.name}</span>
                            <span className={s.deviceMeta}>
                              {size.width} × {size.height}
                            </span>
                          </span>
                        </Button>

                        <div className={s.deviceActions}>
                          <Button
                            variant="default"
                            iconOnly
                            className={`${s.actionBtn} ${!v.hidden ? s.eyeVisible : ''}`}
                            onClick={() => st.toggleHidden(v.id)}
                            title={v.hidden ? stText.unhide : stText.hide}
                            aria-label={`${v.hidden ? stText.unhide : stText.hide} ${profile.name}`}
                          >
                            <Icon name={v.hidden ? 'eyeOff' : 'eye'} size={13} />
                          </Button>

                          <Button
                            variant="default"
                            iconOnly
                            className={s.actionBtn}
                            disabled={idx === 0}
                            onClick={() => st.reorder(idx, idx - 1)}
                            title={stText.moveUp}
                            aria-label={`${stText.moveUp} ${profile.name}`}
                          >
                            <Icon name="arrowUp" size={12} />
                          </Button>

                          <Button
                            variant="default"
                            iconOnly
                            className={s.actionBtn}
                            disabled={idx === allViewports.length - 1}
                            onClick={() => st.reorder(idx, idx + 1)}
                            title={stText.moveDown}
                            aria-label={`${stText.moveDown} ${profile.name}`}
                          >
                            <Icon name="arrowDown" size={12} />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <Button
                variant="primary"
                className={s.addDeviceBtn}
                onClick={() => st.setPickerOpen(true)}
              >
                {stText.addDevice}
              </Button>
            </div>
          )}

          {/* —— TOOLS TAB —— */}
          {activeTab === 'tools' && (
            <div className={s.section}>
              <div className={s.sectionTitle}>
                <span>{stText.tools}</span>
              </div>

              <div className={s.toolGrid}>
                <Button
                  variant="default"
                  className={[s.toolBtn, st.model.touchCursor ? s.toolActive : ''].join(' ')}
                  onClick={st.toggleTouchCursor}
                  title={stText.touchCursor}
                >
                  <span className={s.toolIcon}><Icon name="touchCursor" /></span>
                  <span>{stText.touchCursor}</span>
                </Button>

                <Button
                  variant="default"
                  className={[s.toolBtn, st.model.frames ? s.toolActive : ''].join(' ')}
                  onClick={st.toggleFrames}
                  title={stText.deviceFrames}
                >
                  <span className={s.toolIcon}><Icon name={st.model.frames ? 'frameChecked' : 'frame'} /></span>
                  <span>{stText.deviceFrames}</span>
                </Button>

                <Button
                  variant="default"
                  className={[s.toolBtn, st.focusMode ? s.toolActive : ''].join(' ')}
                  onClick={st.toggleFocusMode}
                  title={stText.focusMode}
                >
                  <span className={s.toolIcon}><Icon name="focus" /></span>
                  <span>{stText.focusMode}</span>
                </Button>

                <Button
                  variant="default"
                  className={s.toolBtn}
                  onClick={() => (onFitRequest ? onFitRequest() : st.fitToScreen())}
                  title={stText.fitToScreen}
                >
                  <span className={s.toolIcon}><Icon name="cornerExpand" /></span>
                  <span>{stText.fitToScreen}</span>
                </Button>

                <Button
                  variant="default"
                  className={s.toolBtn}
                  onClick={onScrollToTop}
                  title={stText.scrollToTop}
                >
                  <span className={s.toolIcon}><Icon name="scrollToTop" /></span>
                  <span>{stText.scrollToTop}</span>
                </Button>

                <Button
                  variant="default"
                  className={s.toolBtn}
                  onClick={onScan}
                  title={stText.scanIssues}
                >
                  <span className={s.toolIcon}><Icon name="search" /></span>
                  <span>{stText.scanIssues}</span>
                </Button>
              </div>
            </div>
          )}

          {/* —— SYNC TAB —— */}
          {activeTab === 'sync' && (
            <div className={s.section}>
              <div className={s.sectionTitle}>
                <span>{stText.sync}</span>
              </div>

              <div className={s.syncList}>
                {(Object.keys(st.model.sync) as (keyof typeof st.model.sync)[]).map((channel) => {
                  const label =
                    channel === 'scroll'
                      ? t.syncScroll
                      : channel === 'click'
                      ? t.syncClick
                      : channel === 'nav'
                      ? t.syncNav
                      : channel === 'reload'
                      ? t.syncReload
                      : channel === 'key'
                      ? t.syncKey
                      : channel === 'input'
                      ? t.syncInput
                      : t.syncForm;

                  return (
                    <label key={channel} className={s.syncRow}>
                      <span>{label}</span>
                      <Checkbox
                        checked={st.model.sync[channel]}
                        onChange={(e) => st.setSync(channel, e.target.checked)}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* —— WORKSPACE TAB —— */}
          {activeTab === 'workspace' && (
            <div className={s.section}>
              <div className={s.sectionTitle}>
                <span>{stText.saveCurrentWorkspace}</span>
              </div>

              <div className={s.saveRow}>
                <TextInput
                  className={s.saveInput}
                  placeholder={t.workspaceName}
                  value={newWorkspaceName || st.model.name}
                  onChange={(e) => setNewWorkspaceName(e.target.value)}
                />
                <Button
                  variant="primary"
                  onClick={() => {
                    st.saveAs(newWorkspaceName || st.model.name);
                    setNewWorkspaceName('');
                  }}
                >
                  {t.save}
                </Button>
              </div>

              <div className={s.sectionTitle}>
                <span>{stText.savedWorkspaces}</span>
              </div>

              <div className={s.deviceList}>
                {Object.keys(st.savedWorkspaces).length === 0 ? (
                  <div className={s.emptyHint}>{t.noViewports}</div>
                ) : (
                  Object.keys(st.savedWorkspaces).map((name) => (
                    <div key={name} className={s.workspaceItem}>
                      {renamingLayout === name ? (
                        <div className={s.saveRow}>
                          <TextInput
                            className={s.saveInput}
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                st.renameSaved(name, renameDraft);
                                setRenamingLayout(null);
                              } else if (e.key === 'Escape') {
                                setRenamingLayout(null);
                              }
                            }}
                          />
                          <Button
                            variant="primary"
                            className={s.actionBtn}
                            onClick={() => {
                              st.renameSaved(name, renameDraft);
                              setRenamingLayout(null);
                            }}
                            aria-label={t.save}
                          >
                            <Icon name="check" size={12} />
                          </Button>
                        </div>
                      ) : (
                        <>
                          <span>{name}</span>
                          <div className={s.deviceActions}>
                            <Button
                              variant="default"
                              className={s.actionBtn}
                              onClick={() => st.loadSaved(name)}
                            >
                              {t.load}
                            </Button>
                            <Button
                              variant="default"
                              iconOnly
                              className={s.actionBtn}
                              onClick={() => {
                                setRenamingLayout(name);
                                setRenameDraft(name);
                              }}
                              title={st.language === 'tr' ? 'Yeniden adlandır' : st.language === 'no' ? 'Gi nytt navn' : 'Rename'}
                              aria-label={`${st.language === 'tr' ? 'Yeniden adlandır' : st.language === 'no' ? 'Gi nytt navn' : 'Rename'}: ${name}`}
                            >
                              <Icon name="sliders" size={11} />
                            </Button>
                            <Button
                              variant="default"
                              iconOnly
                              className={s.actionBtn}
                              onClick={() => st.duplicateSaved(name)}
                              title={t.duplicate}
                              aria-label={`${t.duplicate}: ${name}`}
                            >
                              <Icon name="copy" size={11} />
                            </Button>
                            <Button
                              variant="danger"
                              iconOnly
                              className={s.actionBtn}
                              onClick={() => st.deleteSaved(name)}
                              aria-label={`${st.language === 'tr' ? 'Çalışma alanını sil' : st.language === 'no' ? 'Slett arbeidsområde' : 'Delete workspace'}: ${name}`}
                            >
                              <Icon name="close" />
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className={s.sectionTitle}>
                <span>{t.presets}</span>
              </div>

              <div className={s.deviceList}>
                {BUILTIN_PRESETS.map((p) => (
                  <div key={p.name} className={s.workspaceItem}>
                    <span>{p.name}</span>
                    <Button
                      variant="default"
                      className={s.actionBtn}
                      onClick={() => st.addPreset(p.name)}
                    >
                      {t.add}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {!collapsed && children}
    </aside>
  );
}
