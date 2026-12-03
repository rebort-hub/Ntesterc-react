'use client';

import { DropdownMenu } from 'radix-ui';
import { IconDots } from '@tabler/icons-react';
import { Button, type ButtonVariants } from '@ntestercui/Button';
import ToolTip from '@ntestercui/Tooltip';
import { cn } from '@/lib/utils';
import { controlSize } from '@/constants/control';
import { TOOLBAR_BUTTON_STYLES } from '@/components/core/toolbar';

type ActionColor = NonNullable<ButtonVariants['colors']>;

type TableActionIconProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: React.ReactNode;
  /** 悬停提示与无障碍标签 */
  label: string;
  colors?: ActionColor;
};

const iconToneClass: Record<ActionColor, string> = {
  primary: 'table-action-icon--primary',
  danger: 'table-action-icon--danger',
  secondary: 'table-action-icon--secondary',
  warning: 'table-action-icon--warning',
  neutral: 'table-action-icon--neutral'
};

const actionIconClass = (colors: ActionColor, className?: string) =>
  cn('table-action-icon', iconToneClass[colors], controlSize.sm, className);


export function TableActions({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('inline-flex items-center gap-1', className)}>{children}</div>;
}


export function TableActionIcon({ icon, label, colors = 'primary', className, ...props }: TableActionIconProps) {
  const button = (
    <button type="button" aria-label={label} className={actionIconClass(colors, className)} {...props}>
      {icon}
    </button>
  );

  return (
    <ToolTip delayDuration={200} trigger={button}>
      {label}
    </ToolTip>
  );
}


const tableToolbarActionClass = 'gap-1.5 px-3 text-sm shrink-0 not-disabled:hover:opacity-100';

export function TableToolbarButton({
  icon,
  children,
  colors = TOOLBAR_BUTTON_STYLES.action.colors,
  className,
  ...props
}: TableActionIconProps & { children: React.ReactNode }) {
  const style = TOOLBAR_BUTTON_STYLES.action
  return (
    <Button variant={style.variant} colors={colors} className={cn(tableToolbarActionClass, className)} {...props}>
      {icon}
      {children}
    </Button>
  );
}

/** 「更多」下拉触发器，需配合 DropdownMenu.Root 使用 */
export function TableActionMoreTrigger({
  label,
  className,
  ...props
}: Omit<TableActionIconProps, 'icon' | 'colors'> & { label: string }) {
  return (
    <ToolTip
      delayDuration={200}
      trigger={
        <DropdownMenu.Trigger asChild>
          <button type="button" aria-label={label} className={actionIconClass('neutral', className)} {...props}>
            <IconDots size={16} />
          </button>
        </DropdownMenu.Trigger>
      }>
      {label}
    </ToolTip>
  );
}
