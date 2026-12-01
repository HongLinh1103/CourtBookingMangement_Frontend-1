import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface NotificationDatePickerProps {
  name: string;
  value: string; // YYYY-MM-DD or ''
  onChange: (value: string) => void;
  ariaLabel: string;
  minDate?: string;
  maxDate?: string;
}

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

export const NotificationDatePicker = ({
  name,
  value,
  onChange,
  ariaLabel,
  minDate,
  maxDate,
}: NotificationDatePickerProps) => {
  const { t, i18n } = useTranslation();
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

  const formattedDisplay = useMemo(() => {
    if (!parsed) return t('bookingNotifications.datePlaceholder');
    return new Intl.DateTimeFormat(i18n.language, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(parsed.year, parsed.month - 1, parsed.day));
  }, [parsed, i18n.language, t]);

  const monthHeaderLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        month: 'long',
        year: 'numeric',
      }).format(new Date(viewYear, viewMonth - 1, 1)),
    [i18n.language, viewYear, viewMonth],
  );

  const weekdayLabels = useMemo(() => {
    const isVi = i18n.language.toLowerCase().startsWith('vi');
    if (isVi) return ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    return ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  }, [i18n.language]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth - 1, 1);
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const leadingEmpty = (firstDay.getDay() + 6) % 7;
    const days: Array<{ day: number; iso: string; disabled: boolean }> = [];
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = toIsoDate(viewYear, viewMonth, day);
      const disabled = Boolean((minDate && iso < minDate) || (maxDate && iso > maxDate));
      days.push({ day, iso, disabled });
    }
    return { leadingEmpty, days };
  }, [viewYear, viewMonth, minDate, maxDate]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth - 1 + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth() + 1);
  };

  const toggleOpen = () => {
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

  return (
    <div ref={containerRef} className="relative">
      <input type="hidden" name={name} value={value} />

      <div className="relative flex items-center">
        <button
          type="button"
          aria-label={ariaLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={toggleOpen}
          className={cn(
            'flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm font-medium transition-all outline-none',
            'hover:border-slate-300 focus-visible:border-brand-600 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-brand-600/20',
            open && 'border-brand-600 bg-white ring-2 ring-brand-600/20',
            parsed && 'pr-14',
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Calendar aria-hidden className="size-4 shrink-0 text-slate-400" />
            <span
              className={cn(
                'truncate',
                parsed ? 'font-semibold text-slate-900' : 'text-slate-400',
              )}
            >
              {formattedDisplay}
            </span>
          </span>

          <ChevronDown
            aria-hidden
            className={cn(
              'size-4 shrink-0 text-slate-400 transition-transform duration-150',
              open && 'rotate-180 text-brand-600',
            )}
          />
        </button>

        {parsed && (
          <button
            type="button"
            aria-label={t('bookingNotifications.clearDate')}
            onClick={(event) => {
              event.stopPropagation();
              onChange('');
              setOpen(false);
            }}
            className="absolute right-8 grid size-6 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-label={ariaLabel}
          className="absolute left-0 z-30 mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xl sm:left-auto sm:right-0"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <button
              type="button"
              aria-label={t('bookingNotifications.previousMonth')}
              onClick={() => shiftMonth(-1)}
              className="grid size-8 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronLeft aria-hidden className="size-4" />
            </button>

            <span className="text-sm font-bold capitalize text-slate-900">{monthHeaderLabel}</span>

            <button
              type="button"
              aria-label={t('bookingNotifications.nextMonth')}
              onClick={() => shiftMonth(1)}
              className="grid size-8 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronRight aria-hidden className="size-4" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
            {weekdayLabels.map((label) => (
              <div key={label} className="grid h-6 place-items-center">
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: calendarDays.leadingEmpty }).map((_, index) => (
              <div key={`empty-${index}`} className="size-9" />
            ))}
            {calendarDays.days.map(({ day, iso, disabled }) => {
              const isSelected = value === iso;
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={disabled}
                  onClick={() => selectDate(iso)}
                  aria-label={`${day}`}
                  aria-pressed={isSelected}
                  className={cn(
                    'grid size-9 place-items-center rounded-xl text-xs font-semibold transition-all',
                    disabled && 'cursor-not-allowed text-slate-300',
                    !disabled &&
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

          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 rounded-lg px-2.5 text-xs"
              disabled={todayDisabled}
              onClick={() => selectDate(todayIso)}
            >
              {t('bookingNotifications.today')}
            </Button>
            {parsed && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 rounded-lg px-2.5 text-xs"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
              >
                {t('bookingNotifications.clearDate')}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

