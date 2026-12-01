import type { ReactNode } from 'react';
import { Inbox, type LucideIcon } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

const panel = 'min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5';
const selectTriggerClass =
  'group h-10 w-full cursor-pointer rounded-xl border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 shadow-none transition-all hover:border-slate-300 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:ring-offset-0 data-[state=open]:border-brand-600 data-[state=open]:ring-2 data-[state=open]:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400';

type Metric = [label: string, value: ReactNode];

export interface StatisticsSelectOption {
  value: string;
  label: string;
}

export const StatisticsSelect = ({
  label,
  ariaLabel,
  value,
  onChange,
  options,
  icon: Icon,
  disabled = false,
  className,
}: {
  label?: string;
  ariaLabel?: string;
  value: string;
  onChange: (value: string) => void;
  options: StatisticsSelectOption[];
  icon?: LucideIcon;
  disabled?: boolean;
  className?: string;
}) => (
  <div className={cn('grid gap-1.5', className)}>
    {label && <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>}
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger aria-label={ariaLabel ?? label} className={selectTriggerClass}>
        <div className="flex min-w-0 items-center gap-2">
          {Icon && (
            <Icon
              aria-hidden
              className="size-4 shrink-0 text-slate-400 transition-colors group-hover:text-slate-500 group-data-[state=open]:text-brand-600"
            />
          )}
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

export const StatisticsPanel = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
  <section className={panel}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

export const StatisticsMetrics = ({ items }: { items: Metric[] }) => (
  <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {items.map(([label, value]) => (
      <div key={label} className={`${panel} transition-colors hover:border-slate-300/80`}>
        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
        <dd className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-slate-900">{value}</dd>
      </div>
    ))}
  </dl>
);

export type StatisticsColumnAlign = 'left' | 'right' | 'center';

export interface StatisticsTableColumn {
  label: string;
  align?: StatisticsColumnAlign;
  numeric?: boolean;
}

const rightAlignedLabels = new Set([
  'Tổng lượt đặt',
  'Lượt đặt',
  'Tổng giờ đặt',
  'Giờ có thể hoạt động',
  'Tỷ lệ sử dụng',
  'Số lượng',
  'Số lượng bán',
  'Đơn giá',
  'Đặt sân',
  'Bán hàng',
  'Doanh thu',
  'Doanh thu đặt sân',
  'Doanh thu bán hàng',
  'Tổng doanh thu',
  'Tổng tiền',
  'Thành tiền',
  'Số tiền',
  'Giá trị',
  'Giá vốn',
  'Chi phí vận hành',
  'Tổng chi phí',
  'Lợi nhuận',
  'Biên lợi nhuận',
]);

const resolveColumn = (column: string | StatisticsTableColumn) => {
  if (typeof column !== 'string') {
    return {
      label: column.label,
      align: column.align ?? (column.numeric ? 'right' : 'left'),
      isMetric: Boolean(column.numeric ?? column.align === 'right'),
      isAction: column.label === 'Thao tác',
    };
  }
  const isAction = column === 'Thao tác';
  const isMetric = rightAlignedLabels.has(column);
  return {
    label: column,
    align: (isAction || isMetric ? 'right' : 'left') as StatisticsColumnAlign,
    isMetric,
    isAction,
  };
};

const alignClassMap: Record<StatisticsColumnAlign, string> = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

const TableEmptyNotice = ({ message }: { message: string }) => (
  <div className="flex flex-col items-center justify-center gap-2.5 text-center">
    <span className="grid size-10 place-items-center rounded-xl border border-slate-200/80 bg-white text-slate-400 shadow-2xs">
      <Inbox aria-hidden className="size-5" />
    </span>
    <p className="text-sm font-medium text-slate-500">{message}</p>
  </div>
);

export const StatisticsTable = ({
  columns,
  rows,
  showEmptyTable = false,
  empty = 'Chưa có dữ liệu trong khoảng thời gian này.',
}: {
  columns: Array<string | StatisticsTableColumn>;
  rows: Array<{ key: string; cells: ReactNode[] }>;
  empty?: string;
  showEmptyTable?: boolean;
}) => {
  const resolvedColumns = columns.map(resolveColumn);

  if (rows.length === 0 && !showEmptyTable) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-8">
        <TableEmptyNotice message={empty} />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs">
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-slate-200/90 bg-slate-50/95">
            <tr>
              {resolvedColumns.map((column) => (
                <th
                  key={column.label}
                  scope="col"
                  className={cn(
                    'whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500',
                    alignClassMap[column.align],
                  )}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={resolvedColumns.length} className="px-4 py-10">
                  <TableEmptyNotice message={empty} />
                </td>
              </tr>
            ) : (
              rows.map(({ key, cells }) => (
                <tr
                  key={key}
                  className="transition-colors duration-150 even:bg-slate-50/40 hover:bg-emerald-50/40"
                >
                  {cells.map((cell, index) => {
                    const col = resolvedColumns[index];
                    return (
                      <td
                        key={col?.label ?? index}
                        className={cn(
                          'px-4 py-3.5 align-middle',
                          col && alignClassMap[col.align],
                          (col?.isMetric || col?.isAction) && 'whitespace-nowrap',
                          col?.isMetric && 'font-semibold tabular-nums text-slate-900',
                          index === 0 && !col?.isMetric && 'whitespace-nowrap font-medium text-slate-900',
                        )}
                      >
                        {cell}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
