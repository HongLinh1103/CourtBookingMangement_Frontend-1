import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { Building2, FolderKanban, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PosDatePicker } from './PosDatePicker';
import { StatisticsMetrics, StatisticsPanel, StatisticsSelect, StatisticsTable } from './BusinessStatisticsLayout';
import {
  expenseCategories, formatDate, formatMoney, getPresetRange, statisticsApi, sum,
  type BusinessExpense, type DateRange, type ExpenseCategory, type StatisticsBranch,
} from '../business-statistics';

const inputClass =
  'mt-1.5 block h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400';
const textareaClass =
  'mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400';
type ExpenseAction = { mode: 'create' } | { mode: 'view' | 'edit' | 'delete'; expense: BusinessExpense };

export const ExpensePanel = ({ expenses, branches, range, onExpenseSaved }: {
  expenses: BusinessExpense[]; branches: StatisticsBranch[]; range: DateRange; onExpenseSaved: (date: string) => void;
}) => {
  const [action, setAction] = useState<ExpenseAction | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const visibleExpenses = expenses.filter((expense) => !categoryFilter || expense.category === categoryFilter);
  const names = new Map(branches.map(({ id, name }) => [id, name]));
  const operating = sum(expenses, (expense) => expense.amount);
  const payroll = sum(expenses, (expense) => expense.category === 'payroll' ? expense.amount : 0);
  const utilities = sum(expenses, (expense) => ['electricity', 'water'].includes(expense.category) ? expense.amount : 0);
  return <>
    <StatisticsMetrics items={[
      ['Tổng chi phí', formatMoney(operating)], ['Chi phí nhân sự', formatMoney(payroll)],
      ['Chi phí điện, nước', formatMoney(utilities)], ['Chi phí khác', formatMoney(operating - payroll - utilities)],
    ]} />
    <StatisticsPanel title="Chi phí vận hành" action={
      <Button className="rounded-xl" onClick={() => setAction({ mode: 'create' })}><Plus className="size-4" aria-hidden /> Thêm chi phí</Button>
    }>
      <StatisticsSelect
        label="Loại chi phí"
        ariaLabel="Lọc loại chi phí"
        icon={FolderKanban}
        value={categoryFilter || '__all__'}
        onChange={(value) => setCategoryFilter(value === '__all__' ? '' : value)}
        options={[
          { value: '__all__', label: 'Tất cả loại chi phí' },
          ...Object.entries(expenseCategories).map(([id, label]) => ({ value: id, label })),
        ]}
        className="mb-4 max-w-xs"
      />
      <StatisticsTable showEmptyTable empty="Không có khoản chi phù hợp." columns={['Ngày phát sinh', 'Chi nhánh', 'Loại chi phí', 'Số tiền', 'Nội dung', 'Ghi chú', 'Thao tác']}
        rows={visibleExpenses.map((expense) => ({ key: expense.id, cells: [
          formatDate(expense.date), names.get(expense.branchId) ?? '—', expenseCategories[expense.category],
          formatMoney(expense.amount), expense.title, expense.notes || '—',
          <div className="flex justify-end gap-1.5">
            <Button variant="outline" size="sm" className="rounded-lg" onClick={() => setAction({ mode: 'view', expense })}>Xem</Button>
            <Button variant="outline" size="sm" className="rounded-lg" onClick={() => setAction({ mode: 'edit', expense })}>Sửa</Button>
            <Button variant="outline" size="sm" className="rounded-lg" onClick={() => setAction({ mode: 'delete', expense })}>Xóa</Button>
          </div>,
        ] }))} />
    </StatisticsPanel>
    {action && <ExpenseDialog action={action} branches={branches} range={range} onExpenseSaved={onExpenseSaved} onClose={() => setAction(null)} />}
  </>;
};

const ExpenseDialog = ({ action, branches, range, onExpenseSaved, onClose }: {
  action: ExpenseAction; branches: StatisticsBranch[]; range: DateRange; onExpenseSaved: (date: string) => void; onClose: () => void;
}) => {
  const current = 'expense' in action ? action.expense : undefined;
  const initialBranch = branches[0];
  const today = getPresetRange('today', initialBranch?.timeZone ?? 'Asia/Bangkok').from;
  const [date, setDate] = useState(current?.date ?? (today < range.from ? range.from : today > range.to ? range.to : today));
  const [branchId, setBranchId] = useState(current?.branchId ?? initialBranch?.id ?? '');
  const [category, setCategory] = useState<ExpenseCategory>(current?.category ?? 'electricity');
  const [title, setTitle] = useState(current?.title ?? '');
  const [amount, setAmount] = useState(current ? String(current.amount) : '');
  const [notes, setNotes] = useState(current?.notes ?? '');
  const cache = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => action.mode === 'delete'
      ? statisticsApi.deleteExpense(action.expense.id)
      : statisticsApi.saveExpense(current?.id, { branchId, date, category, title: title.trim(), amount: Number(amount), notes: notes.trim() || null }),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ['business-statistics', 'report'] });
      toast.success(action.mode === 'delete' ? 'Đã xóa khoản chi.' : 'Đã lưu khoản chi.');
      if (action.mode !== 'delete') onExpenseSaved(date);
      onClose();
    },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!mutation.isPending && (action.mode === 'delete' || title.trim())) mutation.mutate();
  };
  const readOnly = action.mode === 'view';
  const fieldsDisabled = mutation.isPending || readOnly;
  const labels = { create: 'Thêm chi phí', view: 'Chi tiết chi phí', edit: 'Sửa chi phí', delete: 'Xóa chi phí' };

  return <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
    <DialogContent className="max-h-[90vh] w-[96vw] max-w-xl overflow-y-auto" closeDisabled={mutation.isPending}>
      <DialogHeader>
        <DialogTitle>{labels[action.mode]}</DialogTitle>
        <DialogDescription>{action.mode === 'delete'
          ? 'Xóa khoản chi “' + action.expense.title + '” khỏi báo cáo kinh doanh?'
          : 'Chi phí vận hành được ghi nhận theo ngày phát sinh và chi nhánh.'}</DialogDescription>
      </DialogHeader>
      <form className="space-y-4" onSubmit={submit}>
        {action.mode !== 'delete' && <fieldset disabled={fieldsDisabled}
          className="grid gap-3.5 text-sm font-medium text-slate-700 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ngày phát sinh</span>
            <PosDatePicker
              ariaLabel="Ngày phát sinh"
              align="left"
              value={date}
              minDate="0001-01-02"
              maxDate="9998-12-31"
              disabled={fieldsDisabled}
              onChange={setDate}
            />
          </div>
          <StatisticsSelect
            label="Chi nhánh"
            icon={Building2}
            value={branchId || '__none__'}
            onChange={(value) => setBranchId(value === '__none__' ? '' : value)}
            disabled={fieldsDisabled || branches.length === 0}
            options={branches.length > 0
              ? branches.map((branch) => ({ value: branch.id, label: branch.name }))
              : [{ value: '__none__', label: 'Chưa có chi nhánh' }]}
          />
          <StatisticsSelect
            label="Loại chi phí"
            icon={FolderKanban}
            value={category}
            onChange={(value) => setCategory(value as ExpenseCategory)}
            disabled={fieldsDisabled}
            options={Object.entries(expenseCategories).map(([id, label]) => ({ value: id, label }))}
          />
          <label className="grid gap-0.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Số tiền (VND)</span>
            <input className={inputClass} type="number" min="0.01" max="999999999999.99" step="0.01" required
              value={amount} onChange={(event) => setAmount(event.target.value)} />
          </label>
          <label className="grid gap-0.5 sm:col-span-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nội dung</span>
            <input className={inputClass} required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="grid gap-0.5 sm:col-span-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ghi chú</span>
            <textarea className={textareaClass} maxLength={1000} rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
        </fieldset>}
        {mutation.isError && <p role="alert" className="text-sm text-red-700">
          {action.mode === 'delete' ? 'Không xóa được khoản chi.' : 'Không lưu được khoản chi. Hãy kiểm tra dữ liệu và quyền truy cập chi nhánh.'}
        </p>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" className="rounded-xl" disabled={mutation.isPending} onClick={onClose}>{readOnly ? 'Đóng' : 'Hủy'}</Button>
          {!readOnly && <Button type="submit" className="rounded-xl" variant={action.mode === 'delete' ? 'danger' : 'primary'}
            disabled={mutation.isPending || (action.mode !== 'delete' && (!title.trim() || !branchId))}>
            {mutation.isPending ? 'Đang xử lý…' : action.mode === 'delete' ? 'Xóa chi phí' : 'Lưu chi phí'}
          </Button>}
        </div>
      </form>
    </DialogContent>
  </Dialog>;
};

