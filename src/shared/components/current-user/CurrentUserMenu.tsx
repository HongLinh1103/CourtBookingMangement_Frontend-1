import {
  AlertCircle,
  CalendarCheck2,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  LogOut,
  RefreshCw,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { paths } from '@/app/router/paths';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuthorization } from '@/features/auth/authorization';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { useLogout } from '@/features/auth/hooks/useLogout';
import { canManageBranchBookings, canOpenManagementDashboard } from '@/features/booking/booking-management-access';
import { cn } from '@/lib/utils';
import { getCurrentUserRole } from '@/shared/utils/current-user';
import { CurrentUserAvatar } from './CurrentUserAvatar';
import { CurrentUserMenuSkeleton } from './CurrentUserMenuSkeleton';
import { CurrentUserSummary } from './CurrentUserSummary';

interface CurrentUserMenuProps {
  variant?: 'contrast' | 'surface';
}

interface MenuLinkItem {
  to: string;
  label: string;
  icon: LucideIcon;
  visible: boolean;
}

export const CurrentUserMenu = ({ variant = 'contrast' }: CurrentUserMenuProps) => {
  const { t } = useTranslation();
  const location = useLocation();
  const { user, isLoading, isError, refetch } = useCurrentUser();
  const { logout, isLoggingOut } = useLogout();
  const { hasRole } = useAuthorization();

  if (isLoading && !user) {
    return <CurrentUserMenuSkeleton variant={variant} label={t('account.loading')} />;
  }

  const fullName = user?.fullName?.trim() || t('account.user');
  const secondary = user?.email || user?.phoneNumber || '';
  const roleKey = getCurrentUserRole(user);
  const roleCodes = {
    admin: ['ADMIN'],
    branchOwner: ['BRANCH_OWNER'],
    branchManager: ['BRANCH_MANAGER'],
    staff: ['STAFF', 'RECEPTIONIST'],
    customer: ['CUSTOMER'],
    user: user?.roles ?? [],
  };
  const roleLabel = roleCodes[roleKey].map((code) => user?.roleNames?.[code]?.trim())
    .find(Boolean) ?? t(`account.roles.${roleKey}`);
  const isCustomer = hasRole('CUSTOMER');
  const canAccessDashboard = canOpenManagementDashboard(user);
  const canViewBookings = canManageBranchBookings(user);

  const navItems: MenuLinkItem[] = [
    {
      to: paths.dashboard,
      label: t('account.dashboard'),
      icon: LayoutDashboard,
      visible: canAccessDashboard,
    },
    {
      to: paths.myProfile,
      label: t('account.profile'),
      icon: UserRound,
      visible: true,
    },
    {
      to: paths.myBooking,
      label: t('account.myBookings'),
      icon: CalendarCheck2,
      visible: isCustomer,
    },
    {
      to: paths.bookings,
      label: t('account.bookings'),
      icon: ClipboardList,
      visible: canViewBookings,
    },
    {
      to: paths.myPlayerMatches,
      label: t('account.myMatches'),
      icon: UsersRound,
      visible: true,
    },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t('account.openMenuFor', { name: fullName })}
          className={cn(
            'group flex min-h-11 max-w-full items-center rounded-full border px-1.5 transition-all duration-150 outline-none active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-offset-2 sm:pr-3 sm:pl-1.5',
            variant === 'surface'
              ? 'border-slate-200/90 bg-white text-slate-900 shadow-xs hover:border-brand-300 hover:bg-brand-50/60 focus-visible:ring-brand-600 focus-visible:ring-offset-surface data-[state=open]:border-brand-500 data-[state=open]:bg-brand-50/75'
              : 'border-white/20 bg-white/10 text-white hover:bg-white/20 focus-visible:ring-white focus-visible:ring-offset-brand-700 data-[state=open]:border-white/40 data-[state=open]:bg-white/20',
          )}
        >
          <CurrentUserSummary
            fullName={fullName}
            avatarUrl={user?.avatarUrl}
            roleLabel={roleLabel}
            variant={variant}
          />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-72 max-w-[calc(100vw-1rem)] overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-0 text-slate-900 shadow-xl"
      >
        <DropdownMenuLabel className="border-b border-slate-100 bg-slate-50/85 px-3.5 py-3 font-normal">
          <div className="flex items-center gap-3">
            <CurrentUserAvatar
              fullName={fullName}
              avatarUrl={user?.avatarUrl}
              className="size-11 ring-2 ring-white shadow-xs"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-sm font-bold text-slate-900">{fullName}</span>
              {secondary && (
                <span className="truncate text-xs font-normal text-slate-500">{secondary}</span>
              )}
              <span className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full border border-brand-200/80 bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                <span aria-hidden className="size-1.5 rounded-full bg-brand-600" />
                {roleLabel}
              </span>
            </div>
          </div>
        </DropdownMenuLabel>

        {isError && (
          <div className="border-b border-amber-100 bg-amber-50/70 p-1.5">
            <DropdownMenuItem
              onSelect={() => void refetch()}
              className="min-h-10 gap-2.5 rounded-xl px-2.5 text-xs font-semibold text-amber-800 focus:bg-amber-100/80 focus:text-amber-900"
            >
              <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-amber-600" />
              <span className="flex-1 truncate">{t('account.retryProfile')}</span>
              <RefreshCw aria-hidden="true" className="size-3.5 shrink-0 text-amber-600" />
            </DropdownMenuItem>
          </div>
        )}

        <div className="space-y-0.5 p-1.5">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.to;
              return (
                <DropdownMenuItem
                  key={item.to}
                  asChild
                  className={cn(
                    'group/item min-h-11 gap-2.5 rounded-xl px-2.5 py-2 transition-colors',
                    isActive
                      ? 'bg-brand-50/85 font-semibold text-brand-800 focus:bg-brand-100/75 focus:text-brand-900'
                      : 'text-slate-700 focus:bg-slate-100/80 focus:text-slate-950',
                  )}
                >
                  <Link to={item.to} aria-current={isActive ? 'page' : undefined}>
                    <span
                      className={cn(
                        'grid size-8 shrink-0 place-items-center rounded-lg border transition-colors',
                        isActive
                          ? 'border-brand-600 bg-brand-600 text-white shadow-2xs'
                          : 'border-slate-200/80 bg-slate-50 text-slate-600 group-hover/item:border-brand-200 group-hover/item:bg-brand-50 group-hover/item:text-brand-700',
                      )}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="size-1.5 shrink-0 rounded-full bg-brand-600"
                      />
                    ) : (
                      <ChevronRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-slate-300 opacity-0 transition-all duration-150 group-hover/item:translate-x-0.5 group-hover/item:opacity-100"
                      />
                    )}
                  </Link>
                </DropdownMenuItem>
              );
            })}
        </div>

        <div className="border-t border-slate-100 bg-slate-50/70 p-1.5">
          <DropdownMenuItem
            destructive
            disabled={isLoggingOut}
            onSelect={(event) => {
              event.preventDefault();
              logout();
            }}
            className="min-h-11 gap-2.5 rounded-xl px-2.5 py-2 font-semibold"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-red-200/80 bg-red-50 text-red-600">
              {isLoggingOut ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <LogOut aria-hidden="true" className="size-4" />
              )}
            </span>
            <span>{isLoggingOut ? t('account.loggingOut') : t('account.logout')}</span>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
