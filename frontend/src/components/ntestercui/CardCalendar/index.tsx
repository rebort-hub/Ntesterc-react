'use client';
import { useEffect, useMemo, useState } from 'react';
import { cva } from 'class-variance-authority';
import { IconChevronLeft, IconChevronRight, IconChevronsLeft, IconChevronsRight } from '@tabler/icons-react';
import { Button } from '../Button';
import CalendarGenerator from '../shared/calendar';
import { cn } from '@/lib/utils';
import { isInCurrentMonth, isSameDate, isToday, parseDateValue } from '../shared/dateUtils';

const calendar = new CalendarGenerator();
const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
const monthLabels = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

type PanelView = 'date' | 'month' | 'year';

const calendarItem = cva('flex size-9 items-center justify-center rounded-md text-sm transition-colors select-none', {
  variants: {
    isInCurrentMonth: {
      false: 'text-description/50'
    },
    isSelected: {
      true: 'bg-primary font-medium text-white hover:bg-primary/90',
      false: 'hover:bg-neutral/60'
    },
    isToday: {
      true: 'ring-1 ring-primary/40 ring-inset'
    }
  }
});

const panelItem = cva('flex h-10 items-center justify-center rounded-md text-sm transition-colors select-none', {
  variants: {
    isSelected: {
      true: 'bg-primary font-medium text-white hover:bg-primary/90',
      false: 'hover:bg-neutral/60'
    }
  }
});

interface CardCalendarProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue'> {
  defaultValue?: Date;
  value?: Date;
  startWeekOnSunday?: boolean;
  onValueChange?: (value: Date) => void;
  ref?: React.Ref<HTMLDivElement>;
}

export default function CardCalendar({ defaultValue, value, startWeekOnSunday = false, onValueChange, className, ...props }: CardCalendarProps) {
  const parsedValue = useMemo(() => parseDateValue(value ?? defaultValue), [value, defaultValue]);
  const [viewDate, setViewDate] = useState(parsedValue ?? new Date());
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(parsedValue);
  const [panelView, setPanelView] = useState<PanelView>('date');

  const dateList = useMemo(() => {
    const { list } = calendar.generate({
      year: viewDate.getFullYear(),
      month: viewDate.getMonth() + 1,
      startWeekOnSunday
    });
    return list;
  }, [viewDate, startWeekOnSunday]);

  const decadeStart = Math.floor(viewDate.getFullYear() / 10) * 10;
  const yearOptions = useMemo(() => Array.from({ length: 12 }, (_, index) => decadeStart - 1 + index), [decadeStart]);

  const onDateSelect = (date: Date) => {
    const next = selectedDate
      ? new Date(date.getFullYear(), date.getMonth(), date.getDate(), selectedDate.getHours(), selectedDate.getMinutes(), selectedDate.getSeconds())
      : date;
    setSelectedDate(next);
    setViewDate(next);
    onValueChange?.(next);
  };

  const changeMonth = (offset: number) => {
    const clonedDate = new Date(viewDate);
    clonedDate.setMonth(clonedDate.getMonth() + offset);
    setViewDate(clonedDate);
  };

  const changeYear = (offset: number) => {
    const clonedDate = new Date(viewDate);
    clonedDate.setFullYear(clonedDate.getFullYear() + offset);
    setViewDate(clonedDate);
  };

  const changeDecade = (offset: number) => {
    const clonedDate = new Date(viewDate);
    clonedDate.setFullYear(clonedDate.getFullYear() + offset * 12);
    setViewDate(clonedDate);
  };

  const handlePrevPrimary = () => {
    if (panelView === 'year') changeDecade(-1);
    else if (panelView === 'month') changeYear(-1);
    else changeMonth(-1);
  };

  const handlePrevSecondary = () => {
    if (panelView === 'year') changeDecade(-1);
    else changeYear(-1);
  };

  const handleNextPrimary = () => {
    if (panelView === 'year') changeDecade(1);
    else if (panelView === 'month') changeYear(1);
    else changeMonth(1);
  };

  const handleNextSecondary = () => {
    if (panelView === 'year') changeDecade(1);
    else changeYear(1);
  };

  const selectMonth = (month: number) => {
    const clonedDate = new Date(viewDate);
    clonedDate.setMonth(month);
    setViewDate(clonedDate);
    setPanelView('date');
  };

  const selectYear = (year: number) => {
    const clonedDate = new Date(viewDate);
    clonedDate.setFullYear(year);
    setViewDate(clonedDate);
    setPanelView('month');
  };

  useEffect(() => {
    const nextValue = parseDateValue(value);
    setSelectedDate(nextValue);
    if (nextValue) {
      setViewDate(nextValue);
    }
  }, [value]);

  return (
    <div className={cn('bg-background w-72 px-3 pt-3', className)} {...props}>
      <div data-slot="card-calendar-action-bar" className="mb-2 flex items-center justify-between gap-1">
        <div className="flex items-center">
          <Button size="sm" asIcon variant="light" colors="neutral" onClick={handlePrevSecondary}>
            <IconChevronsLeft size={16} />
          </Button>
          <Button size="sm" asIcon variant="light" colors="neutral" onClick={handlePrevPrimary}>
            <IconChevronLeft size={16} />
          </Button>
        </div>

        <div className="flex items-center gap-1 text-sm font-medium">
          <button type="button" className="rounded px-1.5 py-0.5 hover:bg-neutral/50" onClick={() => setPanelView('year')}>
            {viewDate.getFullYear()}年
          </button>
          {panelView !== 'year' ? (
            <button type="button" className="rounded px-1.5 py-0.5 hover:bg-neutral/50" onClick={() => setPanelView('month')}>
              {viewDate.getMonth() + 1}月
            </button>
          ) : null}
        </div>

        <div className="flex items-center">
          <Button size="sm" asIcon variant="light" colors="neutral" onClick={handleNextPrimary}>
            <IconChevronRight size={16} />
          </Button>
          <Button size="sm" asIcon variant="light" colors="neutral" onClick={handleNextSecondary}>
            <IconChevronsRight size={16} />
          </Button>
        </div>
      </div>

      {panelView === 'date' ? (
        <>
          <div data-slot="card-calendar-week-header" className="mb-1 grid grid-cols-7 items-center justify-items-center text-xs font-medium text-description">
            {weekdays.map((weekday) => (
              <div key={weekday}>{weekday}</div>
            ))}
          </div>
          <ul className="grid grid-cols-7 gap-0.5">
            {dateList.map((date) => (
              <button
                key={date.getTime()}
                type="button"
                className={calendarItem({
                  isInCurrentMonth: isInCurrentMonth(viewDate, date),
                  isSelected: selectedDate ? isSameDate(date, selectedDate) : false,
                  isToday: isToday(date) && !(selectedDate && isSameDate(date, selectedDate))
                })}
                onClick={() => onDateSelect(date)}>
                {date.getDate()}
              </button>
            ))}
          </ul>
        </>
      ) : null}

      {panelView === 'month' ? (
        <ul className="grid grid-cols-3 gap-2 pb-1">
          {monthLabels.map((label, index) => (
            <button
              key={label}
              type="button"
              className={panelItem({ isSelected: viewDate.getMonth() === index })}
              onClick={() => selectMonth(index)}>
              {label}
            </button>
          ))}
        </ul>
      ) : null}

      {panelView === 'year' ? (
        <ul className="grid grid-cols-3 gap-2 pb-1">
          {yearOptions.map((year) => (
            <button
              key={year}
              type="button"
              className={panelItem({ isSelected: viewDate.getFullYear() === year })}
              onClick={() => selectYear(year)}>
              {year}
            </button>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
