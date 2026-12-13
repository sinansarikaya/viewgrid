import React from 'react';
import s from './FormField.module.css';

export interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Monospaced text for URLs and numbers that should line up. */
  mono?: boolean;
}

/** The shared single-line field for text, number, URL, e-mail, password and search input. */
export const TextInput = React.forwardRef<HTMLInputElement, TextInputProps>(function TextInput({ className = '', type = 'text', mono = false, ...props }, ref) {
  return <input ref={ref} type={type} className={[s.field, mono ? s.mono : '', className].filter(Boolean).join(' ')} {...props} />;
});
