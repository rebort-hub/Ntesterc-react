import { cva, type VariantProps } from 'class-variance-authority';
import { controlSize } from '@/constants/control';

export const inputWrap = cva(
  `relative px-3 border border-line outline-none not-disabled:has-focus:border-primary transition-colors flex gap-2 items-center 
  not-data-[disabled]:hover:border-primary not-disabled:has-focus-visible:ring-3 not-disabled:has-focus-visible:ring-primary/30`,
  {
    variants: {
      size: {
        sm: `rounded ${controlSize.sm} text-sm`,
        md: `rounded-md ${controlSize.md} text-sm`,
        lg: 'rounded-lg h-12'
      },
      state: {
        warning: 'not-disabled:has-focus:border-warning border-warning not-data-[disabled]:hover:border-warning not-disabled:has-focus-visible:ring-warning/30',
        error: 'not-disabled:has-focus:border-danger border-danger not-data-[disabled]:hover:border-danger not-disabled:has-focus-visible:ring-danger/30'
      },
      disabled: {
        true: 'opacity-50 cursor-not-allowed'
      },
      rounded: {
        true: 'rounded-full'
      }
    },
    defaultVariants: {
      size: 'md'
    }
  }
);

export type InputWrapVariants = VariantProps<typeof inputWrap>;
