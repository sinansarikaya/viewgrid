import React, { useRef } from 'react';
import { Button, type ButtonProps } from './Button';
import s from './FormField.module.css';

export interface FileButtonProps extends Omit<ButtonProps, 'onChange' | 'onClick'> {
  accept?: string;
  onFile: (file: File) => void;
}

/** The shared file picker: a Button opens the hidden native file input. */
export function FileButton({ accept, onFile, children, ...buttonProps }: FileButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button {...buttonProps} onClick={() => input.current?.click()}>{children}</Button>
      <input
        ref={input}
        type="file"
        tabIndex={-1}
        aria-hidden="true"
        accept={accept}
        className={s.fileInput}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
    </>
  );
}
