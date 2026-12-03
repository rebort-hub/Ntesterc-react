'use client';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import DatePicker from '../DatePicker';
import { inputWrap, type InputWrapVariants } from '../shared/controlStyles';

const input = cva('outline-none size-full disabled:cursor-not-allowed');

interface InputProps extends Omit<React.ComponentPropsWithoutRef<'input'>, 'size' | 'disabled' | 'prefix'>, InputWrapVariants {
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
}
export default function Input({ size, state, prefix, suffix, disabled, rounded, className, style, ref, type, value, defaultValue, ...props }: InputProps) {
  if (type === 'date' || type === 'datetime-local') {
    return (
      <DatePicker
        inputRef={ref as React.Ref<HTMLInputElement>}
        size={size}
        state={state}
        prefix={prefix}
        suffix={suffix}
        disabled={!!disabled}
        rounded={rounded}
        className={className}
        style={style}
        showTime={type === 'datetime-local'}
        value={typeof value === 'string' ? value : undefined}
        defaultValue={typeof defaultValue === 'string' ? defaultValue : undefined}
        {...props}
      />
    );
  }

  return (
    <div ref={ref} {...(disabled ? { 'data-disabled': '' } : {})} className={cn(inputWrap({ size, state, disabled, rounded }), className)} style={style}>
      {prefix ? <>{prefix}</> : null}
      <input
        className={input()}
        disabled={!!disabled}
        type={type}
        value={value}
        defaultValue={defaultValue}
        {...props}
      />
      {suffix ? <>{suffix}</> : null}
    </div>
  );
}
