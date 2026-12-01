import type { ReactNode } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/app/router/paths';
import { StatusBadge, tableStyles } from '@/components/management';
import { Button } from '@/components/ui/button';
import { useLocaleFormatters } from '@/hooks/useLocaleFormatters';
import { cn } from '@/lib/utils';
import type { StaffListItem } from '../types/staff.types';

const columns = ['staffCode', 'staff', 'email', 'phoneNumber', 'assignments', 'lastLogin', 'status', 'created', 'actions'] as const;

const getInitial = (name: string) => (name.trim().charAt(0) || '?').toUpperCase();

export const StaffTable = ({ staff, onEdit, onDeactivate, canEdit, canDeactivate }: {
  staff: StaffListItem[];
  onEdit: (person: StaffListItem) => void;
  onDeactivate: (person: StaffListItem) => void;
  canEdit: (person: StaffListItem) => boolean;
  canDeactivate: (person: StaffListItem) => boolean;
}) => {
  const { t } = useTranslation();
  const { formatDate } = useLocaleFormatters();
  const labels = columns.map((column) => t(`staffManagement.columns.${column}`));

  const rows = staff.map((person) => {
    const codes = [...new Set(person.branches.map((branch) => branch.staffCode).filter(Boolean))];
    const codeText = codes.join(', ') || person.staffCode || '—';

    const staffLink = (
      <Link
        to={paths.staffDetail(encodeURIComponent(person.userId))}
        className="group/link inline-flex items-center gap-2.5 font-semibold text-slate-900 transition-colors hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200/80 transition-colors group-hover/link:bg-emerald-100">
          {getInitial(person.displayName)}
        </span>
        <span className="underline-offset-2 group-hover/link:underline">{person.displayName}</span>
      </Link>
    );

    const statusBadge = (
      <StatusBadge status={person.status === 'ACTIVE' ? 'active' : 'inactive'}>
        {t(`staffManagement.statusValues.${person.status}`)}
      </StatusBadge>
    );

    const actionButtons = (
      <div className="flex flex-wrap justify-end gap-1.5">
        {canEdit(person) && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-lg px-2.5 text-xs"
            onClick={() => onEdit(person)}
          >
            <Pencil aria-hidden className="size-3.5" />
            {t('staffManagement.manage.edit')}
          </Button>
        )}
        {canDeactivate(person) && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-lg px-2.5 text-xs text-rose-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:text-slate-400"
            disabled={person.status === 'INACTIVE'}
            onClick={() => onDeactivate(person)}
          >
            <Trash2 aria-hidden className="size-3.5" />
            {t('staffManagement.manage.delete')}
          </Button>
        )}
      </div>
    );

    const values: Record<(typeof columns)[number], ReactNode> = {
      staffCode: codeText === '—' ? (
        <span className="text-slate-400">—</span>
      ) : (
        <span className="inline-flex rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
          {codeText}
        </span>
      ),
      staff: staffLink,
      email: <span className="break-all text-slate-600">{person.email}</span>,
      phoneNumber: <span className="whitespace-nowrap tabular-nums text-slate-700">{person.phoneNumber || '—'}</span>,
      assignments: person.branches.length === 0 ? (
        <span className="text-slate-400">—</span>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {person.branches.map((branch) => (
            <li
              key={branch.branchId}
              className="inline-flex rounded-lg border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
            >
              {branch.branchName}
            </li>
          ))}
        </ul>
      ),
      lastLogin: <span className="whitespace-nowrap tabular-nums text-slate-600">{formatDate(person.lastLoginAt, { withTime: true })}</span>,
      status: statusBadge,
      created: <span className="whitespace-nowrap tabular-nums text-slate-600">{formatDate(person.createdAt)}</span>,
      actions: actionButtons,
    };

    return { id: person.userId, staffLink, statusBadge, codeText, actionButtons, values };
  });

  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full border-collapse text-left">
          <thead className={tableStyles.head}>
            <tr>
              {columns.map((column, index) => (
                <th
                  key={column}
                  scope="col"
                  className={cn(
                    tableStyles.th,
                    'text-xs font-semibold uppercase tracking-wider text-slate-500',
                    column === 'actions' && 'text-right',
                  )}
                >
                  {labels[index]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={tableStyles.body}>
            {rows.map(({ id, values }) => (
              <tr key={id} className={cn(tableStyles.row, 'even:bg-slate-50/40 hover:bg-emerald-50/40')}>
                {columns.map((column) =>
                  column === 'staff' ? (
                    <th key={column} scope="row" className={cn(tableStyles.td, 'font-semibold text-left')}>
                      {values[column]}
                    </th>
                  ) : (
                    <td key={column} className={cn(tableStyles.td, column === 'actions' && 'text-right')}>
                      {values[column]}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 lg:hidden">
        {rows.map(({ id, staffLink, statusBadge, actionButtons, values }) => (
          <li key={id} className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="min-w-0 space-y-1">
                {staffLink}
                <div>{values.staffCode}</div>
              </div>
              {statusBadge}
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm text-slate-700">
              {columns
                .filter((column) => column !== 'staff' && column !== 'staffCode' && column !== 'status' && column !== 'actions')
                .map((column) => {
                  const index = columns.indexOf(column);
                  return (
                    <div key={column} className={cn('min-w-0', (column === 'email' || column === 'assignments') && 'col-span-2')}>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {labels[index]}
                      </dt>
                      <dd className="mt-1">{values[column]}</dd>
                    </div>
                  );
                })}
            </dl>
            <div className="border-t border-slate-100 pt-2.5">{actionButtons}</div>
          </li>
        ))}
      </ul>
    </>
  );
};
