import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserCog, UserX } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/lib/toast';
import { deactivateStaff, updateStaff } from '../api/staff-management.api';
import { STAFF_MANAGEMENT_QUERY_KEYS } from '../api/staff-management.query';
import { useStaffDetail } from '../hooks/useStaffManagement';
import type { StaffListItem, StaffOwnedBranch, UpdateStaffRequest } from '../types/staff.types';

const inputClass =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400';

interface Props {
  person: StaffListItem;
  kind: 'edit' | 'deactivate';
  branches: StaffOwnedBranch[];
  onClose: () => void;
}

export function StaffManageDialog(props: Props) {
  const { t } = useTranslation();
  const { person, kind, onClose } = props;
  const detail = useStaffDetail(kind === 'edit' ? person.userId : '');
  if (kind === 'deactivate') return <StaffManageForm {...props} />;
  if (detail.isFetchedAfterMount && detail.data) {
    return <StaffManageForm {...props} person={{ ...person, ...detail.data }} />;
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('staffManagement.manage.editTitle')}</DialogTitle>
          <DialogDescription>{t(detail.isError ? 'staffManagement.loadError' : 'staffManagement.loading')}</DialogDescription>
        </DialogHeader>
        {detail.isError && <Button type="button" onClick={() => void detail.refetch()}>{t('staffManagement.retry')}</Button>}
      </DialogContent>
    </Dialog>
  );
}

function StaffManageForm({ person, kind, branches, onClose }: Props) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const editing = kind === 'edit';
  const firstAssignment = person.branches[0];
  const save = useMutation({
    mutationFn: (values: UpdateStaffRequest) => editing
      ? updateStaff(person.userId, { ...values, employmentStartDate: values.employmentStartDate || null })
      : deactivateStaff(person.userId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: STAFF_MANAGEMENT_QUERY_KEYS.all });
      toast.success(t(editing ? 'staffManagement.manage.editSuccess' : 'staffManagement.manage.deactivateSuccess'));
      onClose();
    },
    retry: false,
  });
  const { control, register, handleSubmit, formState: { errors } } = useForm<UpdateStaffRequest>({
    defaultValues: {
      displayName: person.displayName,
      phoneNumber: person.phoneNumber ?? '',
      branchIds: person.branches.map((branch) => branch.branchId),
      employmentStartDate: firstAssignment?.employmentStartDate ?? '',
      notes: firstAssignment?.notes ?? '',
      activate: false,
    },
  });
  const submit = handleSubmit((values) => {
    if (!save.isPending) save.mutate(values);
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent closeDisabled={save.isPending} className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <DialogHeader>
          <div className={editing
            ? 'mb-2 grid size-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
            : 'mb-2 grid size-11 place-items-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/80'}>
            {editing ? <UserCog aria-hidden className="size-5" /> : <UserX aria-hidden className="size-5" />}
          </div>
          <DialogTitle>{t(editing ? 'staffManagement.manage.editTitle' : 'staffManagement.manage.deactivateTitle')}</DialogTitle>
          <DialogDescription>
            {t(editing ? 'staffManagement.manage.editDescription' : 'staffManagement.manage.deactivateDescription')}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          {editing ? (
            <fieldset disabled={save.isPending} className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm">
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{t('staffManagement.create.fields.displayName')} *</span>
                <input className={inputClass} required minLength={2} maxLength={100}
                  {...register('displayName', { validate: (value) => value.trim().length >= 2 })} />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{t('staffManagement.create.fields.phoneNumber')} *</span>
                <input type="tel" className={inputClass} required maxLength={20}
                  {...register('phoneNumber', { validate: (value) => Boolean(value.trim()) })} />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{t('staffManagement.create.fields.email')}</span>
                <input className={inputClass + ' cursor-default bg-slate-50 text-slate-500'} value={person.email} readOnly />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{t('staffManagement.create.fields.staffCode')}</span>
                <input className={inputClass + ' cursor-default bg-slate-50 text-slate-500'} value={person.staffCode ?? '—'} readOnly />
              </label>
              <div className="space-y-1.5 text-sm">
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{t('staffManagement.create.fields.employmentStartDate')}</span>
                <Controller
                  control={control}
                  name="employmentStartDate"
                  render={({ field }) => (
                    <DatePicker
                      ariaLabel={t('staffManagement.create.fields.employmentStartDate')}
                      align="left"
                      disabled={save.isPending}
                      value={field.value ?? ''}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>
              <label className="space-y-1.5 text-sm sm:col-span-2">
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{t('staffManagement.create.fields.notes')}</span>
                <textarea className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-slate-50" rows={3} maxLength={1000} {...register('notes')} />
              </label>
              {(person.activationStatus === 'INACTIVE' || person.status === 'ACTIVE') && (
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-800 sm:col-span-2">
                  {person.status === 'ACTIVE' ? (
                    <input type="checkbox" className="size-4 accent-emerald-600" checked disabled />
                  ) : (
                    <input type="checkbox" className="size-4 accent-emerald-600" {...register('activate')} />
                  )}
                  {t('staffManagement.statusValues.ACTIVE')}
                </label>
              )}
              <fieldset className="space-y-2 sm:col-span-2">
                <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('staffManagement.create.fields.branches')} *</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {branches.filter((branch) => branch.canUpdateStaff).map((branch) => (
                    <label key={branch.branchId} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-800 transition-colors hover:border-brand-200 has-[:checked]:border-brand-500 has-[:checked]:bg-emerald-50/60">
                      <input type="checkbox" value={branch.branchId} className="size-4 accent-emerald-600"
                        {...register('branchIds', { validate: (ids) => ids.length > 0 })} />
                      {branch.branchName}
                    </label>
                  ))}
                </div>
              </fieldset>
              {Object.keys(errors).length > 0 && <p role="alert" className="text-sm font-medium text-red-700 sm:col-span-2">{t('staffManagement.create.invalid')}</p>}
            </fieldset>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">{person.displayName}{person.staffCode ? ` · ${person.staffCode}` : ''}</p>
              <p className="mt-1 break-all">{person.email}</p>
              {person.phoneNumber && <p className="mt-0.5 tabular-nums">{person.phoneNumber}</p>}
            </div>
          )}
          {save.isError && <p role="alert" className="text-sm font-medium text-red-700">{t('staffManagement.manage.failed')}</p>}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" className="h-10 rounded-xl px-4" disabled={save.isPending} onClick={onClose}>{t('staffManagement.create.cancel')}</Button>
            <Button type="submit" className="h-10 rounded-xl px-4" variant={editing ? 'primary' : 'danger'} loading={save.isPending} disabled={save.isPending}>
              {t(editing ? 'staffManagement.manage.save' : 'staffManagement.manage.confirm')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
