import React from 'react';
import s from './FormField.module.css';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
  describedBy?: string;
  className?: string;
}

/** The shared on/off switch: a native checkbox with role="switch" underneath. */
export function Switch({ checked, onChange, disabled, ariaLabel, describedBy, className = '' }: SwitchProps) {
  return (
    <span className={[s.switch, className].filter(Boolean).join(' ')}>
      <input
        type="checkbox"
        role="switch"
        className={s.switchInput}
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className={s.switchTrack} aria-hidden="true" />
    </span>
  );
}
