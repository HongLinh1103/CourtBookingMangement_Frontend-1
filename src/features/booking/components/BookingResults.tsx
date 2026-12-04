import { Link } from 'react-router';
import { paths } from '@/app/router/paths';
import { useAuthorization } from '@/features/auth/authorization';
import { PERMISSIONS as P } from '@/shared/constants/permissions';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { AlertTriangle, Banknote, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import dayjs from '@/lib/dayjs';
import { queryKeys } from '@/lib/query-client';
import { cn } from '@/lib/utils';
import { BOOKING_TIME_ZONE } from '@/shared/utils/booking-date';
import type { ApiErrorShape } from '@/types/api';
import {
  getBranchBooking, type BookingPaymentMethod, type BranchBookingListItem,
} from '../api/branch-bookings.api';
import { formatBookingMoney, formatPlayDate, paymentLabels, paymentStatusLabels } from '../booking-display';

const formatSlotTime = (start: string, end: string) => `${start.slice(0, 5)} – ${end.slice(0, 5)}`;

export function BookingError({ status, retry }: { status?: number; retry: () => void }) {
  const message = status === 401 ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
    : status === 403 ? 'Bạn không có quyền truy cập dữ liệu của chi nhánh này.'
    : status === 404 ? 'Không tìm thấy đặt sân trong chi nhánh này.'
    : status === 0 ? 'Không thể kết nối. Vui lòng kiểm tra kết nối mạng và thử lại.'
    : 'Không thể tải dữ liệu. Vui lòng thử lại.';

  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-red-200/90 bg-white p-8 text-center shadow-sm"
    >
      <div className="grid size-12 place-items-center rounded-2xl border border-red-200 bg-red-50 text-red-600">
        <AlertTriangle aria-hidden className="size-6" />
      </div>
      <p className="text-sm font-medium text-red-800">{message}</p>
      {status !== 401 && status !== 403 && status !== 404 && (
        <Button type="button" variant="outline" size="sm" className="min-h-10 rounded-xl" onClick={retry}>
          <RefreshCw aria-hidden className="size-4" />
          Thử lại
        </Button>
      )}
    </div>
  );
}

function BookingStatus({ booking }: { booking: BranchBookingListItem }) {
  const paid = booking.paymentStatus === 'PAID';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset',
        paid ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-amber-50 text-amber-800 ring-amber-200',
      )}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', paid ? 'bg-emerald-500' : 'bg-amber-500')} />
      {paymentStatusLabels[paid ? 'PAID' : 'UNPAID']}
    </span>
  );
}

const columns: { label: string; number?: boolean; value: (booking: BranchBookingListItem) => ReactNode }[] = [
  { label: 'Ngày đặt', value: (b) => dayjs(b.createdAt).tz(BOOKING_TIME_ZONE).format('DD/MM/YYYY') },
  { label: 'Mã đặt sân', value: (b) => b.bookingCode },
  { label: 'Chi nhánh', value: (b) => b.branchName },
  { label: 'Sân', value: (b) => [...new Set(b.slots.map((slot) => slot.courtName))].join(', ') || '—' },
  { label: 'Ngày đánh', value: (b) => [...new Set(b.slots.map((slot) => slot.bookingDate))].map(formatPlayDate).join(', ') || '—' },
  { label: 'Khách hàng', value: (b) => b.customerName ?? '—' },
  {
    label: 'Khung giờ',
    value: (b) => b.slots.length ? b.slots.map((slot) => (
      <div key={slot.bookingDetailId}>
        {b.slots.length > 1 && <span className="mr-1">{slot.courtName} · {formatPlayDate(slot.bookingDate)} ·</span>}
        <span className="whitespace-nowrap">{formatSlotTime(slot.startTime, slot.endTime)}</span>
      </div>
    )) : '—',
  },
  { label: 'Tổng tiền', number: true, value: (b) => formatBookingMoney(b.totalAmount) },
  { label: 'Phương thức thanh toán', value: (b) => b.paymentMethod ? paymentLabels[b.paymentMethod as BookingPaymentMethod] ?? b.paymentMethod : '—' },
  { label: 'Trạng thái', value: (b) => <BookingStatus booking={b} /> },
];

function BookingFields({ booking, excludeCode = false }: { booking: BranchBookingListItem; excludeCode?: boolean }) {
  return (
    <dl className="grid min-w-0 grid-cols-2 gap-3 text-sm">
      {columns.filter(({ label }) => !excludeCode || label !== 'Mã đặt sân').map(({ label, value }) => (
        <div
          key={label}
          className={cn(
            'min-w-0 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5',
            label === 'Khung giờ' && 'col-span-2 [&_*]:whitespace-normal',
          )}
        >
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
          <dd className="mt-1 break-words font-medium text-slate-900">{value(booking)}</dd>
        </div>
      ))}
    </dl>
  );
}

function BookingActions({ booking }: { booking: BranchBookingListItem }) {
  const { hasPermission, hasAllPermissions } = useAuthorization();
  const params = new URLSearchParams({ branchId: booking.branchId, bookingId: booking.bookingId });
  if (booking.slots[0]) params.set('date', booking.slots[0].bookingDate);
  const destination = `${paths.courtStatus}?${params}`;
  const actions = [
    { label: 'Thanh toán', icon: Banknote, visible: booking.paymentStatus === 'UNPAID' && hasPermission(P.PAYMENT_CREATE) },
    { label: 'Sửa đặt sân', icon: Pencil, visible: hasPermission(P.BOOKING_UPDATE) },
    { label: 'Xóa đặt sân', icon: Trash2, visible: hasAllPermissions([P.BOOKING_CANCEL, P.BOOKING_STATUS_UPDATE]) },
  ];

  return (
    <div className="flex items-center gap-1">
      {actions.filter(({ visible }) => visible).map(({ label, icon: Icon }) => (
        <Link key={label} to={destination} aria-label={label} title={label}
          className="grid size-9 shrink-0 place-items-center rounded-md border border-slate-200 hover:bg-slate-100">
          <Icon aria-hidden className="size-4" />
        </Link>
      ))}
    </div>
  );
}

export function BookingResults({ items, onOpen }: {
  items: BranchBookingListItem[];
  onOpen: (booking: BranchBookingListItem, trigger: HTMLButtonElement) => void;
}) {
  const codeButton = (booking: BranchBookingListItem) => (
    <button
      type="button"
      className="inline-flex min-h-8 max-w-full cursor-pointer items-center rounded-lg bg-emerald-50/80 px-2.5 py-1 text-left font-mono text-xs font-semibold break-all text-emerald-700 ring-1 ring-emerald-200/70 transition-colors hover:bg-emerald-100/90 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-brand-600"
      onClick={(event) => onOpen(booking, event.currentTarget)}
    >
      {booking.bookingCode}
    </button>
  );
  return (
    <>
      <div role="region" aria-label="Danh sách đặt sân" tabIndex={0} className="hidden max-h-[65dvh] max-w-full overflow-auto min-[769px]:block">
        <table className="w-full min-w-[1080px] border-separate border-spacing-0 text-left text-sm text-slate-700 2xl:min-w-0">
          <thead className="sticky top-0 z-10 bg-slate-50/95 text-xs font-semibold uppercase tracking-wider text-slate-500 backdrop-blur-xs">
            <tr>
              {columns.map(({ label, number }) => (
                <th key={label} scope="col" className={cn('whitespace-nowrap border-b border-slate-200 px-3.5 py-3.5 2xl:px-4', number && 'text-right')}>{label}</th>
              ))}
              <th scope="col" className="px-3.5">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.map((booking) => (
              <tr key={booking.bookingId} className="transition-colors duration-150 odd:bg-white even:bg-slate-50/40 hover:bg-emerald-50/40">
                {columns.map(({ label, number, value }) => (
                  <td
                    key={label}
                    className={cn(
                      'border-b border-slate-100 px-3.5 py-3 align-middle 2xl:px-4',
                      number && 'whitespace-nowrap text-right font-semibold tabular-nums text-slate-900',
                    )}
                  >
                    {label === 'Mã đặt sân' ? codeButton(booking) : value(booking)}
                  </td>
                ))}
                <td className="border-b border-slate-100 px-3.5"><BookingActions booking={booking} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="grid gap-3 p-3.5 sm:grid-cols-2 min-[769px]:hidden">
        {items.map((booking) => (
          <li key={booking.bookingId} className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
            <h2 className="mb-3 border-b border-slate-100 pb-2.5">{codeButton(booking)}</h2>
            <BookingFields booking={booking} excludeCode />
            <div className="mt-3"><BookingActions booking={booking} /></div>
          </li>
        ))}
      </ul>
    </>
  );
}

export function BookingDetailSheet({ branchId, bookingId, onClose, restoreFocus }: {
  branchId: string;
  bookingId: string;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  const detail = useQuery<BranchBookingListItem, ApiErrorShape>({
    queryKey: [...queryKeys.branchBookings.all, 'detail', branchId, bookingId],
    queryFn: ({ signal }) => getBranchBooking(branchId, bookingId, signal),
    staleTime: 0,
    retry: (failures, error) => failures < 1 && (error.status === 0 || error.status >= 500),
  });

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent aria-describedby={undefined} className="overflow-y-auto pt-8 [&>button]:grid [&>button]:size-11 [&>button]:place-items-center"
        onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
        <SheetTitle className="mb-6 pr-12">Chi tiết đặt sân</SheetTitle>
        {detail.isError ? <BookingError status={detail.error.status} retry={() => void detail.refetch()} />
          : detail.isPending || detail.isFetching ? <p role="status">Đang tải chi tiết đặt sân…</p>
          : <BookingFields booking={detail.data} />}
      </SheetContent>
    </Sheet>
  );
}
