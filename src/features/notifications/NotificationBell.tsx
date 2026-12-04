import { MatchNotificationBell } from './MatchNotificationBell';
import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellOff,
  BellRing,
  Building2,
  CalendarCheck2,
  CheckCheck,
  ChevronRight,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { paths } from '@/app/router/paths';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthorization } from '@/features/auth/authorization';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { cn } from '@/lib/utils';
import { PERMISSIONS } from '@/shared/constants/permissions';
import { useNotificationCount, useNotificationRead, useNotificationRecent } from './notification-api';
import { useNotificationRealtime } from './notification-realtime';

interface NotificationBellProps {
  variant?: 'contrast' | 'surface';
}

export function NotificationBell({ variant = 'contrast' }: NotificationBellProps = {}) {
  const { hasPermission, hasRole } = useAuthorization();
  const userId = useAuthStore((state) =>
    state.hasHydrated && state.isAuthenticated() ? state.user?.id : undefined,
  );
  return userId && hasPermission(PERMISSIONS.NOTIFICATION_VIEW) ? (
    <BookingNotificationBell userId={userId} variant={variant} />
  ) : userId && hasRole('CUSTOMER') ? <MatchNotificationBell userId={userId} /> : null;
}

function BellListSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-2 p-2.5">
      <span className="sr-only">{label}</span>
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="flex items-start gap-3 rounded-xl border border-slate-100 p-2.5">
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

function BookingNotificationBell({
  userId,
  variant = 'contrast',
}: {
  userId: string;
  variant?: 'contrast' | 'surface';
}) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useAuthorization();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const count = useNotificationCount(userId).data?.unreadCount ?? 0;
  const recent = useNotificationRecent(userId, open);
  const read = useNotificationRead(userId);
  const { connected, lastNotificationId } = useNotificationRealtime();
  const date = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  });

  const canMarkRead = hasPermission(PERMISSIONS.NOTIFICATION_MARK_READ);
  const canManageOwn = hasPermission(PERMISSIONS.NOTIFICATION_MANAGE_OWN);
  const items = recent.data?.items ?? [];

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <span className="sr-only" aria-live="polite">
        {lastNotificationId && <span key={lastNotificationId}>{t('bookingNotifications.newNotice')}</span>}
      </span>

      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t('bookingNotifications.bell', { count })}
          className={cn(
            'group relative grid size-11 place-items-center rounded-full border transition-all duration-150 outline-none active:scale-95 focus-visible:ring-2 focus-visible:ring-offset-2',
            variant === 'surface'
              ? 'border-slate-200/90 bg-white text-slate-700 shadow-xs hover:border-brand-300 hover:bg-brand-50/60 hover:text-brand-700 focus-visible:ring-brand-600 focus-visible:ring-offset-surface data-[state=open]:border-brand-500 data-[state=open]:bg-brand-50/75 data-[state=open]:text-brand-700'
              : 'border-white/20 bg-white/10 text-white hover:border-white/35 hover:bg-white/20 focus-visible:ring-white focus-visible:ring-offset-brand-700 data-[state=open]:border-white/40 data-[state=open]:bg-white/20 data-[state=open]:text-white',
          )}
        >
          {count > 0 ? (
            <BellRing
              aria-hidden
              strokeWidth={2.1}
              className="size-5 transition-transform duration-150 group-hover:rotate-6"
            />
          ) : (
            <Bell
              aria-hidden
              strokeWidth={2.1}
              className="size-5 transition-transform duration-150 group-hover:scale-105"
            />
          )}

          {count > 0 && (
            <span
              className={cn(
                'bg-danger absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] leading-none font-bold text-white tabular-nums shadow-xs ring-2',
                variant === 'surface' ? 'ring-white' : 'ring-brand-700',
              )}
            >
              {count > 99 ? '99+' : count}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[min(25rem,calc(100vw-1rem))] overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-0 shadow-xl"
      >
        <DropdownMenuLabel className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-3 font-normal">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-brand-100 bg-brand-50 text-brand-700">
              <BellRing aria-hidden className="size-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-bold text-slate-900">
                  {t('bookingNotifications.title')}
                </span>
                {count > 0 && (
                  <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                    {t('bookingNotifications.unreadBadge', { count })}
                  </span>
                )}
              </div>
            </div>
          </div>

          <span
            title={t(connected ? 'bookingNotifications.connected' : 'bookingNotifications.refreshing')}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
              connected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-700',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'size-1.5 rounded-full',
                connected
                  ? 'animate-pulse bg-emerald-500 motion-reduce:animate-none'
                  : 'bg-amber-500',
              )}
            />
            {t(connected ? 'bookingNotifications.liveBadge' : 'bookingNotifications.reconnectingBadge')}
          </span>
        </DropdownMenuLabel>

        <div className="max-h-[min(24rem,55dvh)] overflow-y-auto p-1.5">
          {recent.isPending && <BellListSkeleton label={t('bookingNotifications.loading')} />}

          {recent.isError && (
            <div className="space-y-2.5 p-4 text-center">
              <div className="mx-auto grid size-10 place-items-center rounded-xl border border-red-200 bg-red-50 text-red-600">
                <AlertTriangle aria-hidden className="size-5" />
              </div>
              <p className="text-xs font-medium text-slate-600">
                {t('bookingNotifications.loadError')}
              </p>
              <DropdownMenuItem
                className="min-h-11 justify-center rounded-xl border border-slate-200 bg-white font-semibold text-slate-800 focus:bg-slate-50"
                onSelect={(event) => {
                  event.preventDefault();
                  void recent.refetch();
                }}
              >
                <RefreshCw aria-hidden className="size-4" />
                <span>{t('bookingNotifications.retry')}</span>
              </DropdownMenuItem>
            </div>
          )}

          {recent.isSuccess && items.length === 0 && (
            <div className="px-4 py-8 text-center">
              <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl border border-brand-100 bg-brand-50 text-brand-700">
                <BellOff aria-hidden className="size-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900">{t('bookingNotifications.empty')}</p>
              <p className="mx-auto mt-1 max-w-[16rem] text-xs text-slate-500">
                {t('bookingNotifications.emptyDescription')}
              </p>
            </div>
          )}

          {items.length > 0 && (
            <div className="space-y-1">
              {items.map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  className={cn(
                    'group flex min-h-11 items-start gap-3 rounded-xl border-l-2 px-3 py-2.5 transition-colors',
                    item.isRead
                      ? 'border-l-transparent bg-white focus:bg-slate-50'
                      : 'border-l-brand-600 bg-brand-50/45 focus:bg-brand-50/80',
                  )}
                  onSelect={() => {
                    if (!item.isRead && canMarkRead) read.mutate({ id: item.id });
                    navigate(`${paths.notifications}?booking=${item.id}`);
                  }}
                >
                  <div
                    className={cn(
                      'mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg border',
                      item.isRead
                        ? 'border-slate-200 bg-slate-100 text-slate-500'
                        : 'border-brand-200 bg-brand-100/80 text-brand-700',
                    )}
                  >
                    <CalendarCheck2 aria-hidden className="size-4" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <strong
                        className={cn(
                          'line-clamp-1 text-sm',
                          item.isRead ? 'font-semibold text-slate-700' : 'font-bold text-slate-950',
                        )}
                      >
                        {item.title}
                      </strong>
                      {!item.isRead && (
                        <span
                          aria-label={t('bookingNotifications.unread')}
                          className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-600"
                        />
                      )}
                    </div>

                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {item.message}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[11px] text-slate-500">
                      {item.bookingCode && (
                        <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                          #{item.bookingCode}
                        </span>
                      )}
                      {item.branchName && (
                        <span className="inline-flex max-w-[8.5rem] items-center gap-1 truncate">
                          <Building2 aria-hidden className="size-3 shrink-0 text-slate-400" />
                          <span className="truncate">{item.branchName}</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock aria-hidden className="size-3 shrink-0 text-slate-400" />
                        <span>{date.format(new Date(item.createdAt))}</span>
                      </span>
                    </div>
                  </div>

                  <ChevronRight
                    aria-hidden
                    className="mt-1 size-4 shrink-0 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-slate-500"
                  />
                </DropdownMenuItem>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1 border-t border-slate-100 bg-slate-50/75 p-1.5">
          {count > 0 && canManageOwn && (
            <DropdownMenuItem
              disabled={read.isPending}
              onSelect={(event) => {
                event.preventDefault();
                read.mutate({});
              }}
              className="min-h-11 justify-center gap-2 rounded-xl font-semibold text-slate-700 focus:bg-white focus:text-slate-900"
            >
              <CheckCheck aria-hidden className="size-4 text-brand-600" />
              <span>{t('bookingNotifications.markAll')}</span>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            asChild
            className="min-h-11 justify-center gap-2 rounded-xl bg-brand-50/70 font-semibold text-brand-700 focus:bg-brand-100/80 focus:text-brand-800"
          >
            <Link to={paths.notifications}>
              <span>{t('bookingNotifications.viewAll')}</span>
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
