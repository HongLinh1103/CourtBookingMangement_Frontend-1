import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  ariaLabel: string;
  minDate?: string;
  maxDate?: string;
  disabled?: boolean;
  align?: 'left' | 'right';
  className?: string;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

function parseIsoDate(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export const DatePicker = ({
  value,
  onChange,
  ariaLabel,
  minDate,
  maxDate,
  disabled = false,
  align = 'right',
  className,
}: DatePickerProps) => {
  const now = new Date();
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const parsed = parseIsoDate(value);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => parsed?.year ?? now.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => parsed?.month ?? now.getMonth() + 1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const formattedDisplay = parsed
    ? `${String(parsed.day).padStart(2, '0')}/${String(parsed.month).padStart(2, '0')}/${parsed.year}`
    : 'Chọn ngày';

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth - 1, 1);
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const leadingEmpty = (firstDay.getDay() + 6) % 7;
    const days: Array<{ day: number; iso: string; disabled: boolean }> = [];
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = toIsoDate(viewYear, viewMonth, day);
      const dayDisabled = Boolean((minDate && iso < minDate) || (maxDate && iso > maxDate));
      days.push({ day, iso, disabled: dayDisabled });
    }
    return { leadingEmpty, days };
  }, [viewYear, viewMonth, minDate, maxDate]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth - 1 + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth() + 1);
  };

  const toggleOpen = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setViewYear(parsed?.year ?? now.getFullYear());
        setViewMonth(parsed?.month ?? now.getMonth() + 1);
      }
      return next;
    });
  };

  const selectDate = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  const todayDisabled = Boolean((minDate && todayIso < minDate) || (maxDate && todayIso > maxDate));
  const isOpen = open && !disabled;

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={toggleOpen}
        className={cn(
          'flex h-10 w-full min-w-[9.5rem] cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium transition-all outline-none',
          'hover:border-slate-300 focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600/20',
          'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-75 disabled:hover:border-slate-200',
          isOpen && 'border-brand-600 ring-2 ring-brand-600/20',
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Calendar aria-hidden className="size-4 shrink-0 text-slate-400" />
          <span className={cn('truncate tabular-nums', parsed ? 'font-semibold text-slate-900' : 'text-slate-400')}>
            {formattedDisplay}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            'size-4 shrink-0 text-slate-400 transition-transform duration-150',
            isOpen && 'rotate-180 text-brand-600',
          )}
        />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={ariaLabel}
          className={cn(
            'absolute z-30 mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xl',
            align === 'left' ? 'left-0' : 'right-0',
          )}
        >
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <button
              type="button"
              aria-label="Tháng trước"
              onClick={() => shiftMonth(-1)}
              className="grid size-8 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronLeft aria-hidden className="size-4" />
            </button>
            <span className="text-sm font-bold text-slate-900">
              Tháng {viewMonth} / {viewYear}
            </span>
            <button
              type="button"
              aria-label="Tháng sau"
              onClick={() => shiftMonth(1)}
              className="grid size-8 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronRight aria-hidden className="size-4" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
            {WEEKDAYS.map((day) => (
              <div key={day} className="grid h-6 place-items-center">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: calendarDays.leadingEmpty }).map((_, index) => (
              <div key={`empty-${index}`} className="size-9" />
            ))}
            {calendarDays.days.map(({ day, iso, disabled: dayDisabled }) => {
              const isSelected = value === iso;
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={dayDisabled}
                  onClick={() => selectDate(iso)}
                  aria-label={`Ngày ${day}`}
                  aria-pressed={isSelected}
                  className={cn(
                    'grid size-9 place-items-center rounded-xl text-xs font-semibold transition-all',
                    dayDisabled && 'cursor-not-allowed text-slate-300',
                    !dayDisabled &&
                      (isSelected
                        ? 'bg-brand-600 text-white shadow-xs'
                        : isToday
                          ? 'border border-brand-200 bg-brand-50/70 text-brand-700 hover:bg-brand-100/80'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'),
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-end border-t border-slate-100 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 rounded-lg px-2.5 text-xs"
              disabled={todayDisabled}
              onClick={() => selectDate(todayIso)}
            >
              Hôm nay
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
