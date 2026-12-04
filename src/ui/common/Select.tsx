import React from 'react';
import s from './FormField.module.css';

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

/** The shared drop-down; the same size and states as TextInput. */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select({ className = '', children, ...props }, ref) {
  return <select ref={ref} className={[s.field, s.select, className].filter(Boolean).join(' ')} {...props}>{children}</select>;
});
