import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface MonthPickerProps {
  value: string; // YYYY-MM or ''
  onChange: (value: string) => void;
  ariaLabel?: string;
  placeholder?: string;
  className?: string;
}

const MONTH_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

function parseMonthValue(value: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  if (!Number.isFinite(year) || month < 1 || month > 12) return null;
  return { year, month };
}

export const MonthPicker = ({
  value,
  onChange,
  ariaLabel = 'Tháng',
  placeholder = 'Tất cả các tháng',
  className,
}: MonthPickerProps) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const parsed = parseMonthValue(value);

  const [open, setOpen] = useState(false);
  const [displayYear, setDisplayYear] = useState(() => parsed?.year ?? currentYear);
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

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) setDisplayYear(parsed?.year ?? currentYear);
      return next;
    });
  };

  const selectMonth = (year: number, month: number) => {
    onChange(`${year}-${String(month).padStart(2, '0')}`);
    setOpen(false);
  };

  const formattedLabel = parsed
    ? `Tháng ${String(parsed.month).padStart(2, '0')} / ${parsed.year}`
    : placeholder;

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <div className="relative flex items-center">
        <button
          type="button"
          aria-label={ariaLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={toggleOpen}
          className={cn(
            'flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium transition-all outline-none',
            'hover:border-slate-300 focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600/20',
            open && 'border-brand-600 ring-2 ring-brand-600/20',
            parsed && 'pr-14',
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Calendar aria-hidden className="size-4 shrink-0 text-slate-400" />
            <span
              className={cn(
                'truncate',
                parsed ? 'font-semibold text-slate-900' : 'text-slate-500',
              )}
            >
              {formattedLabel}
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
            aria-label="Xóa chọn tháng"
            onClick={(event) => {
              event.stopPropagation();
              onChange('');
              setOpen(false);
            }}
            className="absolute right-8 grid size-6 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-label={`Chọn ${ariaLabel.toLowerCase()}`}
          className="absolute right-0 z-30 mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xl"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <button
              type="button"
              aria-label="Năm trước"
              onClick={() => setDisplayYear((y) => y - 1)}
              className="grid size-8 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronLeft aria-hidden className="size-4" />
            </button>

            <span className="text-sm font-bold text-slate-900 tabular-nums">{displayYear}</span>

            <button
              type="button"
              aria-label="Năm sau"
              onClick={() => setDisplayYear((y) => y + 1)}
              className="grid size-8 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronRight aria-hidden className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {MONTH_NUMBERS.map((month) => {
              const isSelected = parsed?.year === displayYear && parsed.month === month;
              const isCurrent = currentYear === displayYear && currentMonth === month;
              return (
                <button
                  key={month}
                  type="button"
                  onClick={() => selectMonth(displayYear, month)}
                  aria-pressed={isSelected}
                  className={cn(
                    'h-9 rounded-xl text-xs font-semibold transition-all',
                    isSelected
                      ? 'bg-brand-600 text-white shadow-xs'
                      : isCurrent
                        ? 'border border-brand-200 bg-brand-50/70 text-brand-700 hover:bg-brand-100/80'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
                  )}
                >
                  Tháng {month}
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
              onClick={() => selectMonth(currentYear, currentMonth)}
            >
              Tháng này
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
                Tất cả
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

