import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, CalendarDays, CalendarRange, LayoutGrid, Receipt, ShoppingBag } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { paths } from '@/app/router/paths';
import { BranchSelector } from '@/components/branches/BranchSelector';
import { businessStatisticsTitle } from '@/components/layout/management-navigation';
import { PageHeader } from '@/components/management';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PosDatePicker } from '../components/PosDatePicker';
import { PosWorkspaceTabs } from '../components/PosWorkspaceShell';
import { BusinessStatisticsContent } from '../components/BusinessStatisticsContent';
import { datePresets, formatDate, getPresetRange, statisticsApi, type DatePreset, type DateRange } from '../business-statistics';

const allBranches = 'all';
const localTimeZone = 'Asia/Bangkok';

const tabs = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutGrid },
  { id: 'bookings', label: 'Đặt sân', icon: CalendarDays },
  { id: 'sales', label: 'Bán hàng', icon: ShoppingBag },
  { id: 'expenses', label: 'Chi phí', icon: Receipt },
  { id: 'revenue', label: 'Doanh thu & lợi nhuận', icon: BarChart3 },
] as const;

export type StatisticsTab = (typeof tabs)[number]['id'];

const BusinessStatisticsPage = () => {
  const [params] = useSearchParams();
  const tab = tabs.find(({ id }) => id === params.get('tab'))?.id ?? 'overview';
  const [choice, setChoice] = useState('');
  const [preset, setPreset] = useState<DatePreset>('month');
  const [applied, setApplied] = useState<DateRange | null>(null);
  const [draft, setDraft] = useState<DateRange>({ from: '', to: '' });
  const [rangeError, setRangeError] = useState('');
  const branches = useQuery({ queryKey: ['business-statistics', 'branches'], queryFn: statisticsApi.branches });
  const available = branches.data ?? [];
  const owned = available.filter((branch) => branch.isOwner);
  const canSeeAll = owned.length > 0;
  const selectedBranch = available.find((branch) => branch.id === choice);
  const selected = selectedBranch?.id ?? (canSeeAll ? allBranches : available[0]?.id ?? '');
  const selectedDetails = available.find((branch) => branch.id === selected);
  const range = (preset === 'custom' && applied) || getPresetRange(
    preset === 'custom' ? 'month' : preset, selectedDetails?.timeZone ?? localTimeZone,
  );
  const report = useQuery({
    refetchOnMount: 'always',
    queryKey: ['business-statistics', 'report', selected, range.from, range.to],
    queryFn: () => statisticsApi.report(selected === allBranches ? undefined : selected, range),
    enabled: !!selected,
  });

  const selectPreset = (value: DatePreset) => {
    if (value === 'custom' && preset !== 'custom') {
      setDraft(range);
      setApplied(range);
    }
    setRangeError('');
    setPreset(value);
  };

  const showSavedExpense = (date: string) => {
    if (date >= range.from && date <= range.to) return;
    const expenseDay = { from: date, to: date };
    setDraft(expenseDay);
    setApplied(expenseDay);
    setRangeError('');
    setPreset('custom');
  };

  const applyRange = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const days = (Date.parse(draft.to) - Date.parse(draft.from)) / 86_400_000;
    if (!Number.isFinite(days) || days < 0 || days > 365) {
      setRangeError('Chọn khoảng thời gian hợp lệ và tối đa 366 ngày.');
      return;
    }
    setRangeError('');
    setApplied(draft);
  };

  return (
    <div className="pos-workspace min-w-0 space-y-4 py-4 sm:py-5">
      <PageHeader title={businessStatisticsTitle} icon={BarChart3}
        description="Theo dõi đặt sân, bán hàng, chi phí và lợi nhuận theo chi nhánh."
        actions={<div className="w-full sm:max-w-80">
          <p className="mb-1.5 text-sm font-semibold text-slate-700">{canSeeAll ? 'Chi nhánh' : 'Chi nhánh đang quản lý'}</p>
          <BranchSelector
            aria-label="Chi nhánh thống kê"
            className="rounded-xl"
            branches={canSeeAll ? [{ id: allBranches, name: 'Tất cả chi nhánh' }, ...available] : available}
            value={selected}
            onChange={setChoice}
            disabled={!canSeeAll && available.length <= 1}
            isLoading={branches.isPending}
            isError={branches.isError}
            onRetry={() => void branches.refetch()}
          />
        </div>}
      />

      <PosWorkspaceTabs
        ariaLabel={businessStatisticsTitle}
        tabs={tabs.map((item) => ({ ...item, active: tab === item.id, to: `${paths.posDashboard}?tab=${item.id}` }))}
        stretch
      />

      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80">
              <CalendarRange aria-hidden className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">Khoảng thời gian</h2>
              <p className="mt-0.5 text-sm font-medium tabular-nums text-slate-500">
                {formatDate(range.from)} – {formatDate(range.to)}
              </p>
            </div>
          </div>
          <div
            role="group"
            aria-label="Chọn nhanh khoảng thời gian"
            className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200/90 bg-slate-50/80 p-1"
          >
            {(Object.entries(datePresets) as Array<[DatePreset, string]>).map(([id, label]) => {
              const active = preset === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectPreset(id)}
                  className={cn(
                    'min-h-8 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                    active
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        {preset === 'custom' && (
          <form onSubmit={applyRange} className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Từ ngày</span>
              <PosDatePicker
                ariaLabel="Từ ngày"
                align="left"
                value={draft.from}
                maxDate={draft.to || undefined}
                onChange={(value) => {
                  setDraft((prev) => ({ ...prev, from: value }));
                  setRangeError('');
                }}
                className="w-44"
              />
            </div>
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Đến ngày</span>
              <PosDatePicker
                ariaLabel="Đến ngày"
                align="left"
                value={draft.to}
                minDate={draft.from || undefined}
                onChange={(value) => {
                  setDraft((prev) => ({ ...prev, to: value }));
                  setRangeError('');
                }}
                className="w-44"
              />
            </div>
            <Button type="submit" className="h-10 rounded-xl px-4">Áp dụng</Button>
            {rangeError && <p role="alert" className="w-full text-sm font-medium text-red-700">{rangeError}</p>}
          </form>
        )}
      </section>

      {selected && report.isPending && <p role="status" className="p-6 text-center text-slate-600">Đang tải thống kê…</p>}
      {report.isError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
          Không tải được dữ liệu thống kê.
          <Button variant="outline" onClick={() => void report.refetch()}>Thử lại</Button>
        </div>
      )}
      {branches.isSuccess && !selected && <p className="p-6 text-center text-slate-600">Bạn chưa có chi nhánh được cấp quyền xem thống kê.</p>}
      {report.data && !report.isError && (
        <BusinessStatisticsContent
          key={`${tab}:${selected}:${range.from}:${range.to}`}
          data={report.data}
          range={range}
          tab={tab}
          branches={selected === allBranches ? owned : selectedDetails ? [selectedDetails] : []}
          scopeLabel={selectedDetails?.name ?? 'Tất cả chi nhánh'}
          branchId={selectedDetails?.id}
          compareBranches={selected === allBranches}
          onExpenseSaved={showSavedExpense}
        />
      )}
    </div>
  );
};

export default BusinessStatisticsPage;
