import React, { useState } from 'react';
import { Button } from '../common/Button';
import { Icon } from '../common/Icon';
import s from './SideToolbar.module.css';

const LABELS: Record<string, { tools: string; hide: string; show: string }> = {
  en: { tools: 'Tools', hide: 'Hide tools', show: 'Show tools' },
  tr: { tools: 'Araçlar', hide: 'Araçları gizle', show: 'Araçları göster' },
  no: { tools: 'Verktøy', hide: 'Skjul verktøy', show: 'Vis verktøy' },
};

/**
 * Vertical tool strip on the right edge. It slides out from the edge and folds back with its handle,
 * so the workspace keeps the full width for devices.
 */
export function SideToolbar({ language, children }: { language: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  const copy = LABELS[language] ?? LABELS.en!;
  return (
    <div className={[s.root, open ? s.open : s.closed].join(' ')} data-side-toolbar data-state={open ? 'open' : 'closed'}>
      <Button
        variant="default"
        className={s.handle}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? copy.hide : copy.show}
        title={open ? copy.hide : copy.show}
      >
        <Icon name={open ? 'chevronRight' : 'chevronLeft'} />
      </Button>
      <aside className={s.panel} aria-label={copy.tools}>
        {children}
      </aside>
    </div>
  );
}
