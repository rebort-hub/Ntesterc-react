import { endOfDay, startOfDay, subDays } from 'date-fns';
import { formatDateTimeValue, formatDateValue, parseDateValue } from './dateUtils';

export interface DateRangeValue {
  startDate: string;
  endDate: string;
}

export interface DateRangePreset {
  key: string;
  label: string;
  getRange: (now?: Date) => [Date, Date];
}

export const EMPTY_DATE_RANGE: DateRangeValue = {
  startDate: '',
  endDate: ''
};

export function isEmptyDateRange(value?: DateRangeValue | null) {
  return !value?.startDate && !value?.endDate;
}

export function normalizeDateRange(start: Date, end: Date): [Date, Date] {
  return start <= end ? [start, end] : [end, start];
}

export function isDateInRange(date: Date, start?: Date, end?: Date) {
  if (!start || !end) return false;
  const time = date.getTime();
  return time >= startOfDay(start).getTime() && time <= endOfDay(end).getTime();
}

export function isSameRangeDay(first?: Date, second?: Date) {
  if (!first || !second) return false;
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

export function formatRangeValue(range?: DateRangeValue | null, withTime = false) {
  if (!range || isEmptyDateRange(range)) return '';
  const formatter = withTime ? formatDateTimeValue : formatDateValue;
  const start = formatter(range.startDate);
  const end = formatter(range.endDate);
  if (!start && !end) return '';
  return `${start || '...'} ~ ${end || '...'}`;
}

export function parseRangeValue(range?: DateRangeValue | null): [Date | undefined, Date | undefined] {
  return [parseDateValue(range?.startDate), parseDateValue(range?.endDate)];
}

export function buildRangeValue(start: Date, end: Date, withTime = false): DateRangeValue {
  const [from, to] = normalizeDateRange(start, end);
  const formatter = withTime ? formatDateTimeValue : formatDateValue;
  if (withTime) {
    return {
      startDate: formatter(from),
      endDate: formatter(to)
    };
  }
  return {
    startDate: formatter(startOfDay(from)),
    endDate: formatter(endOfDay(to))
  };
}

export function createRecentDaysPreset(days: number, label: string, key: string): DateRangePreset {
  return {
    key,
    label,
    getRange(now = new Date()) {
      const end = endOfDay(now);
      const start = startOfDay(subDays(now, days - 1));
      return [start, end];
    }
  };
}

export const CUSTOM_RANGE_PRESET_KEY = 'custom';

export const DEFAULT_DATE_RANGE_PRESETS: DateRangePreset[] = [
  createRecentDaysPreset(2, '近两天', 'last2days'),
  createRecentDaysPreset(7, '近一周', 'last7days'),
  createRecentDaysPreset(30, '近一个月', 'last30days')
];

export function getPresetRange(preset: DateRangePreset, now = new Date()) {
  return preset.getRange(now);
}

export function addMonthsSafe(date: Date, amount: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + amount);
  return next;
}

export function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function isSameMonth(first: Date, second: Date) {
  return first.getFullYear() === second.getFullYear() && first.getMonth() === second.getMonth();
}

export function maxDate(first: Date, second: Date) {
  return first > second ? first : second;
}

export function minDate(first: Date, second: Date) {
  return first < second ? first : second;
}

export function shiftMonth(date: Date, offset: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + offset, 1);
  return next;
}
