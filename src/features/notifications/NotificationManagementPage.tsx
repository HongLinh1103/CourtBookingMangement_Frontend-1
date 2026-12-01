import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowUpDown,
  ArrowUpRight,
  Banknote,
  Bell,
  BellDot,
  BellOff,
  BellRing,
  Building2,
  Calendar,
  CalendarCheck2,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  ListChecks,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  SearchX,
  SlidersHorizontal,
  Tag,
  User,
  X,
} from 'lucide-react';
import { FilterPanel } from '@/components/management/FilterPanel';
import { ManagementEmptyState } from '@/components/management/ManagementEmptyState';
import { PageHeader } from '@/components/management/PageHeader';
import { StatCard, StatCardGrid, StatCardSkeleton } from '@/components/management/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthorization } from '@/features/auth/authorization';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { useMyBranches } from '@/hooks/branches/useMyBranches';
import { cn } from '@/lib/utils';
import { PERMISSIONS } from '@/shared/constants/permissions';
import {
  useNotificationBooking,
  useNotificationPage,
  useNotificationRead,
  type BookingNotification,
} from './notification-api';
import { NotificationDatePicker } from './NotificationDatePicker';
import { useNotificationRealtime } from './notification-realtime';

const controlClassName =
  'h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20';

const selectTriggerClassName =
  'group h-11 w-full rounded-xl border-slate-200 bg-slate-50/70 px-3 text-sm font-medium text-slate-900 shadow-none transition-all hover:border-slate-300 focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-600/20 focus:ring-offset-0';

function formatTimeRange(startTime?: string | null, endTime?: string | null): string | null {
  if (!startTime && !endTime) return null;
  const start = startTime ? startTime.slice(0, 5) : '--:--';
  const end = endTime ? endTime.slice(0, 5) : '--:--';
  return `${start} - ${end}`;
}

function getBookingStatusVariant(status?: string): 'success' | 'warning' | 'destructive' | 'muted' {
  const normalized = status?.toUpperCase();
  if (normalized === 'COMPLETED' || normalized === 'CONFIRMED' || normalized === 'PAID') return 'success';
  if (normalized === 'PENDING' || normalized === 'CHECKED_IN' || normalized === 'PARTIAL') return 'warning';
  if (normalized === 'CANCELLED' || normalized === 'FAILED') return 'destructive';
  return 'muted';
}

function BookingDetail({ userId, id, close }: { userId: string; id: string; close: () => void }) {
  const { t, i18n } = useTranslation();
  const booking = useNotificationBooking(userId, id);
  const money = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'VND' });

  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start gap-3 pr-6">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
              <CalendarCheck2 aria-hidden className="size-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="flex flex-wrap items-center gap-2">
                <span>{t('bookingNotifications.bookingTitle')}</span>
                {booking.data?.bookingCode && (
                  <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                    #{booking.data.bookingCode}
                  </span>
                )}
              </DialogTitle>
              <DialogDescription className="mt-1">
                {booking.data?.branchName ?? t('bookingNotifications.bookingDescription')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {booking.isPending && (
          <div role="status" className="space-y-3 py-2">
            <span className="sr-only">{t('bookingNotifications.loading')}</span>
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        )}

        {booking.isError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-700"
          >
            <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0" />
            <p>{t('bookingNotifications.bookingUnavailable')}</p>
          </div>
        )}

        {booking.data && (
          <div className="space-y-4 break-words">
            <div className="flex flex-wrap items-center gap-2">
              {booking.data.bookingStatus && (
                <Badge variant={getBookingStatusVariant(booking.data.bookingStatus)}>
                  {booking.data.bookingStatus}
                </Badge>
              )}
              {booking.data.paymentStatus && (
                <Badge variant={getBookingStatusVariant(booking.data.paymentStatus)}>
                  {booking.data.paymentStatus}
                </Badge>
              )}
              {booking.data.bookingType && (
                <Badge variant="outline">{booking.data.bookingType}</Badge>
              )}
              {booking.data.paymentMethod && (
                <Badge variant="secondary">{booking.data.paymentMethod}</Badge>
              )}
            </div>

            <div className="grid gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:grid-cols-2">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-slate-500">{t('bookingNotifications.customer')}</p>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <User aria-hidden className="size-4 shrink-0 text-slate-400" />
                  <span className="truncate">{booking.data.customerName}</span>
                </p>
                {booking.data.phoneNumber && (
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Phone aria-hidden className="size-3.5 shrink-0 text-slate-400" />
                    <span>{booking.data.phoneNumber}</span>
                  </p>
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-slate-500">{t('bookingNotifications.branch')}</p>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <Building2 aria-hidden className="size-4 shrink-0 text-slate-400" />
                  <span className="truncate">{booking.data.branchName}</span>
                </p>
              </div>
            </div>

            {booking.data.details && booking.data.details.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  {t('bookingNotifications.slots')}
                </p>
                <ul className="space-y-2">
                  {booking.data.details.map((slot) => (
                    <li
                      key={slot.bookingDetailId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-slate-900">{slot.courtName}</p>
                        <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Calendar aria-hidden className="size-3.5 text-slate-400" />
                            {slot.bookingDate}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock aria-hidden className="size-3.5 text-slate-400" />
                            {slot.startTime.slice(0, 5)} - {slot.endTime.slice(0, 5)}
                          </span>
                        </p>
                      </div>
                      {typeof slot.price === 'number' && slot.price > 0 && (
                        <span className="text-sm font-semibold text-slate-900">
                          {money.format(slot.price)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">{t('bookingNotifications.amount')}</span>
                <span className="font-bold text-slate-900">{money.format(booking.data.totalAmount)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">{t('bookingNotifications.paidAmount')}</span>
                <span className="font-semibold text-emerald-700">{money.format(booking.data.paidAmount)}</span>
              </div>
              {typeof booking.data.remainingAmount === 'number' && booking.data.remainingAmount > 0 && (
                <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 pt-2">
                  <span className="text-slate-600">{t('bookingNotifications.remainingAmount')}</span>
                  <span className="font-semibold text-amber-700">
                    {money.format(booking.data.remainingAmount)}
                  </span>
                </div>
              )}
            </div>

            {booking.data.notes && (
              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 text-sm">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <FileText aria-hidden className="size-3.5" />
                  {t('bookingNotifications.notes')}
                </p>
                <p className="text-slate-700">{booking.data.notes}</p>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" size="sm" className="min-h-11 rounded-xl" onClick={close}>
            {t('bookingNotifications.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function NotificationListSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="divide-y divide-slate-100">
      <span className="sr-only">{label}</span>
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3.5">
            <Skeleton className="size-10 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-md" />
                <Skeleton className="h-4 w-28" />
              </div>
              <Skeleton className="h-4 w-64 max-w-full" />
              <Skeleton className="h-4 w-80 max-w-full" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-11 w-28 rounded-xl" />
            <Skeleton className="h-11 w-28 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface NotificationRowProps {
  item: BookingNotification;
  canRead: boolean;
  isSelected: boolean;
  isUpdating: boolean;
  dateTime: Intl.DateTimeFormat;
  money: Intl.NumberFormat;
  onToggleSelect: (id: string, checked: boolean) => void;
  onMarkRead: (id: string) => void;
  onOpenBooking: (item: BookingNotification) => void;
}

function NotificationRow({
  item,
  canRead,
  isSelected,
  isUpdating,
  dateTime,
  money,
  onToggleSelect,
  onMarkRead,
  onOpenBooking,
}: NotificationRowProps) {
  const { t } = useTranslation();
  const timeRange = formatTimeRange(item.startTime, item.endTime);

  return (
    <li
      className={cn(
        'group flex min-w-0 flex-col gap-4 border-l-4 p-4 transition-colors duration-150 sm:p-5 lg:flex-row lg:items-center lg:justify-between',
        item.isRead
          ? 'border-l-transparent bg-white hover:bg-slate-50/80'
          : 'border-l-brand-600 bg-brand-50/40 hover:bg-brand-50/65',
        isSelected && !item.isRead && 'bg-brand-50/85',
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {!item.isRead && canRead && (
          <label className="grid min-h-11 min-w-11 shrink-0 cursor-pointer place-items-center rounded-xl transition-colors hover:bg-white/80">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={(event) => onToggleSelect(item.id, event.currentTarget.checked)}
              aria-label={`${t('bookingNotifications.select')} ${item.bookingCode}`}
              className="size-4 cursor-pointer rounded border-slate-300 accent-brand-600"
            />
          </label>
        )}

        <div
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-xl border transition-colors',
            item.isRead
              ? 'border-slate-200 bg-slate-100 text-slate-500'
              : 'border-brand-200 bg-brand-100/80 text-brand-700',
          )}
        >
          <CalendarCheck2 aria-hidden className="size-5" />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                item.isRead
                  ? 'border-slate-200 bg-slate-100 text-slate-600'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700',
              )}
            >
              <span
                aria-hidden
                className={cn('size-1.5 rounded-full', item.isRead ? 'bg-slate-400' : 'bg-emerald-500')}
              />
              {t(item.isRead ? 'bookingNotifications.read' : 'bookingNotifications.unread')}
            </span>

            {item.bookingCode && (
              <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-700 shadow-2xs">
                #{item.bookingCode}
              </span>
            )}

            <time
              dateTime={item.createdAt}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500"
            >
              <Clock aria-hidden className="size-3.5 text-slate-400" />
              {dateTime.format(new Date(item.createdAt))}
            </time>
          </div>

          <div className="min-w-0 space-y-0.5 break-words">
            <p className={cn('text-sm sm:text-base', item.isRead ? 'font-semibold text-slate-800' : 'font-bold text-slate-950')}>
              {item.title}
            </p>
            <p className="text-sm leading-relaxed text-slate-600">{item.message}</p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 text-xs text-slate-600">
            {item.branchName && (
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <Building2 aria-hidden className="size-3.5 shrink-0 text-slate-400" />
                <span>{item.branchName}</span>
              </span>
            )}
            {item.courtName && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin aria-hidden className="size-3.5 shrink-0 text-slate-400" />
                <span>{item.courtName}</span>
              </span>
            )}
            {item.bookingDate && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar aria-hidden className="size-3.5 shrink-0 text-slate-400" />
                <span>
                  {item.bookingDate}
                  {timeRange ? ` · ${timeRange}` : ''}
                </span>
              </span>
            )}
            {item.customerDisplayName && (
              <span className="inline-flex items-center gap-1.5">
                <User aria-hidden className="size-3.5 shrink-0 text-slate-400" />
                <span>{item.customerDisplayName}</span>
              </span>
            )}
            {typeof item.totalAmount === 'number' && item.totalAmount > 0 && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <Banknote aria-hidden className="size-3.5 shrink-0 text-emerald-600" />
                <span>{money.format(item.totalAmount)}</span>
                {item.paymentMethod && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                    {item.paymentMethod}
                  </span>
                )}
              </span>
            )}
            {item.readAt && (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <CheckCheck aria-hidden className="size-3.5 text-emerald-600" />
                <span>{t('bookingNotifications.readAt', { time: dateTime.format(new Date(item.readAt)) })}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
        {!item.isRead && canRead && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 rounded-xl"
            disabled={isUpdating}
            onClick={() => onMarkRead(item.id)}
          >
            <Check aria-hidden className="size-4" />
            <span>{t('bookingNotifications.markRead')}</span>
          </Button>
        )}
        <Button
          type="button"
          variant={item.isRead ? 'outline' : 'primary'}
          size="sm"
          className="min-h-11 rounded-xl"
          onClick={() => onOpenBooking(item)}
        >
          <span>{t('bookingNotifications.openBooking')}</span>
          <ArrowUpRight aria-hidden className="size-4" />
        </Button>
      </div>
    </li>
  );
}

function NotificationManagement({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useAuthorization();
  const canRead = hasPermission(PERMISSIONS.NOTIFICATION_MARK_READ);
  const canReadAll = hasPermission(PERMISSIONS.NOTIFICATION_MANAGE_OWN);
  const [params, setParams] = useSearchParams();
  const { connected } = useNotificationRealtime();
  const [selected, setSelected] = useState<string[]>([]);
  const branches = useMyBranches().data ?? [];

  const value = (name: string) => params.get(name) ?? '';
  const page = Math.max(1, Math.min(2147483647, Number.parseInt(value('page'), 10) || 1));
  const readFilter = value('read');
  const branchId = value('branchId');
  const notificationType = value('notificationType');
  const fromDate = value('fromDate');
  const toDate = value('toDate');
  const search = value('search');
  const sortDirection = value('sortDirection') || 'desc';

  const filters = {
    branchId: branchId || undefined,
    isRead: readFilter ? readFilter === 'read' : undefined,
    notificationType: notificationType || undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    search: search || undefined,
    sortDirection,
    page,
    pageSize: 20,
  };

  const inbox = useNotificationPage(userId, filters);
  const update = useNotificationRead(userId);
  const items = inbox.data?.items ?? [];
  const visibleUnread = items.filter((item) => !item.isRead).map((item) => item.id);
  const visibleUnreadSelection = visibleUnread.filter((id) => selected.includes(id));

  const dateTime = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
  const money = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'VND' });

  const activeFilterCount = [
    branchId,
    readFilter,
    notificationType,
    fromDate,
    toDate,
    search,
    sortDirection !== 'desc' ? sortDirection : '',
  ].filter(Boolean).length;
  const hasActiveFilters = activeFilterCount > 0;

  const updateParam = (key: string, nextValue: string) => {
    setSelected([]);
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (nextValue) next.set(key, nextValue);
      else next.delete(key);
      next.delete('page');
      return next;
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, raw] of new FormData(event.currentTarget).entries()) {
      if (typeof raw === 'string' && raw.trim() && raw !== '__all__') {
        next.set(key, raw.trim());
      }
    }
    setSelected([]);
    setParams(next);
  };

  const resetFilters = () => {
    setSelected([]);
    setParams({});
  };

  const changePage = (next: number) => {
    setSelected([]);
    setParams((current) => {
      const query = new URLSearchParams(current);
      query.set('page', String(next));
      return query;
    });
  };

  const showBooking = (id: string | null) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (id) next.set('booking', id);
      else next.delete('booking');
      return next;
    });

  const selectedBooking = params.get('booking');
  const totalInbox = inbox.data?.totalInbox;
  const unreadCount = inbox.data?.unreadCount;
  const readCount =
    totalInbox !== undefined && unreadCount !== undefined
      ? Math.max(0, totalInbox - unreadCount)
      : undefined;
  const totalPages = Math.max(1, inbox.data?.totalPages ?? 1);
  const allVisibleSelected =
    visibleUnread.length > 0 && visibleUnreadSelection.length === visibleUnread.length;

  return (
    <div className="mx-auto min-h-[calc(100dvh-4rem)] max-w-[112rem] space-y-5 py-4 sm:py-6">
      <PageHeader
        icon={BellRing}
        title={t('bookingNotifications.title')}
        badge={
          unreadCount !== undefined
            ? t('bookingNotifications.unreadBadge', { count: unreadCount })
            : undefined
        }
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span>{t('bookingNotifications.description')}</span>
            <span
              role="status"
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
                connected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'size-1.5 rounded-full',
                  connected ? 'animate-pulse bg-emerald-500 motion-reduce:animate-none' : 'bg-amber-500',
                )}
              />
              {t(connected ? 'bookingNotifications.connected' : 'bookingNotifications.refreshing')}
            </span>
          </span>
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl"
              disabled={inbox.isFetching}
              onClick={() => void inbox.refetch()}
            >
              <RefreshCw aria-hidden className={cn('size-4', inbox.isFetching && 'animate-spin')} />
              <span>{t('bookingNotifications.refresh')}</span>
            </Button>
            {canReadAll && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="min-h-11 rounded-xl"
                disabled={update.isPending || !unreadCount}
                onClick={() => update.mutate({})}
              >
                <CheckCheck aria-hidden className="size-4" />
                <span>{t('bookingNotifications.markAll')}</span>
              </Button>
            )}
          </>
        }
      />

      {inbox.isPending ? (
        <StatCardGrid>
          {Array.from({ length: 4 }).map((_, index) => (
            <StatCardSkeleton key={index} />
          ))}
        </StatCardGrid>
      ) : (
        <StatCardGrid>
          <StatCard
            label={t('bookingNotifications.all')}
            value={totalInbox ?? '-'}
            icon={Bell}
            tone="neutral"
          />
          <StatCard
            label={t('bookingNotifications.unread')}
            value={unreadCount ?? '-'}
            icon={BellDot}
            tone={unreadCount ? 'warning' : 'success'}
          />
          <StatCard
            label={t('bookingNotifications.read')}
            value={readCount ?? '-'}
            icon={CheckCircle2}
            tone="success"
          />
          <StatCard
            label={t('bookingNotifications.matchingResults')}
            value={inbox.data?.totalItems ?? totalInbox ?? '-'}
            icon={SlidersHorizontal}
            tone="primary"
          />
        </StatCardGrid>
      )}

      <FilterPanel
        onReset={hasActiveFilters ? resetFilters : undefined}
        resetLabel={t('bookingNotifications.reset')}
      >
        <form key={params.toString()} onSubmit={submit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              <span>{t('bookingNotifications.search')}</span>
              <div className="relative">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                />
                <input
                  name="search"
                  type="search"
                  maxLength={200}
                  defaultValue={search}
                  placeholder={t('bookingNotifications.searchPlaceholder')}
                  className={cn(controlClassName, 'pl-10', search && 'pr-9')}
                />
                {search && (
                  <button
                    type="button"
                    aria-label={t('common.clear')}
                    onClick={() => updateParam('search', '')}
                    className="absolute top-1/2 right-2.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                  >
                    <X aria-hidden className="size-3.5" />
                  </button>
                )}
              </div>
            </label>

            <div className="grid gap-1.5 text-sm font-medium text-slate-700">
              <span>{t('bookingNotifications.branch')}</span>
              <Select
                name="branchId"
                value={branchId || '__all__'}
                onValueChange={(nextValue) =>
                  updateParam('branchId', nextValue === '__all__' ? '' : nextValue)
                }
              >
                <SelectTrigger
                  aria-label={t('bookingNotifications.branch')}
                  className={selectTriggerClassName}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Building2 aria-hidden className="size-4 shrink-0 text-slate-400" />
                    <SelectValue placeholder={t('bookingNotifications.all')} />
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200/90 shadow-xl">
                  <SelectItem value="__all__">{t('bookingNotifications.all')}</SelectItem>
                  {branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5 text-sm font-medium text-slate-700">
              <span>{t('bookingNotifications.status')}</span>
              <Select
                name="read"
                value={readFilter || '__all__'}
                onValueChange={(nextValue) =>
                  updateParam('read', nextValue === '__all__' ? '' : nextValue)
                }
              >
                <SelectTrigger
                  aria-label={t('bookingNotifications.status')}
                  className={selectTriggerClassName}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <BellDot aria-hidden className="size-4 shrink-0 text-slate-400" />
                    <SelectValue placeholder={t('bookingNotifications.all')} />
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200/90 shadow-xl">
                  <SelectItem value="__all__">{t('bookingNotifications.all')}</SelectItem>
                  <SelectItem value="unread">{t('bookingNotifications.unread')}</SelectItem>
                  <SelectItem value="read">{t('bookingNotifications.read')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5 text-sm font-medium text-slate-700">
              <span>{t('bookingNotifications.sort')}</span>
              <Select
                name="sortDirection"
                value={sortDirection}
                onValueChange={(nextValue) => updateParam('sortDirection', nextValue)}
              >
                <SelectTrigger
                  aria-label={t('bookingNotifications.sort')}
                  className={selectTriggerClassName}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <ArrowUpDown aria-hidden className="size-4 shrink-0 text-slate-400" />
                    <SelectValue />
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200/90 shadow-xl">
                  <SelectItem value="desc">{t('bookingNotifications.newest')}</SelectItem>
                  <SelectItem value="asc">{t('bookingNotifications.oldest')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="grid gap-1.5 text-sm font-medium text-slate-700">
              <span>{t('bookingNotifications.type')}</span>
              <Select
                name="notificationType"
                value={notificationType || '__all__'}
                onValueChange={(nextValue) =>
                  updateParam('notificationType', nextValue === '__all__' ? '' : nextValue)
                }
              >
                <SelectTrigger
                  aria-label={t('bookingNotifications.type')}
                  className={selectTriggerClassName}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Tag aria-hidden className="size-4 shrink-0 text-slate-400" />
                    <SelectValue placeholder={t('bookingNotifications.all')} />
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200/90 shadow-xl">
                  <SelectItem value="__all__">{t('bookingNotifications.all')}</SelectItem>
                  <SelectItem value="BOOKING_CONFIRMED">
                    {t('bookingNotifications.bookingTitle')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5 text-sm font-medium text-slate-700">
              <span>{t('bookingNotifications.fromDate')}</span>
              <NotificationDatePicker
                name="fromDate"
                value={fromDate}
                maxDate={toDate || undefined}
                ariaLabel={t('bookingNotifications.fromDate')}
                onChange={(nextDate) => updateParam('fromDate', nextDate)}
              />
            </div>

            <div className="grid gap-1.5 text-sm font-medium text-slate-700">
              <span>{t('bookingNotifications.toDate')}</span>
              <NotificationDatePicker
                name="toDate"
                value={toDate}
                minDate={fromDate || undefined}
                ariaLabel={t('bookingNotifications.toDate')}
                onChange={(nextDate) => updateParam('toDate', nextDate)}
              />
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <Button className="min-h-11 flex-1 rounded-xl sm:flex-initial" size="sm" type="submit">
                <Search aria-hidden className="size-4" />
                <span>{t('bookingNotifications.filter')}</span>
              </Button>
              <Button
                className="min-h-11 rounded-xl"
                size="sm"
                type="button"
                variant="outline"
                onClick={resetFilters}
              >
                <span>{t('bookingNotifications.reset')}</span>
              </Button>
            </div>
          </div>
        </form>
      </FilterPanel>

      <section
        aria-label={t('bookingNotifications.title')}
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-white p-1 shadow-2xs">
            {(
              [
                { key: '', label: t('bookingNotifications.all'), count: totalInbox },
                { key: 'unread', label: t('bookingNotifications.unread'), count: unreadCount },
                { key: 'read', label: t('bookingNotifications.read'), count: readCount },
              ] as const
            ).map((tab) => {
              const active = readFilter === tab.key;
              return (
                <button
                  key={tab.key || 'all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateParam('read', tab.key)}
                  className={cn(
                    'inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-all',
                    active
                      ? 'bg-brand-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.5 text-xs leading-none font-bold',
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700',
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {canRead && visibleUnread.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {visibleUnread.length > 1 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="min-h-11 rounded-xl text-xs"
                  onClick={() => setSelected(allVisibleSelected ? [] : visibleUnread)}
                >
                  <ListChecks aria-hidden className="size-4" />
                  <span>
                    {t(
                      allVisibleSelected
                        ? 'bookingNotifications.clearSelection'
                        : 'bookingNotifications.selectVisible',
                    )}
                  </span>
                </Button>
              )}

              <Button
                type="button"
                size="sm"
                className="min-h-11 rounded-xl"
                variant="outline"
                disabled={update.isPending}
                onClick={() =>
                  update.mutate({ ids: visibleUnread }, { onSuccess: () => setSelected([]) })
                }
              >
                <CheckCheck aria-hidden className="size-4" />
                <span>{t('bookingNotifications.markVisible')}</span>
              </Button>

              {visibleUnreadSelection.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  variant="primary"
                  disabled={update.isPending}
                  onClick={() =>
                    update.mutate(
                      { ids: visibleUnreadSelection },
                      { onSuccess: () => setSelected([]) },
                    )
                  }
                >
                  <Check aria-hidden className="size-4" />
                  <span>
                    {t('bookingNotifications.markSelected', {
                      count: visibleUnreadSelection.length,
                    })}
                  </span>
                </Button>
              )}
            </div>
          )}
        </div>

        {inbox.isPending && <NotificationListSkeleton label={t('bookingNotifications.loading')} />}

        {inbox.isError && (
          <div role="alert" className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <div className="grid size-14 place-items-center rounded-2xl border border-red-200 bg-red-50 text-red-600">
              <AlertTriangle aria-hidden className="size-7" />
            </div>
            <p className="text-base font-semibold text-slate-900">
              {t('bookingNotifications.loadError')}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl"
              onClick={() => void inbox.refetch()}
            >
              <RefreshCw aria-hidden className="size-4" />
              <span>{t('bookingNotifications.retry')}</span>
            </Button>
          </div>
        )}

        {inbox.data && items.length === 0 && (
          <ManagementEmptyState
            className="rounded-none border-0 shadow-none"
            icon={
              inbox.data.totalInbox ? (
                <SearchX aria-hidden className="size-7" />
              ) : (
                <BellOff aria-hidden className="size-7" />
              )
            }
            title={t(
              inbox.data.totalInbox
                ? 'bookingNotifications.noResults'
                : 'bookingNotifications.empty',
            )}
            description={t(
              inbox.data.totalInbox
                ? 'bookingNotifications.noResultsDescription'
                : 'bookingNotifications.emptyDescription',
            )}
            actions={
              hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  onClick={resetFilters}
                >
                  {t('bookingNotifications.reset')}
                </Button>
              ) : undefined
            }
          />
        )}

        {items.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {items.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                canRead={canRead}
                isSelected={selected.includes(item.id)}
                isUpdating={update.isPending}
                dateTime={dateTime}
                money={money}
                onToggleSelect={(id, checked) =>
                  setSelected((current) =>
                    checked ? [...current, id] : current.filter((existing) => existing !== id),
                  )
                }
                onMarkRead={(id) => update.mutate({ id })}
                onOpenBooking={(target) => {
                  if (!target.isRead && canRead) update.mutate({ id: target.id });
                  showBooking(target.id);
                }}
              />
            ))}
          </ul>
        )}

        {inbox.data && (
          <nav
            className="flex flex-col items-center justify-between gap-3 border-t border-slate-200/80 bg-slate-50/70 px-4 py-3 sm:flex-row sm:px-5"
            aria-label={t('bookingNotifications.pagination')}
          >
            <span className="text-sm font-medium text-slate-600">
              {t('bookingNotifications.pageInfo', { page, totalPages })}
            </span>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <Button
                type="button"
                size="sm"
                className="min-h-11 rounded-xl"
                variant="outline"
                disabled={page <= 1}
                onClick={() => changePage(page - 1)}
              >
                <ChevronLeft aria-hidden className="size-4" />
                <span>{t('bookingNotifications.previous')}</span>
              </Button>

              <div className="hidden items-center gap-1 sm:flex">
                {Array.from({ length: Math.min(totalPages, 5) }).map((_, index) => {
                  const targetPage = Math.max(1, Math.min(page - 2, totalPages - 4)) + index;
                  const isCurrent = targetPage === page;
                  return (
                    <button
                      key={targetPage}
                      type="button"
                      onClick={() => changePage(targetPage)}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={cn(
                        'size-11 rounded-xl text-sm font-semibold transition-all',
                        isCurrent
                          ? 'bg-brand-600 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-slate-200/70',
                      )}
                    >
                      {targetPage}
                    </button>
                  );
                })}
              </div>

              <Button
                type="button"
                size="sm"
                className="min-h-11 rounded-xl"
                variant="outline"
                disabled={page >= (inbox.data.totalPages || 0)}
                onClick={() => changePage(page + 1)}
              >
                <span>{t('bookingNotifications.next')}</span>
                <ChevronRight aria-hidden className="size-4" />
              </Button>
            </div>
          </nav>
        )}
      </section>

      {selectedBooking && (
        <BookingDetail userId={userId} id={selectedBooking} close={() => showBooking(null)} />
      )}
    </div>
  );
}

export default function NotificationManagementPage() {
  const userId = useAuthStore((state) => state.user?.id);
  return userId ? <NotificationManagement userId={userId} /> : null;
}
