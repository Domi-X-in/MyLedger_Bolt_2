import { useCallback, useEffect, useMemo, useState } from 'react';
import DashboardCard from './DashboardCard';
import { getMonthIndex, getDaysInMonth } from '../../utils/dateUtils';

interface CalendarCardProps {
  selectedMonth: string;
  selectedYear: number;
  selectedDays: number[];
  onToggleDay?: (day: number) => void;
  onSelectRange?: (startDay: number, endDay: number) => void;
}

export default function CalendarCard({
  selectedMonth,
  selectedYear,
  selectedDays,
  onToggleDay,
  onSelectRange,
}: CalendarCardProps) {
  const monthIndex = getMonthIndex(selectedMonth);
  const daysInMonth = getDaysInMonth(selectedMonth, selectedYear);
  const startDay = new Date(selectedYear, monthIndex, 1).getDay();
  const highlights = useMemo(() => new Set(selectedDays), [selectedDays]);
  const cells = useMemo(
    () =>
      Array.from({ length: startDay + daysInMonth }, (_, idx) => {
        if (idx < startDay) return null;
        return idx - startDay + 1;
      }),
    [startDay, daysInMonth]
  );

  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<number | null>(null);
  const [dragCurrent, setDragCurrent] = useState<number | null>(null);
  const [hasDragged, setHasDragged] = useState(false);

  const endDrag = useCallback(() => {
    if (!isDragging) return;

    if (dragStart !== null && dragCurrent !== null) {
      if (hasDragged && onSelectRange) {
        const start = Math.min(dragStart, dragCurrent);
        const end = Math.max(dragStart, dragCurrent);
        onSelectRange(start, end);
      } else if (!hasDragged) {
        if (onToggleDay) {
          onToggleDay(dragStart);
        } else if (onSelectRange) {
          onSelectRange(dragStart, dragStart);
        }
      }
    }

    setIsDragging(false);
    setDragStart(null);
    setDragCurrent(null);
    setHasDragged(false);
  }, [dragCurrent, dragStart, hasDragged, isDragging, onSelectRange, onToggleDay]);

  useEffect(() => {
    window.addEventListener('mouseup', endDrag);
    return () => window.removeEventListener('mouseup', endDrag);
  }, [endDrag]);

  const handleMouseDown = (day: number) => {
    if (!onToggleDay && !onSelectRange) return;
    setIsDragging(true);
    setDragStart(day);
    setDragCurrent(day);
    setHasDragged(false);
  };

  const handleMouseEnter = (day: number) => {
    if (!isDragging || dragStart === null) return;
    if (dragCurrent !== day) {
      setDragCurrent(day);
      if (day !== dragStart) {
        setHasDragged(true);
      }
    }
  };

  const isHighlighted = (day: number) => {
    if (isDragging && dragStart !== null && dragCurrent !== null) {
      const min = Math.min(dragStart, dragCurrent);
      const max = Math.max(dragStart, dragCurrent);
      if (day >= min && day <= max) {
        return true;
      }
    }
    return highlights.has(day);
  };

  return (
    <DashboardCard
      title="Calendar"
      subtitle={`${selectedMonth.toUpperCase()} ${selectedYear}`}
      action={
        onToggleDay || onSelectRange ? (
          <span className="text-xs font-semibold uppercase tracking-wide text-ledger-purple">
            Drag or tap to adjust
          </span>
        ) : null
      }
    >
      <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold uppercase text-slate-500 dark:text-white/50">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-7 gap-2 select-none">
        {cells.map((value, idx) =>
          value ? (
            <button
              type="button"
              key={idx}
              onMouseDown={() => handleMouseDown(value)}
              onMouseEnter={() => handleMouseEnter(value)}
              className={`flex h-10 items-center justify-center rounded-2xl text-sm font-semibold transition ${
                isHighlighted(value)
                  ? 'bg-ledger-accent text-white shadow-glow'
                  : 'bg-slate-200/70 text-slate-700 dark:bg-white/5 dark:text-white/70'
              }`}
            >
              {value}
            </button>
          ) : (
            <span key={idx} />
          )
        )}
      </div>
    </DashboardCard>
  );
}
