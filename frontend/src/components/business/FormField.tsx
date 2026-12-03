import { type FieldError } from 'react-hook-form';
import { IconAsterisk } from '@tabler/icons-react';
import { cn } from '@/lib/utils';
import { cva } from 'class-variance-authority';
import Show from '../ntestercui/Show';

const labelField = cva('flex relative', {
  variants: {
    layout: {
      vertical: 'flex-col',
      horizontal: 'flex-row items-start',
      compact: 'flex-row items-center gap-2'
    }
  },
  defaultVariants: {
    layout: 'vertical'
  }
});

const label = cva('flex items-center text-sm', {
  variants: {
    layout: {
      vertical: 'mb-1.5 gap-1',
      horizontal: 'mr-3 w-[120px] shrink-0 justify-end pt-2 text-right',
      compact: 'shrink-0 whitespace-nowrap'
    }
  },
  defaultVariants: {
    layout: 'vertical'
  }
});

interface LabelFieldProps {
  id?: string;
  required?: boolean;
  name?: React.ReactNode;
  className?: string;
  hiddenLabel?: boolean;
  /** Truthy shows errorMsg; accepts RHF FieldError / Merge / boolean. */
  showError?: FieldError | boolean | unknown;
  errorMsg?: string;
  labelClassName?: string;
  layout?: 'vertical' | 'horizontal' | 'compact';
  children: React.ReactNode;
}
export default function FormField({ className, labelClassName, hiddenLabel, errorMsg, required, showError, id, name, layout, children }: LabelFieldProps) {
  const compact = layout === 'compact';
  return (
    <div className={cn(labelField({ layout }), hiddenLabel && 'mb-5', className)}>
      <Show when={!hiddenLabel}>
        <label data-slot="form-filed-label" htmlFor={id} className={label({ layout, className: labelClassName })}>
          <Show when={required}>
            <IconAsterisk size={8} strokeWidth={4} className="text-danger" />
          </Show>
          {name}
        </label>
      </Show>
      <div className={cn(compact ? 'w-[11.5rem] shrink-0' : 'flex-1', hiddenLabel && 'relative')} data-slot="form-filed-content">
        <div className="w-full">{children}</div>
        {compact ? null : hiddenLabel ? (
          <p
            className={cn(
              'text-danger pointer-events-none absolute top-full left-0 mt-1 text-xs leading-4',
              showError ? 'visible' : 'invisible'
            )}
          >
            {errorMsg}
          </p>
        ) : (
          <p className={cn('text-danger invisible h-5 text-sm leading-5', { visible: showError })}>{errorMsg}</p>
        )}
      </div>
    </div>
  );
}
