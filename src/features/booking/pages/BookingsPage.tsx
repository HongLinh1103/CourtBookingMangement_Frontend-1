import { useRef, useState, type FormEvent } from 'react';
import {
  ArrowUpDown,
  CalendarCheck2,
  CalendarRange,
  CalendarX2,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  CreditCard,
  RotateCcw,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { BranchSelector } from '@/components/branches/BranchSelector';
import { PageHeader } from '@/components/management';
import { TablePagination } from '@/components/management/TablePagination';
import { TableSkeleton } from '@/components/management/TableSkeleton';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useSocket } from '@/hooks/useSocket';
import dayjs from '@/lib/dayjs';
import { queryClient, queryKeys } from '@/lib/query-client';
import { cn } from '@/lib/utils';
import { getCurrentBookingDate, normalizeBookingDate } from '@/shared/utils/booking-date';
import {
  branchBookingPaymentMethods,
  branchBookingStatuses,
  useBranchBookings,
  type BranchBookingFilters,
} from '../hooks/useBranchBookings';
import type { BranchBookingListItem } from '../api/branch-bookings.api';
import { BookingDetailSheet, BookingError, BookingResults } from '../components/BookingResults';
import { formatBookingMoney, formatPlayDate, paymentLabels, paymentStatusLabels } from '../booking-display';

const periods = { day: 'Ngày', week: 'Tuần', month: 'Tháng' } as const;
const emptyFilters = { search: undefined, status: undefined, paymentMethod: undefined, sort: 'playDateDesc' } as const;

const selectTriggerClass =
  'group h-10 w-full cursor-pointer rounded-xl border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 shadow-none transition-all hover:border-slate-300 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:ring-offset-0 data-[state=open]:border-brand-600 data-[state=open]:ring-2 data-[state=open]:ring-brand-600/20';

function BookingFilterSelect({
  label,
  value,
  onChange,
  options,
  icon: Icon,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  icon: LucideIcon;
}) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className={selectTriggerClass}>
          <div className="flex min-w-0 items-center gap-2">
            <Icon
              aria-hidden
              className="size-4 shrink-0 text-slate-400 transition-colors group-hover:text-slate-500 group-data-[state=open]:text-brand-600"
            />
            <span className="truncate">
              <SelectValue />
            </span>
          </div>
        </SelectTrigger>
        <SelectContent className="rounded-xl border-slate-200/90 p-1 shadow-xl">
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              className="min-h-10 cursor-pointer rounded-lg py-2 pr-8 pl-2.5 text-sm font-medium transition-colors data-[state=checked]:bg-emerald-50/90"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function BookingFiltersForm({
  filters,
  update,
  onDone,
}: {
  filters: BranchBookingFilters;
  update: (changes: Partial<BranchBookingFilters>) => void;
  onDone?: () => void;
}) {
  const [search, setSearch] = useState(filters.search ?? '');
  const [status, setStatus] = useState(filters.status ?? '');
  const [paymentMethod, setPaymentMethod] = useState(filters.paymentMethod ?? '');
  const [sort, setSort] = useState<'playDateDesc' | 'playDateAsc'>(filters.sort);

  const apply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    update({
      search: search.trim() || undefined,
      status: branchBookingStatuses.find((item) => item === status),
      paymentMethod: branchBookingPaymentMethods.find((method) => method === paymentMethod),
      sort,
    });
    onDone?.();
  };

  const reset = () => {
    setSearch('');
    setStatus('');
    setPaymentMethod('');
    setSort('playDateDesc');
    update(emptyFilters);
    onDone?.();
  };

  return (
    <form
      onSubmit={apply}
      className="grid gap-3 min-[769px]:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)_minmax(0,0.75fr)_minmax(0,0.85fr)_auto] min-[769px]:items-end"
    >
      <label className="grid min-w-0 gap-1.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tìm kiếm</span>
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            name="search"
            maxLength={200}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Mã đặt sân, khách hàng hoặc sân"
            className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none"
          />
        </div>
      </label>

      <BookingFilterSelect
        label="Trạng thái"
        icon={CircleDot}
        value={status || '__all__'}
        onChange={(value) => setStatus(value === '__all__' ? '' : value)}
        options={[
          { value: '__all__', label: 'Tất cả trạng thái' },
          ...branchBookingStatuses.map((item) => ({ value: item, label: paymentStatusLabels[item] })),
        ]}
      />

      <BookingFilterSelect
        label="Thanh toán"
        icon={CreditCard}
        value={paymentMethod || '__all__'}
        onChange={(value) => setPaymentMethod(value === '__all__' ? '' : value)}
        options={[
          { value: '__all__', label: 'Tất cả thanh toán' },
          ...branchBookingPaymentMethods.map((method) => ({ value: method, label: paymentLabels[method] })),
        ]}
      />

      <BookingFilterSelect
        label="Sắp xếp"
        icon={ArrowUpDown}
        value={sort}
        onChange={(value) => setSort(value === 'playDateAsc' ? 'playDateAsc' : 'playDateDesc')}
        options={[
          { value: 'playDateDesc', label: 'Ngày đánh mới nhất' },
          { value: 'playDateAsc', label: 'Ngày đánh cũ nhất' },
        ]}
      />

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-10 rounded-xl px-3.5" onClick={reset}>
          <RotateCcw aria-hidden className="size-4" />
          Đặt lại
        </Button>
        <Button type="submit" className="h-10 rounded-xl px-4">
          Áp dụng
        </Button>
      </div>
    </form>
  );
}

const BookingFilters = (props: {
  filters: BranchBookingFilters;
  update: (changes: Partial<BranchBookingFilters>) => void;
  onDone?: () => void;
}) => (
  <BookingFiltersForm
    key={JSON.stringify([props.filters.search, props.filters.status, props.filters.paymentMethod, props.filters.sort])}
    {...props}
  />
);

const BookingEmpty = ({ children }: { children: string }) => (
  <div
    role="status"
    className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-10 text-center shadow-sm"
  >
    <span className="grid size-12 place-items-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-400">
      <CalendarX2 aria-hidden className="size-6" />
    </span>
    <p className="text-sm font-medium text-slate-600">{children}</p>
  </div>
);

export const BookingsPage = () => {
  const { branches, branchId, forbiddenBranch, bookings, filters, selectBranch, updateFilters, setPage } =
    useBranchBookings();
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<{ branchId: string; bookingId: string }>();
  const detailTrigger = useRef<HTMLButtonElement>(null);

  useSocket({
    'booking:updated': () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.branchBookings.all });
    },
  });

  const anchor = dayjs(filters.date);
  const start =
    filters.period === 'week'
      ? anchor.subtract((anchor.day() + 6) % 7, 'day')
      : filters.period === 'month'
        ? anchor.startOf('month')
        : anchor;
  const end =
    filters.period === 'week'
      ? start.add(6, 'day')
      : filters.period === 'month'
        ? anchor.endOf('month')
        : anchor;

  const changePeriod = (offset: number) => {
    const date = normalizeBookingDate(start.add(offset, filters.period).format('YYYY-MM-DD'));
    if (date) updateFilters({ date });
  };

  const hasFilters = Boolean(filters.search || filters.status || filters.paymentMethod);
  const data = !bookings.isError && branchId ? bookings.data : undefined;
  const detail = selectedBooking?.branchId === branchId && !bookings.isError ? selectedBooking : undefined;

  const openBooking = (booking: BranchBookingListItem, trigger: HTMLButtonElement) => {
    if (booking.branchId !== branchId) return;
    detailTrigger.current = trigger;
    setSelectedBooking({ branchId, bookingId: booking.bookingId });
  };

  const kpiCards = data
    ? ([
        {
          label: 'Lượt đặt sân',
          value: data.summary.totalBookings.toLocaleString('vi-VN'),
          icon: CalendarCheck2,
          tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
        },
        {
          label: 'Tổng tiền',
          value: formatBookingMoney(data.summary.totalAmount),
          icon: Wallet,
          tone: 'bg-slate-100 text-slate-700 ring-slate-200/80',
        },
        {
          label: 'Doanh thu',
          value: formatBookingMoney(data.summary.revenueAmount),
          icon: TrendingUp,
          tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
        },
      ] as const)
    : [];

  return (
    <section className="flex min-h-[calc(100dvh-3.5rem)] w-full min-w-0 flex-col gap-4 py-4 text-slate-900 sm:min-h-[calc(100dvh-4rem)] sm:py-5">
      <PageHeader
        title="Quản lý đặt sân"
        description="Theo dõi lịch đặt sân, trạng thái thanh toán và doanh thu theo chi nhánh."
        icon={CalendarCheck2}
        actions={
          <div className="w-full sm:w-72">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Chi nhánh</p>
            <BranchSelector
              aria-label="Chi nhánh"
              className="rounded-xl"
              branches={branches.isSuccess ? branches.data : []}
              isLoading={branches.isPending}
              value={branchId}
              onChange={(id) => {
                setSelectedBooking(undefined);
                selectBranch(id);
              }}
            />
          </div>
        }
      />

      {branchId && (
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label="Kỳ đặt sân"
                className="inline-flex rounded-xl border border-slate-200/90 bg-slate-50/80 p-1"
              >
                {(Object.keys(periods) as Array<keyof typeof periods>).map((period) => {
                  const active = filters.period === period;
                  return (
                    <button
                      key={period}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateFilters({ period })}
                      className={cn(
                        'min-h-8 cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all',
                        active
                          ? 'bg-brand-600 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-white hover:text-slate-900',
                      )}
                    >
                      {periods[period]}
                    </button>
                  );
                })}
              </div>

              <div role="group" aria-label="Điều hướng ngày đánh" className="inline-flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="Kỳ trước"
                  className="size-10 rounded-xl p-0"
                  onClick={() => changePeriod(-1)}
                >
                  <ChevronLeft aria-hidden className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 rounded-xl px-3.5 text-xs font-semibold"
                  onClick={() => updateFilters({ date: getCurrentBookingDate() })}
                >
                  Hiện tại
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="Kỳ sau"
                  className="size-10 rounded-xl p-0"
                  onClick={() => changePeriod(1)}
                >
                  <ChevronRight aria-hidden className="size-4" />
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Ngày tham chiếu
                </span>
                <DatePicker
                  ariaLabel="Ngày tham chiếu"
                  align="left"
                  value={filters.date}
                  onChange={(nextDate) => {
                    const date = normalizeBookingDate(nextDate);
                    if (date) updateFilters({ date });
                  }}
                  className="w-44"
                />
              </div>
              <span
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50/75 px-3 py-2 text-xs font-semibold tabular-nums text-emerald-800"
              >
                <CalendarRange aria-hidden className="size-3.5 text-emerald-600" />
                {formatPlayDate(start.format('YYYY-MM-DD'))}
                {filters.period !== 'day' && ` – ${formatPlayDate(end.format('YYYY-MM-DD'))}`}
              </span>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="hidden min-[769px]:block">
              <BookingFilters filters={filters} update={updateFilters} />
            </div>
            <div className="min-[769px]:hidden">
              <Sheet open={filterSheetOpen} onOpenChange={setFilterSheetOpen}>
                <SheetTrigger asChild>
                  <Button type="button" variant="outline" className="h-10 rounded-xl">
                    <SlidersHorizontal aria-hidden className="size-4" />
                    Bộ lọc{hasFilters ? ' đang áp dụng' : ''}
                  </Button>
                </SheetTrigger>
                <SheetContent
                  aria-describedby={undefined}
                  className="overflow-y-auto pt-8 [&>button]:grid [&>button]:size-11 [&>button]:place-items-center"
                >
                  <SheetTitle className="mb-5 pr-12">Bộ lọc đặt sân</SheetTitle>
                  <BookingFilters filters={filters} update={updateFilters} onDone={() => setFilterSheetOpen(false)} />
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      )}

      {branches.isError ? (
        <BookingError status={branches.error.status} retry={() => void branches.refetch()} />
      ) : branches.isPending ? (
        <>
          <span role="status" className="sr-only">
            Đang tải chi nhánh…
          </span>
          <TableSkeleton />
        </>
      ) : forbiddenBranch ? (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-900">
          Bạn không có quyền truy cập chi nhánh trong đường dẫn.
        </p>
      ) : branches.data.length === 0 ? (
        <BookingEmpty>Tài khoản của bạn chưa có chi nhánh để quản lý đặt sân.</BookingEmpty>
      ) : bookings.isError ? (
        <BookingError status={bookings.error.status} retry={() => void bookings.refetch()} />
      ) : !data ? (
        <>
          <span role="status" className="sr-only">
            Đang tải đặt sân…
          </span>
          <TableSkeleton />
        </>
      ) : (
        <>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {kpiCards.map(({ label, value, icon: Icon, tone }) => (
              <div
                key={label}
                className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm transition-colors hover:border-slate-300/80 sm:p-5"
              >
                <div className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="mt-1.5 break-words text-2xl font-bold tracking-tight tabular-nums text-slate-900">
                    {value}
                  </dd>
                </div>
                <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl ring-1', tone)}>
                  <Icon aria-hidden className="size-5" />
                </span>
              </div>
            ))}
          </dl>

          {bookings.isFetching && (
            <span role="status" className="text-xs font-medium text-slate-500">
              Đang cập nhật…
            </span>
          )}

          {data.totalRecords === 0 ? (
            <BookingEmpty>
              {hasFilters ? 'Không có đặt sân phù hợp với bộ lọc.' : 'Không có đặt sân trong kỳ đã chọn.'}
            </BookingEmpty>
          ) : data.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-8 text-center text-sm shadow-sm">
              <p role="status" className="font-medium text-slate-700">
                Trang đã chọn nằm ngoài danh sách kết quả.
              </p>
              <Button type="button" variant="outline" className="h-10 rounded-xl" onClick={() => setPage(data.totalPages)}>
                Về trang cuối
              </Button>
            </div>
          ) : (
            <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
              <BookingResults items={data.items} onOpen={openBooking} />
              <TablePagination
                pageNumber={data.pageNumber}
                pageSize={data.pageSize}
                totalCount={data.totalRecords}
                totalPages={data.totalPages}
                hasPreviousPage={data.hasPreviousPage}
                hasNextPage={data.hasNextPage}
                itemsLabel="lượt đặt sân"
                onPageChange={setPage}
                onPageSizeChange={(pageSize) => updateFilters({ pageSize })}
              />
            </div>
          )}
        </>
      )}

      {detail && (
        <BookingDetailSheet
          key={detail.bookingId}
          {...detail}
          onClose={() => setSelectedBooking(undefined)}
          restoreFocus={() => detailTrigger.current?.focus()}
        />
      )}
    </section>
  );
};

export default BookingsPage;
