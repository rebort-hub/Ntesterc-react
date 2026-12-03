import { format, isValid, parse } from 'date-fns';

export const DATE_VALUE_FORMAT = 'yyyy-MM-dd';
export const DATETIME_VALUE_FORMAT = 'yyyy-MM-dd HH:mm:ss';
export const DATE_DISPLAY_FORMAT = 'yyyy年MM月dd日';
export const DATETIME_DISPLAY_FORMAT = 'yyyy年MM月dd日 HH:mm:ss';

const PARSE_PATTERNS = [DATETIME_VALUE_FORMAT, "yyyy-MM-dd'T'HH:mm:ss", "yyyy-MM-dd'T'HH:mm", DATE_VALUE_FORMAT];

export function isInCurrentMonth(first: Date, second: Date): boolean {
  return first.getFullYear() === second.getFullYear() && first.getMonth() === second.getMonth();
}

export function isSameDate(first: Date, second: Date): boolean {
  return first.getFullYear() === second.getFullYear() && first.getMonth() === second.getMonth() && first.getDate() === second.getDate();
}

export function isToday(date: Date): boolean {
  return isSameDate(date, new Date());
}

export function parseDateValue(value?: Date | string | number | null): Date | undefined {
  if (value == null || value === '') return undefined;
  if (value instanceof Date) return isValid(value) ? value : undefined;

  const raw = String(value).trim();
  for (const pattern of PARSE_PATTERNS) {
    const parsed = parse(raw, pattern, new Date());
    if (isValid(parsed)) return parsed;
  }

  const fallback = new Date(raw);
  return isValid(fallback) ? fallback : undefined;
}

export function formatDateValue(value?: Date | string | number | null): string {
  const date = parseDateValue(value);
  return date ? format(date, DATE_VALUE_FORMAT) : '';
}

export function formatDateTimeValue(value?: Date | string | number | null): string {
  const date = parseDateValue(value);
  return date ? format(date, DATETIME_VALUE_FORMAT) : '';
}

export function formatDateDisplay(value?: Date | string | number | null, withTime = false): string {
  const date = parseDateValue(value);
  if (!date) return '';
  return format(date, withTime ? DATETIME_DISPLAY_FORMAT : DATE_DISPLAY_FORMAT);
}

export function mergeDateTime(date: Date, hours: number, minutes: number, seconds: number): Date {
  const merged = new Date(date);
  merged.setHours(hours, minutes, seconds, 0);
  return merged;
}

export function clampDateTime(date: Date, min?: string, max?: string): Date {
  const minDate = min ? parseDateValue(min) : undefined;
  const maxDate = max ? parseDateValue(max) : undefined;
  if (minDate && date < minDate) return minDate;
  if (maxDate && date > maxDate) return maxDate;
  return date;
}
