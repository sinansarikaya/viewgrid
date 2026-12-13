import React from 'react';
import s from './FormField.module.css';

export type SliderProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>;

/** The shared range input. */
export const Slider = React.forwardRef<HTMLInputElement, SliderProps>(function Slider({ className = '', ...props }, ref) {
  return <input ref={ref} type="range" className={[s.slider, className].filter(Boolean).join(' ')} {...props} />;
});
