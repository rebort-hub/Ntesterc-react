'use client';
import { useEffect, useState } from 'react';
import { IconCalendar } from '@tabler/icons-react';
import { startOfDay } from 'date-fns';
import { Popover } from '../Popover';
import RangeMonthPanel from '../RangeMonthPanel';
import { cn } from '@/lib/utils';
import { inputWrap, type InputWrapVariants } from '../shared/controlStyles';
import { formatDateDisplay } from '../shared/dateUtils';
import {
  buildRangeValue,
  CUSTOM_RANGE_PRESET_KEY,
  DEFAULT_DATE_RANGE_PRESETS,
  EMPTY_DATE_RANGE,
  formatRangeValue,
  getPresetRange,
  isEmptyDateRange,
  parseRangeValue,
  shiftMonth,
  type DateRangePreset,
  type DateRangeValue
} from '../shared/rangeUtils';

interface DateRangePickerProps extends InputWrapVariants {
  value?: DateRangeValue;
  defaultValue?: DateRangeValue;
  onChange?: (value: DateRangeValue) => void;
  onBlur?: () => void;
  className?: string;
  style?: React.CSSProperties;
  disabled?: boolean;
  placeholder?: string;
  showTime?: boolean;
  presets?: DateRangePreset[] | false;
  presetAutoConfirm?: boolean;
}

export default function DateRangePicker({
  value,
  defaultValue,
  onChange,
  onBlur,
  className,
  style,
  disabled,
  placeholder = '开始日期 ~ 结束日期',
  showTime = false,
  presets = DEFAULT_DATE_RANGE_PRESETS,
  presetAutoConfirm = true,
  size,
  state,
  rounded
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [innerValue, setInnerValue] = useState<DateRangeValue>(defaultValue ?? EMPTY_DATE_RANGE);
  const [activePreset, setActivePreset] = useState(CUSTOM_RANGE_PRESET_KEY);
  const [draftStart, setDraftStart] = useState<Date | undefined>();
  const [draftEnd, setDraftEnd] = useState<Date | undefined>();
  const [hoverDate, setHoverDate] = useState<Date | undefined>();
  const [leftMonth, setLeftMonth] = useState(() => startOfDay(new Date()));
  const [rightMonth, setRightMonth] = useState(() => shiftMonth(startOfDay(new Date()), 1));

  const isControlled = value !== undefined;
  const currentValue = isControlled ? (value ?? EMPTY_DATE_RANGE) : innerValue;
  const displayValue = formatRangeValue(currentValue, showTime);

  const presetList = presets === false ? [] : presets;

  const setValue = (nextValue: DateRangeValue) => {
    if (!isControlled) {
      setInnerValue(nextValue);
    }
    onChange?.(nextValue);
  };

  const syncDraftFromValue = (range: DateRangeValue) => {
    const [start, end] = parseRangeValue(range);
    setDraftStart(start);
    setDraftEnd(end);

    const anchor = start ?? end ?? new Date();
    const nextLeft = startOfDay(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
    let nextRight = end ? startOfDay(new Date(end.getFullYear(), end.getMonth(), 1)) : shiftMonth(nextLeft, 1);
    if (nextRight <= nextLeft) {
      nextRight = shiftMonth(nextLeft, 1);
    }
    setLeftMonth(nextLeft);
    setRightMonth(nextRight);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      syncDraftFromValue(currentValue);
      setActivePreset(CUSTOM_RANGE_PRESET_KEY);
      setHoverDate(undefined);
    } else {
      onBlur?.();
    }
    setOpen(nextOpen);
  };

  const commitRange = (start: Date, end: Date, close = true) => {
    setValue(buildRangeValue(start, end, showTime));
    if (close) {
      setOpen(false);
    }
  };

  const handleDateClick = (date: Date) => {
    setActivePreset(CUSTOM_RANGE_PRESET_KEY);

    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(date);
      setDraftEnd(undefined);
      return;
    }

    if (draftStart && !draftEnd) {
      const [start, end] = date < draftStart ? [date, draftStart] : [draftStart, date];
      setDraftStart(start);
      setDraftEnd(end);
    }
  };

  const handlePresetClick = (preset: DateRangePreset) => {
    setActivePreset(preset.key);
    const [start, end] = getPresetRange(preset);
    setDraftStart(start);
    setDraftEnd(end);

    const nextLeft = startOfDay(new Date(start.getFullYear(), start.getMonth(), 1));
    let nextRight = startOfDay(new Date(end.getFullYear(), end.getMonth(), 1));
    if (nextRight <= nextLeft) {
      nextRight = shiftMonth(nextLeft, 1);
    }
    setLeftMonth(nextLeft);
    setRightMonth(nextRight);

    if (presetAutoConfirm) {
      commitRange(start, end, true);
    }
  };

  const handleCustomClick = () => {
    setActivePreset(CUSTOM_RANGE_PRESET_KEY);
  };

  const handleClear = () => {
    setDraftStart(undefined);
    setDraftEnd(undefined);
    setActivePreset(CUSTOM_RANGE_PRESET_KEY);
    setValue(EMPTY_DATE_RANGE);
    setOpen(false);
  };

  const handleConfirm = () => {
    if (!draftStart || !draftEnd) return;
    commitRange(draftStart, draftEnd, true);
  };

  const updateLeftMonth = (date: Date) => {
    setLeftMonth(startOfDay(new Date(date.getFullYear(), date.getMonth(), 1)));
    if (date >= rightMonth) {
      setRightMonth(shiftMonth(date, 1));
    }
  };

  const updateRightMonth = (date: Date) => {
    setRightMonth(startOfDay(new Date(date.getFullYear(), date.getMonth(), 1)));
    if (date <= leftMonth) {
      setLeftMonth(shiftMonth(date, -1));
    }
  };

  useEffect(() => {
    if (isControlled) {
      setInnerValue(value ?? EMPTY_DATE_RANGE);
    }
  }, [isControlled, value]);

  return (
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
          className={cn(inputWrap({ size, state, disabled, rounded }), 'w-full min-w-52 cursor-pointer text-left disabled:cursor-not-allowed', className)}
          style={style}>
          <span className={cn('flex-1 truncate outline-none', isEmptyDateRange(currentValue) && 'text-description')}>
            {displayValue || placeholder}
          </span>
          <IconCalendar className="shrink-0 text-description" size={18} />
        </button>
      }>
      <div className="flex overflow-visible">
        {presetList.length ? (
          <aside className="border-line flex w-24 shrink-0 flex-col border-r py-2">
            <button
              type="button"
              className={cn(
                'px-3 py-2 text-left text-sm transition-colors hover:bg-neutral/50',
                activePreset === CUSTOM_RANGE_PRESET_KEY && 'state-tint-primary font-medium'
              )}
              onClick={handleCustomClick}>
              自定义
            </button>
            {presetList.map((preset) => (
              <button
                key={preset.key}
                type="button"
                className={cn(
                  'px-3 py-2 text-left text-sm transition-colors hover:bg-neutral/50',
                  activePreset === preset.key && 'state-tint-primary font-medium'
                )}
                onClick={() => handlePresetClick(preset)}>
                {preset.label}
              </button>
            ))}
          </aside>
        ) : null}

        <div className="min-w-0">
          <div className="flex items-center gap-2 border-b border-line px-3 py-2 text-sm">
            <span className="rounded border border-line px-2 py-1 text-foreground">{draftStart ? formatDateDisplay(draftStart, showTime) : '开始日期'}</span>
            <span className="text-description">~</span>
            <span className="rounded border border-line px-2 py-1 text-foreground">{draftEnd ? formatDateDisplay(draftEnd, showTime) : '结束日期'}</span>
          </div>

          <div className="flex">
            <RangeMonthPanel
              viewDate={leftMonth}
              onViewDateChange={updateLeftMonth}
              rangeStart={draftStart}
              rangeEnd={draftEnd}
              hoverDate={hoverDate}
              onHoverDate={setHoverDate}
              onDateClick={handleDateClick}
            />
            <RangeMonthPanel
              viewDate={rightMonth}
              onViewDateChange={updateRightMonth}
              rangeStart={draftStart}
              rangeEnd={draftEnd}
              hoverDate={hoverDate}
              onHoverDate={setHoverDate}
              onDateClick={handleDateClick}
              className="border-l border-line"
            />
          </div>

          <div className="flex items-center justify-between border-t border-line px-3 py-2.5">
            <button type="button" className="text-primary text-sm leading-none hover:opacity-80" onClick={handleClear}>
              清空
            </button>
            <button
              type="button"
              className="text-primary text-sm leading-none hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!draftStart || !draftEnd}
              onClick={handleConfirm}>
              确定
            </button>
          </div>
        </div>
      </div>
    </Popover>
  );
}

export type { DateRangePreset, DateRangeValue };
export {
  CUSTOM_RANGE_PRESET_KEY,
  DEFAULT_DATE_RANGE_PRESETS,
  EMPTY_DATE_RANGE,
  buildRangeValue,
  createRecentDaysPreset,
  formatRangeValue,
  isEmptyDateRange
} from '../shared/rangeUtils';
