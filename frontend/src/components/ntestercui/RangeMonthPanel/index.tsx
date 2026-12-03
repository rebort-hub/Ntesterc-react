'use client';
import { useMemo, useState } from 'react';
import { cva } from 'class-variance-authority';
import { IconChevronLeft, IconChevronRight, IconChevronsLeft, IconChevronsRight } from '@tabler/icons-react';
import { Button } from '../Button';
import CalendarGenerator from '../shared/calendar';
import { cn } from '@/lib/utils';
import { isInCurrentMonth, isToday } from '../shared/dateUtils';
import { isDateInRange, isSameRangeDay } from '../shared/rangeUtils';

const calendar = new CalendarGenerator();
const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
const monthLabels = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

type PanelView = 'date' | 'month' | 'year';

const calendarItem = cva('relative z-1 flex size-8 items-center justify-center text-sm transition-colors select-none', {
  variants: {
    isInCurrentMonth: {
      false: 'text-description/50'
    },
    inRange: {
      true: 'bg-primary/12 text-foreground'
    },
    isEdge: {
      true: 'rounded-md bg-primary font-medium text-white hover:bg-primary/90'
    },
    isToday: {
      true: 'ring-1 ring-primary/40 ring-inset'
    }
  }
});

const panelItem = cva('flex h-9 items-center justify-center rounded-md text-sm transition-colors select-none', {
  variants: {
    isSelected: {
      true: 'bg-primary font-medium text-white hover:bg-primary/90',
      false: 'hover:bg-neutral/60'
    }
  }
});

interface RangeMonthPanelProps {
  viewDate: Date;
  onViewDateChange: (date: Date) => void;
  rangeStart?: Date;
  rangeEnd?: Date;
  hoverDate?: Date;
  onHoverDate?: (date?: Date) => void;
  onDateClick: (date: Date) => void;
  className?: string;
}

export default function RangeMonthPanel({
  viewDate,
  onViewDateChange,
  rangeStart,
  rangeEnd,
  hoverDate,
  onHoverDate,
  onDateClick,
  className
}: RangeMonthPanelProps) {
  const [panelView, setPanelView] = useState<PanelView>('date');

  const previewEnd = hoverDate && rangeStart && !rangeEnd ? hoverDate : rangeEnd;
  const dateList = useMemo(() => {
    const { list } = calendar.generate({
      year: viewDate.getFullYear(),
      month: viewDate.getMonth() + 1,
      startWeekOnSunday: false
    });
    return list;
  }, [viewDate]);

  const decadeStart = Math.floor(viewDate.getFullYear() / 10) * 10;
  const yearOptions = useMemo(() => Array.from({ length: 12 }, (_, index) => decadeStart - 1 + index), [decadeStart]);

  const changeMonth = (offset: number) => {
    const next = new Date(viewDate);
    next.setMonth(next.getMonth() + offset);
    onViewDateChange(next);
  };

  const changeYear = (offset: number) => {
    const next = new Date(viewDate);
    next.setFullYear(next.getFullYear() + offset);
    onViewDateChange(next);
  };

  const changeDecade = (offset: number) => {
    const next = new Date(viewDate);
    next.setFullYear(next.getFullYear() + offset * 12);
    onViewDateChange(next);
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
    const next = new Date(viewDate);
    next.setMonth(month);
    onViewDateChange(next);
    setPanelView('date');
  };

  const selectYear = (year: number) => {
    const next = new Date(viewDate);
    next.setFullYear(year);
    onViewDateChange(next);
    setPanelView('month');
  };

  return (
    <div className={cn('w-64 px-2 pt-2', className)}>
      <div className="mb-2 flex items-center justify-between gap-1">
        <div className="flex items-center">
          <Button size="sm" asIcon variant="light" colors="neutral" onClick={handlePrevSecondary}>
            <IconChevronsLeft size={15} />
          </Button>
          <Button size="sm" asIcon variant="light" colors="neutral" onClick={handlePrevPrimary}>
            <IconChevronLeft size={15} />
          </Button>
        </div>
        <div className="flex items-center gap-1 text-sm font-medium">
          <button type="button" className="rounded px-1 py-0.5 hover:bg-neutral/50" onClick={() => setPanelView('year')}>
            {viewDate.getFullYear()}年
          </button>
          {panelView !== 'year' ? (
            <button type="button" className="rounded px-1 py-0.5 hover:bg-neutral/50" onClick={() => setPanelView('month')}>
              {viewDate.getMonth() + 1}月
            </button>
          ) : null}
        </div>
        <div className="flex items-center">
          <Button size="sm" asIcon variant="light" colors="neutral" onClick={handleNextPrimary}>
            <IconChevronRight size={15} />
          </Button>
          <Button size="sm" asIcon variant="light" colors="neutral" onClick={handleNextSecondary}>
            <IconChevronsRight size={15} />
          </Button>
        </div>
      </div>

      {panelView === 'date' ? (
        <>
          <div className="mb-1 grid grid-cols-7 items-center justify-items-center text-xs font-medium text-description">
            {weekdays.map((weekday) => (
              <div key={weekday}>{weekday}</div>
            ))}
          </div>
          <ul className="grid grid-cols-7 gap-0.5">
            {dateList.map((date) => {
              const isStart = isSameRangeDay(date, rangeStart);
              const isEnd = isSameRangeDay(date, previewEnd);
              const inRange = isDateInRange(date, rangeStart, previewEnd);
              const isEdge = isStart || isEnd;

              return (
                <button
                  key={date.getTime()}
                  type="button"
                  className={calendarItem({
                    isInCurrentMonth: isInCurrentMonth(viewDate, date),
                    inRange: inRange && !isEdge,
                    isEdge,
                    isToday: isToday(date) && !isEdge
                  })}
                  onMouseEnter={() => onHoverDate?.(date)}
                  onMouseLeave={() => onHoverDate?.(undefined)}
                  onClick={() => onDateClick(date)}>
                  {date.getDate()}
                </button>
              );
            })}
          </ul>
        </>
      ) : null}

      {panelView === 'month' ? (
        <ul className="grid grid-cols-3 gap-2 pb-1">
          {monthLabels.map((label, index) => (
            <button key={label} type="button" className={panelItem({ isSelected: viewDate.getMonth() === index })} onClick={() => selectMonth(index)}>
              {label}
            </button>
          ))}
        </ul>
      ) : null}

      {panelView === 'year' ? (
        <ul className="grid grid-cols-3 gap-2 pb-1">
          {yearOptions.map((year) => (
            <button key={year} type="button" className={panelItem({ isSelected: viewDate.getFullYear() === year })} onClick={() => selectYear(year)}>
              {year}
            </button>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
