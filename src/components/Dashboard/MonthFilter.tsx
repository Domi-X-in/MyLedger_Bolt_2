import { useEffect, useState } from 'react';
import type { MouseEvent } from 'react';
import type { MonthRange } from '../../context/DashboardFiltersContext';
import { MONTH_NAMES } from '../../utils/dateUtils';

interface MonthFilterProps {
  selected: string;
  onSelect: (month: string) => void;
  selectedRange?: MonthRange | null;
  onRangeSelect?: (startIndex: number, endIndex: number) => void;
  selectedYear: number;
  onYearChange: (year: number) => void;
}

export default function MonthFilter({
  selected,
  onSelect,
  selectedRange = null,
  onRangeSelect,
  selectedYear,
  onYearChange,
}: MonthFilterProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartIndex, setDragStartIndex] = useState<number | null>(null);
  const [dragCurrentIndex, setDragCurrentIndex] = useState<number | null>(null);
  const [hasDragged, setHasDragged] = useState(false);

  useEffect(() => {
    const handleMouseUp = () => {
      if (!isDragging || dragStartIndex === null) return;
      const endIndex = dragCurrentIndex ?? dragStartIndex;
      if (hasDragged) {
        if (onRangeSelect) {
          onRangeSelect(dragStartIndex, endIndex);
        } else {
          onSelect(MONTH_NAMES[endIndex]);
        }
      } else {
        onSelect(MONTH_NAMES[dragStartIndex]);
      }
      setIsDragging(false);
      setDragStartIndex(null);
      setDragCurrentIndex(null);
      setHasDragged(false);
    };

    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragCurrentIndex, dragStartIndex, hasDragged, isDragging, onRangeSelect, onSelect]);

  const handleMouseDown = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    if (event.button !== 0) return;
    event.preventDefault();
    setIsDragging(true);
    setDragStartIndex(index);
    setDragCurrentIndex(index);
    setHasDragged(false);
  };

  const handleMouseEnter = (index: number) => {
    if (!isDragging) return;
    if (dragCurrentIndex === index) return;
    setDragCurrentIndex(index);
    setHasDragged(true);
  };

  const handleClick = (event: MouseEvent<HTMLButtonElement>, month: string) => {
    if (event.detail === 0) {
      onSelect(month);
    }
  };

  const isRangeHighlighted = (index: number) => {
    if (!isDragging || dragStartIndex === null || dragCurrentIndex === null) {
      return false;
    }
    const min = Math.min(dragStartIndex, dragCurrentIndex);
    const max = Math.max(dragStartIndex, dragCurrentIndex);
    return index >= min && index <= max;
  };
  const isPersistedRange = (index: number) => {
    if (!selectedRange) return false;
    const min = Math.min(selectedRange.startIndex, selectedRange.endIndex);
    const max = Math.max(selectedRange.startIndex, selectedRange.endIndex);
    return index >= min && index <= max;
  };

  const currentYear = new Date().getFullYear();
  const rangeStart = currentYear - 4;
  const rangeEnd = currentYear + 1;
  const baseYears = Array.from({ length: rangeEnd - rangeStart + 1 }, (_, idx) => rangeStart + idx);
  const yearOptions = Array.from(new Set([...baseYears, selectedYear])).sort((a, b) => a - b);

  return (
    <section className="rounded-3xl border border-white/5 bg-white p-4 shadow-inner shadow-black/5 dark:bg-ledger-slate/70">
      <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-white/60">
        <span>Choose Date Range</span>
      </div>
      <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-2 overflow-x-auto pr-1 md:grid md:grid-cols-12 md:gap-2 md:overflow-visible md:pr-0">
          {MONTH_NAMES.map((month, index) => {
            const isActive = !selectedRange && month === selected;
            const isHighlighted = isRangeHighlighted(index) || isPersistedRange(index) || isActive;
            return (
              <button
                key={month}
                type="button"
                aria-pressed={isHighlighted}
                onMouseDown={(event) => handleMouseDown(event, index)}
                onMouseEnter={() => handleMouseEnter(index)}
                onClick={(event) => handleClick(event, month)}
                className={`flex items-center justify-center whitespace-nowrap rounded-2xl px-4 py-2 text-xs font-semibold uppercase tracking-wide transition md:w-full ${
                  isHighlighted
                    ? 'bg-ledger-accent text-white shadow-glow'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-white/70'
                }`}
              >
                {month}
              </button>
            );
          })}
        </div>
        <div className="shrink-0">
          <select
            value={selectedYear}
            onChange={(event) => onYearChange(Number(event.target.value))}
            className="w-full rounded-2xl border border-black/5 bg-slate-100 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-900 outline-none focus:ring-2 focus:ring-ledger-purple dark:border-white/10 dark:bg-white/10 dark:text-white"
          >
            {yearOptions.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
