'use client';
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

interface TimePickerProps {
  value: Date;
  onChange: (next: Date) => void;
  className?: string;
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

interface TimeColumnProps {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}

function TimeColumn({ label, value, max, onChange }: TimeColumnProps) {
  const activeRef = useRef<HTMLButtonElement>(null);
  const items = Array.from({ length: max + 1 }, (_, index) => index);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'center' });
  }, [value]);

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <span className="mb-1 text-xs text-description">{label}</span>
      <div className="border-line h-36 w-full overflow-y-auto rounded-md border">
        {items.map((item) => (
          <button
            key={item}
            ref={item === value ? activeRef : undefined}
            type="button"
            className={cn(
              'w-full py-1.5 text-center text-sm transition-colors hover:bg-neutral/50',
              item === value && 'bg-primary font-medium text-white hover:bg-primary/90'
            )}
            onClick={() => onChange(item)}>
            {pad(item)}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function TimePicker({ value, onChange, className }: TimePickerProps) {
  const update = (hours: number, minutes: number, seconds: number) => {
    const next = new Date(value);
    next.setHours(hours, minutes, seconds, 0);
    onChange(next);
  };

  return (
    <div className={cn('grid grid-cols-3 gap-2 border-t border-line px-3 py-3', className)}>
      <TimeColumn label="时" value={value.getHours()} max={23} onChange={(hours) => update(hours, value.getMinutes(), value.getSeconds())} />
      <TimeColumn label="分" value={value.getMinutes()} max={59} onChange={(minutes) => update(value.getHours(), minutes, value.getSeconds())} />
      <TimeColumn label="秒" value={value.getSeconds()} max={59} onChange={(seconds) => update(value.getHours(), value.getMinutes(), seconds)} />
    </div>
  );
}
