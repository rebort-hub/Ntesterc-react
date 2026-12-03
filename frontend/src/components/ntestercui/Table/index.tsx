'use client';
import { cn } from '@/lib/utils';

interface TableProps extends React.ComponentPropsWithRef<'table'> {
  fixedHeader?: boolean;
  /** 横向滚动时的最小宽度 */
  minWidth?: number | string;
  /** 纵向滚动区域最大高度，默认 25rem */
  maxHeight?: number | string;
}
export function Table({ fixedHeader, minWidth, maxHeight = '32rem', className, style, ...props }: TableProps) {
  const resolvedMaxHeight =
    maxHeight == null ? undefined : typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight;

  return (
    <div
      className={cn('app-table__viewport', { '[&_.app-table__thead]:sticky [&_.app-table__thead]:top-0': fixedHeader }, className)}
      style={resolvedMaxHeight ? ({ maxHeight: resolvedMaxHeight } as React.CSSProperties) : undefined}
    >
      <table
        className="app-table__table"
        style={{ minWidth, ...style }}
        {...props}
      />
    </div>
  );
}

export function TableHeader({ className, ...props }: React.ComponentPropsWithRef<'thead'>) {
  return <thead className={cn('app-table__thead', className)} {...props} />;
}

export function TableHeaderCell({ className, ...props }: React.ComponentPropsWithRef<'th'>) {
  return <th className={cn('app-table__th', className)} {...props} />;
}

export function TableRow({ className, ...props }: React.ComponentPropsWithRef<'tr'>) {
  return <tr className={cn('app-table__tr', className)} {...props} />;
}

export function TableCell({ className, ...props }: React.ComponentPropsWithRef<'td'>) {
  return <td className={cn('app-table__td', className)} {...props} />;
}

interface TableBodyProps extends React.ComponentPropsWithRef<'tbody'> {
  striped?: boolean;
}
export function TableBody({ striped = true, className, ...props }: TableBodyProps) {
  return (
    <tbody
      {...(striped ? { 'data-striped': '' } : {})}
      className={cn('app-table__tbody group', className)}
      {...props}
    />
  );
}
