'use client';
import { useEffect, useRef, useState } from 'react';
import { IconCalendar } from '@tabler/icons-react';
import { Popover } from '../Popover';
import CardCalendar from '../CardCalendar';
import TimePicker from '../TimePicker';
import { cn } from '@/lib/utils';
import { inputWrap, type InputWrapVariants } from '../shared/controlStyles';
import {
  clampDateTime,
  formatDateDisplay,
  formatDateTimeValue,
  formatDateValue,
  parseDateValue
} from '../shared/dateUtils';

interface DatePickerProps
  extends Omit<
      React.InputHTMLAttributes<HTMLInputElement>,
      'size' | 'type' | 'value' | 'defaultValue' | 'disabled' | 'prefix' | 'suffix'
    >,
    InputWrapVariants {
  value?: string;
  defaultValue?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  showTime?: boolean;
  disabled?: boolean;
}

function createChangeEvent(name: string | undefined, value: string): React.ChangeEvent<HTMLInputElement> {
  return {
    target: { name, value },
    currentTarget: { name, value }
  } as React.ChangeEvent<HTMLInputElement>;
}

function createFocusEvent(element: HTMLInputElement): React.FocusEvent<HTMLInputElement> {
  return {
    target: element,
    currentTarget: element,
    relatedTarget: null
  } as React.FocusEvent<HTMLInputElement>;
}

function formatPickerValue(value?: Date | string | number | null, withTime = false) {
  return withTime ? formatDateTimeValue(value) : formatDateValue(value);
}

export default function DatePicker({
  className,
  style,
  placeholder,
  value,
  defaultValue,
  disabled,
  name,
  onChange,
  onBlur,
  inputRef,
  prefix,
  suffix,
  size,
  state,
  rounded,
  min,
  max,
  showTime = false,
  ...props
}: DatePickerProps) {
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [innerValue, setInnerValue] = useState(() => formatPickerValue(defaultValue, showTime));
  const [draftDate, setDraftDate] = useState<Date>(() => parseDateValue(defaultValue) ?? new Date());

  const isControlled = value !== undefined;
  const currentValue = isControlled ? formatPickerValue(value, showTime) : innerValue;
  const selectedDate = parseDateValue(currentValue);
  const displayValue = formatDateDisplay(currentValue, showTime);
  const resolvedPlaceholder = placeholder ?? (showTime ? '年 / 月 / 日  时:分:秒' : '年 / 月 / 日');

  const setValue = (nextValue: string) => {
    if (!isControlled) {
      setInnerValue(nextValue);
    }
    onChange?.(createChangeEvent(name, nextValue));
  };

  const commitDate = (date: Date, close = true) => {
    const minValue = min == null ? undefined : String(min);
    const maxValue = max == null ? undefined : String(max);
    const next = clampDateTime(date, minValue, maxValue);
    setValue(formatPickerValue(next, showTime));
    if (close) {
      setOpen(false);
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const base = parseDateValue(currentValue) ?? new Date();
      setDraftDate(base);
    }
    setOpen(nextOpen);
    if (!nextOpen && hiddenInputRef.current) {
      onBlur?.(createFocusEvent(hiddenInputRef.current));
    }
  };

  const handleCalendarChange = (date: Date) => {
    setDraftDate(date);
    if (!showTime) {
      commitDate(date, true);
    }
  };

  const handleTimeChange = (date: Date) => {
    setDraftDate(date);
  };

  const handleToday = () => {
    const today = new Date();
    setDraftDate(today);
    commitDate(today, true);
  };

  const handleClear = () => {
    setValue('');
    setOpen(false);
  };

  const handleConfirm = () => {
    commitDate(draftDate, true);
  };

  const assignRef = (node: HTMLInputElement | null) => {
    hiddenInputRef.current = node;
    if (typeof inputRef === 'function') {
      inputRef(node);
    } else if (inputRef) {
      inputRef.current = node;
    }
  };

  useEffect(() => {
    if (isControlled) {
      setInnerValue(formatPickerValue(value, showTime));
    }
  }, [isControlled, showTime, value]);

  return (
    <>
      <Popover
        open={open}
        onOpenChange={handleOpenChange}
        hiddenArrow
        className="overflow-visible p-0"
        align="start"
        modal={false}
        trigger={
          <button
            type="button"
            disabled={disabled}
            aria-haspopup="dialog"
            aria-expanded={open}
            className={cn(inputWrap({ size, state, disabled, rounded }), 'w-full cursor-pointer text-left disabled:cursor-not-allowed', className)}
            style={style}>
            {prefix ? <>{prefix}</> : null}
            <span className={cn('flex-1 truncate outline-none', !displayValue && 'text-description')}>{displayValue || resolvedPlaceholder}</span>
            {suffix ?? <IconCalendar className="shrink-0 text-description" size={18} />}
          </button>
        }
        {...props}>
        <div className="w-72 overflow-visible">
          <CardCalendar value={showTime ? draftDate : selectedDate} onValueChange={handleCalendarChange} className="border-none shadow-none" />
          {showTime ? <TimePicker value={draftDate} onChange={handleTimeChange} /> : null}
          <div className="flex items-center justify-between border-t border-line px-3 py-2.5">
            <button type="button" className="text-primary text-sm leading-none hover:opacity-80" onClick={handleClear}>
              清除
            </button>
            <div className="flex items-center gap-4">
              <button type="button" className="text-primary text-sm leading-none hover:opacity-80" onClick={handleToday}>
                今天
              </button>
              {showTime ? (
                <button type="button" className="text-primary text-sm leading-none hover:opacity-80" onClick={handleConfirm}>
                  确定
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </Popover>
      <input
        ref={assignRef}
        type="hidden"
        name={name}
        value={currentValue}
        disabled={disabled}
        min={min}
        max={max}
        tabIndex={-1}
        aria-hidden
        readOnly
      />
    </>
  );
}

export { DATE_VALUE_FORMAT } from '../shared/dateUtils';
