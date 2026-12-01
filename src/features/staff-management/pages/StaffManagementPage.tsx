import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowDownWideNarrow,
  ArrowUpDown,
  ArrowUpNarrowWide,
  Building2,
  CircleDot,
  Info,
  RefreshCw,
  ShieldAlert,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { RouteFallback } from '@/components/common/RouteFallback';
import {
  FilterPanel,
  FilterSearchInput,
  ManagementEmptyState,
  PageHeader,
  TablePagination,
  TableSkeleton,
  tableStyles,
} from '@/components/management';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { ApiErrorShape } from '@/types/api';
import { StaffCreateDialog } from '../components/StaffCreateDialog';
import { StaffManageDialog } from '../components/StaffManageDialog';
import { StaffTable } from '../components/StaffTable';
import { useStaffAccess, useStaffBranches, useStaffList } from '../hooks/useStaffManagement';
import type { StaffListItem, StaffListParams, StaffSortField, StaffStatus } from '../types/staff.types';

const SORT_FIELDS: StaffSortField[] = ['displayName', 'email', 'staffCode', 'status', 'createdAt', 'lastLoginAt'];
const STATUSES: StaffStatus[] = ['ACTIVE', 'INACTIVE'];
const DEFAULT_FILTERS: StaffListParams = { page: 1, pageSize: 20, sortBy: 'createdAt', sortDirection: 'DESC' };

const isForbidden = (error: ApiErrorShape | Error | null) =>
  error !== null && 'status' in error && error.status === 403;

const selectTriggerClass =
  'group h-10 w-full cursor-pointer rounded-xl border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 shadow-none transition-all hover:border-slate-300 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:ring-offset-0 data-[state=open]:border-brand-600 data-[state=open]:ring-2 data-[state=open]:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400';

const StaffFilterSelect = ({
  id,
  label,
  value,
  onChange,
  options,
  icon: Icon,
  disabled = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  icon: LucideIcon;
  disabled?: boolean;
}) => (
  <div className="grid min-w-0 gap-1.5">
    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger id={id} aria-label={label} className={selectTriggerClass}>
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

const StaffAlertCard = ({
  icon: Icon,
  tone,
  message,
  action,
}: {
  icon: LucideIcon;
  tone: 'danger' | 'warning';
  message: string;
  action?: React.ReactNode;
}) => (
  <div
    role="alert"
    className={cn(
      'flex flex-col items-center justify-center gap-3 rounded-2xl border bg-white p-8 text-center shadow-sm',
      tone === 'danger' ? 'border-red-200/90' : 'border-amber-200/90',
    )}
  >
    <div
      className={cn(
        'grid size-12 place-items-center rounded-2xl border',
        tone === 'danger'
          ? 'border-red-200 bg-red-50 text-red-600'
          : 'border-amber-200 bg-amber-50 text-amber-600',
      )}
    >
      <Icon aria-hidden className="size-6" />
    </div>
    <p className="text-sm font-medium text-slate-700">{message}</p>
    {action}
  </div>
);

const StaffList = () => {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<StaffListParams>(DEFAULT_FILTERS);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [action, setAction] = useState<{ person: StaffListItem; kind: 'edit' | 'deactivate' } | null>(null);
  const list = useStaffList(filters);
  const branches = useStaffBranches();
  const creatableBranches = branches.data?.filter((branch) => branch.canCreateStaff === true) ?? [];
  const hasFilters = Boolean(filters.search || filters.branchId || filters.status);
  const hasCustomSort =
    filters.sortBy !== DEFAULT_FILTERS.sortBy || filters.sortDirection !== DEFAULT_FILTERS.sortDirection;

  const updateFilters = (changes: Partial<StaffListParams>) =>
    setFilters((current) => ({ ...current, ...changes, page: 1 }));

  const resetFilters = () => {
    setSearch('');
    setFilters(DEFAULT_FILTERS);
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateFilters({ search: search.trim() || undefined });
  };

  if (branches.isError && isForbidden(branches.error)) {
    return (
      <div className="py-6">
        <StaffAlertCard icon={ShieldAlert} tone="danger" message={t('staffManagement.forbidden')} />
      </div>
    );
  }
  if (list.isError && isForbidden(list.error)) {
    return (
      <div className="py-6">
        <StaffAlertCard
          icon={ShieldAlert}
          tone="danger"
          message={t('staffManagement.forbidden')}
          action={
            filters.branchId ? (
              <Button type="button" variant="outline" size="sm" className="h-10 rounded-xl" onClick={resetFilters}>
                {t('management.filters.reset')}
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="w-full space-y-5 py-4 sm:py-5">
      <PageHeader
        icon={Users}
        title={t('staffManagement.title')}
        description={t('staffManagement.description')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-10 rounded-xl px-3.5"
              onClick={() => void list.refetch()}
              disabled={list.isFetching}
            >
              <RefreshCw aria-hidden className={cn('size-4', list.isFetching && 'animate-spin')} />
              {t('staffManagement.refresh')}
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-10 rounded-xl px-4"
              disabled={branches.isFetching || branches.isError || creatableBranches.length === 0}
              onClick={() => setCreateOpen(true)}
            >
              <UserPlus aria-hidden className="size-4" />
              {t('staffManagement.add')}
            </Button>
          </div>
        }
      />

      {action && <StaffManageDialog {...action} branches={branches.data ?? []} onClose={() => setAction(null)} />}

      {branches.isSuccess && !branches.isFetching && creatableBranches.length === 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <p>{t(branches.data.length === 0 ? 'staffManagement.noOwnedBranches' : 'staffManagement.create.noPermission')}</p>
        </div>
      )}

      {createOpen && (
        <StaffCreateDialog branches={creatableBranches} open={createOpen} onOpenChange={setCreateOpen} />
      )}

      <FilterPanel onReset={hasFilters || hasCustomSort || search ? resetFilters : undefined}>
        <form onSubmit={submitSearch} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="staff-search"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              {t('staffManagement.search')}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <FilterSearchInput
                id="staff-search"
                value={search}
                onChange={setSearch}
                maxLength={100}
                placeholder={t('staffManagement.searchPlaceholder')}
                className="min-w-48 max-w-none flex-1"
              />
              <Button type="submit" size="sm" className="h-10 rounded-xl px-4">
                {t('staffManagement.search')}
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div>
              <StaffFilterSelect
                id="staff-branch"
                label={t('staffManagement.branch')}
                icon={Building2}
                value={filters.branchId ?? '__all__'}
                disabled={branches.isPending || branches.isError}
                onChange={(value) => updateFilters({ branchId: value === '__all__' ? undefined : value })}
                options={[
                  { value: '__all__', label: t('staffManagement.allBranches') },
                  ...(branches.data?.map((branch) => ({ value: branch.branchId, label: branch.branchName })) ?? []),
                ]}
              />
              {branches.isError && (
                <div role="alert" className="mt-1.5 flex items-center gap-2 text-xs font-medium text-red-700">
                  <span>{t('staffManagement.branchError')}</span>
                  <button
                    type="button"
                    className="font-semibold underline hover:text-red-800"
                    onClick={() => void branches.refetch()}
                  >
                    {t('staffManagement.retry')}
                  </button>
                </div>
              )}
            </div>

            <StaffFilterSelect
              id="staff-status"
              label={t('staffManagement.status')}
              icon={CircleDot}
              value={filters.status ?? '__all__'}
              onChange={(value) =>
                updateFilters({ status: value === '__all__' ? undefined : STATUSES.find((item) => item === value) })
              }
              options={[
                { value: '__all__', label: t('staffManagement.all') },
                ...STATUSES.map((status) => ({ value: status, label: t(`staffManagement.statusValues.${status}`) })),
              ]}
            />

            <StaffFilterSelect
              id="staff-sort"
              label={t('staffManagement.sortBy')}
              icon={ArrowUpDown}
              value={filters.sortBy ?? 'createdAt'}
              onChange={(value) =>
                updateFilters({ sortBy: SORT_FIELDS.find((field) => field === value) ?? 'createdAt' })
              }
              options={SORT_FIELDS.map((field) => ({ value: field, label: t(`staffManagement.sortFields.${field}`) }))}
            />

            <div className="grid gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {t('staffManagement.sortDirection')}
              </span>
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-xl px-3.5 text-sm font-medium text-slate-700"
                onClick={() =>
                  updateFilters({ sortDirection: filters.sortDirection === 'ASC' ? 'DESC' : 'ASC' })
                }
              >
                {filters.sortDirection === 'ASC' ? (
                  <ArrowUpNarrowWide aria-hidden className="size-4 text-brand-600" />
                ) : (
                  <ArrowDownWideNarrow aria-hidden className="size-4 text-slate-500" />
                )}
                {t(filters.sortDirection === 'ASC' ? 'staffManagement.ascending' : 'staffManagement.descending')}
              </Button>
            </div>
          </div>
        </form>
      </FilterPanel>

      {list.isFetching && (
        <p role="status" className="text-xs font-medium text-slate-500">
          {t(list.data ? 'staffManagement.refreshing' : 'staffManagement.loading')}
        </p>
      )}

      {list.isError && (
        <StaffAlertCard
          icon={AlertTriangle}
          tone="danger"
          message={t('staffManagement.loadError')}
          action={
            <Button type="button" variant="outline" size="sm" className="h-10 rounded-xl" onClick={() => void list.refetch()}>
              <RefreshCw aria-hidden className="size-4" />
              {t('staffManagement.retry')}
            </Button>
          }
        />
      )}

      {list.isPending && !list.isError && <TableSkeleton />}

      {list.data && (
        list.data.data.length === 0 && (filters.page ?? 1) === 1 ? (
          <ManagementEmptyState
            icon={<Users aria-hidden className="size-8" />}
            title={t(hasFilters ? 'staffManagement.noResults' : 'staffManagement.empty')}
            description={t(hasFilters ? 'staffManagement.noResultsDescription' : 'staffManagement.emptyDescription')}
            actions={
              hasFilters ? (
                <Button type="button" variant="outline" size="sm" className="h-10 rounded-xl" onClick={resetFilters}>
                  {t('management.filters.reset')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className={tableStyles.container}>
            {list.data.data.length > 0 ? (
              <StaffTable
                staff={list.data.data}
                canEdit={(person) =>
                  person.branches.length > 0 &&
                  person.branches.every((assignment) =>
                    branches.data?.some((branch) => branch.branchId === assignment.branchId && branch.canUpdateStaff),
                  )
                }
                canDeactivate={(person) =>
                  person.branches.length > 0 &&
                  person.branches.every((assignment) =>
                    branches.data?.some((branch) => branch.branchId === assignment.branchId && branch.canDeactivateStaff),
                  )
                }
                onEdit={(person) => setAction({ person, kind: 'edit' })}
                onDeactivate={(person) => setAction({ person, kind: 'deactivate' })}
              />
            ) : (
              <div className="space-y-3 p-8 text-center">
                <p className="text-sm font-medium text-slate-600">{t('staffManagement.outOfRange')}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 rounded-xl"
                  onClick={() => setFilters((current) => ({ ...current, page: 1 }))}
                >
                  {t('staffManagement.firstPage')}
                </Button>
              </div>
            )}
            {list.data.data.length > 0 && (
              <TablePagination
                {...list.data.metadata}
                itemsLabel={t('staffManagement.items')}
                onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
                onPageSizeChange={(pageSize) => setFilters((current) => ({ ...current, pageSize, page: 1 }))}
              />
            )}
          </div>
        )
      )}
    </div>
  );
};

const StaffManagementPage = () => {
  const { t } = useTranslation();
  const access = useStaffAccess();

  if (access.isFetching && !access.isFetchedAfterMount) return <RouteFallback />;
  if (access.isError && isForbidden(access.error)) {
    return (
      <div className="py-6">
        <StaffAlertCard icon={ShieldAlert} tone="danger" message={t('staffManagement.forbidden')} />
      </div>
    );
  }
  if (access.isError || !access.data) {
    return (
      <div className="py-6">
        <StaffAlertCard
          icon={AlertTriangle}
          tone="danger"
          message={t('staffManagement.accessError')}
          action={
            <Button type="button" variant="outline" size="sm" className="h-10 rounded-xl" onClick={() => void access.refetch()}>
              <RefreshCw aria-hidden className="size-4" />
              {t('staffManagement.retry')}
            </Button>
          }
        />
      </div>
    );
  }
  return <StaffList />;
};

export default StaffManagementPage;
