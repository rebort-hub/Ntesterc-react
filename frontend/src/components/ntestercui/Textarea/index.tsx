'use client';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import React from 'react';

const textareaWrap = cva(
  `relative flex w-full min-w-0 border border-line outline-none not-disabled:has-focus:border-primary transition-colors items-center rounded-md
  not-data-[disabled]:hover:border-primary not-disabled:has-focus-visible:ring-3 not-disabled:has-focus-visible:ring-primary/30`,
  {
    variants: {
      state: {
        warning: 'not-disabled:has-focus:border-warning border-warning not-data-[disabled]:hover:border-warning not-disabled:has-focus-visible:ring-warning/40',
        error: 'not-disabled:has-focus:border-danger border-danger not-data-[disabled]:hover:border-danger not-disabled:has-focus-visible:ring-danger/40'
      },
      disabled: {
        true: 'cursor-not-allowed opacity-70 [&_textarea]:cursor-not-allowed'
      }
    }
  }
);

const textarea = cva('outline-none box-border size-full min-h-[4.5rem] w-full p-2 text-sm', {
  variants: {
    resize: {
      none: 'resize-none',
      both: 'resize',
      vertical: 'resize-y',
      horizontal: 'resize-x'
    }
  },
  defaultVariants: {
    resize: 'vertical'
  }
});

type TextAreaVariants = VariantProps<typeof textareaWrap>;
interface TextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'disabled'>, TextAreaVariants {
  rootClassName?: string;
  state?: 'warning' | 'error';
  resize?: 'none' | 'both' | 'vertical' | 'horizontal';
  disabled?: boolean;
  ref?: React.Ref<HTMLTextAreaElement>;
}

export default function Textarea(props: TextareaProps) {
  const { state, disabled, rootClassName, className, style, resize = 'vertical', rows = 3, ref, ...rest } = props;
  return (
    <div
      data-disabled={disabled}
      data-slot="textarea-wrap"
      className={cn(textareaWrap({ state, disabled }), rootClassName)}
      style={style}
    >
      <textarea ref={ref} rows={rows} className={textarea({ resize, className })} disabled={!!disabled} {...rest} />
    </div>
  );
}
