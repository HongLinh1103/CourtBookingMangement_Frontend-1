import { useRef, useState } from 'react';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { ApiErrorShape } from '@/types/api';
import { useCreateStaff } from '../hooks/useStaffManagement';
import type { CreateStaffResponse, StaffOwnedBranch } from '../types/staff.types';

const schema = z.object({
  displayName: z.string().trim().min(2, 'staffManagement.create.validation.name').max(100, 'staffManagement.create.validation.name'),
  email: z.string().trim().email('staffManagement.create.validation.email').max(100, 'staffManagement.create.validation.email'),
  phoneNumber: z.string().trim().min(1, 'staffManagement.create.validation.phone').max(20, 'staffManagement.create.validation.phone'),
  password: z.string().min(8, 'staffManagement.create.validation.password')
    .refine((value) => value.trim().length > 0 && new TextEncoder().encode(value).length <= 72, 'staffManagement.create.validation.password'),
  employmentStartDate: z.string(),
  notes: z.string().max(1000, 'staffManagement.create.validation.notes'),
  branchIds: z.array(z.string().uuid()).min(1, 'staffManagement.create.validation.branches'),
});

type FormValues = z.infer<typeof schema>;
type TextField = Exclude<keyof FormValues, 'branchIds' | 'notes' | 'employmentStartDate'>;

const fields: { name: TextField; type: string; required?: boolean; maxLength?: number }[] = [
  { name: 'displayName', type: 'text', required: true, maxLength: 100 },
  { name: 'email', type: 'email', required: true, maxLength: 100 },
  { name: 'phoneNumber', type: 'tel', required: true, maxLength: 20 },
  { name: 'password', type: 'text', required: true, maxLength: 72 },
];

const inputClass =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20';

interface Props {
  branches: StaffOwnedBranch[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const StaffCreateDialog = ({ branches, open, onOpenChange }: Props) => {
  const { t } = useTranslation();
  const create = useCreateStaff();
  const submitting = useRef(false);
  const [result, setResult] = useState<CreateStaffResponse | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [validationDetail, setValidationDetail] = useState('');
  const { control, register, handleSubmit, setError, clearErrors, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { displayName: '', email: '', phoneNumber: '', password: '12345678', employmentStartDate: '', notes: '', branchIds: [] },
  });

  const submit = async (values: FormValues) => {
    if (submitting.current || uncertain) return;
    clearErrors('root');
    setValidationDetail('');
    if (values.branchIds.some((id) => !branches.some((branch) => branch.branchId === id))) {
      setError('branchIds', { message: 'staffManagement.create.validation.branchesChanged' });
      return;
    }
    submitting.current = true;
    try {
      const response = await create.mutateAsync({
        ...values,
        employmentStartDate: values.employmentStartDate || null,
        notes: values.notes.trim() || null,
      });
      setResult(response);
    } catch (error) {
      const apiError = typeof error === 'object' && error !== null ? error as Partial<ApiErrorShape> : {};
      if (apiError.code === 'STAFF_CODE_ALREADY_USED') {
        setError('root', { message: 'staffManagement.create.conflictCode' });
      } else if (apiError.code === 'STAFF_ALREADY_EXISTS') {
        setError('email', { message: 'staffManagement.create.conflictContact' }, { shouldFocus: true });
        setError('phoneNumber', { message: 'staffManagement.create.conflictContact' });
      } else if (apiError.status === 403 || apiError.code === 'STAFF_BRANCH_ACCESS_DENIED') {
        setError('root', { message: 'staffManagement.create.forbidden' });
      } else if (apiError.code === 'STAFF_ROLE_NOT_CONFIGURED') {
        setError('root', { message: 'staffManagement.create.roleNotConfigured' });
      } else if (apiError.status === 400 || apiError.code === 'STAFF_INVALID_REQUEST') {
        setError('root', { message: 'staffManagement.create.invalid' });
        if (apiError.code === 'STAFF_INVALID_REQUEST' && typeof apiError.message === 'string') {
          setValidationDetail(apiError.message);
        }
      } else {
        setUncertain(true);
        setError('root', { message: 'staffManagement.create.unknownOutcome' });
      }
    } finally {
      submitting.current = false;
    }
  };

  const changeOpen = (next: boolean) => {
    if (!submitting.current) onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl" closeDisabled={create.isPending}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => { if (submitting.current) event.preventDefault(); }}>
        <DialogHeader>
          <div className="mb-2 grid size-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80">
            <UserPlus aria-hidden className="size-5" />
          </div>
          <DialogTitle>{t('staffManagement.create.title')}</DialogTitle>
          <DialogDescription>{t('staffManagement.create.explanation')}</DialogDescription>
        </DialogHeader>
        {result ? (
          <div className="space-y-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4" role="status">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-emerald-600" />
              <div className="space-y-1">
                <p className="font-semibold text-emerald-800">{t('staffManagement.create.created')}</p>
                {result.staffCode && (
                  <p className="text-sm text-emerald-700">{t('staffManagement.create.assignedCode', { code: result.staffCode })}</p>
                )}
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="button" className="h-10 rounded-xl px-4" onClick={() => changeOpen(false)}>
                {t('staffManagement.create.done')}
              </Button>
            </div>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit(submit)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.map(({ name, type, required, maxLength }) => (
                <div key={name} className="space-y-1.5">
                  <label htmlFor={`staff-create-${name}`} className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t(`staffManagement.create.fields.${name}`)}{required && ' *'}
                  </label>
                  <input id={`staff-create-${name}`} type={type} maxLength={maxLength} required={required}
                    aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `staff-create-${name}-error` : undefined}
                    className={inputClass} autoComplete={name === 'password' ? 'new-password' : undefined} {...register(name)} />
                  {errors[name]?.message && <p id={`staff-create-${name}-error`} className="text-xs font-medium text-red-700">{t(errors[name].message)}</p>}
                </div>
              ))}
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('staffManagement.create.fields.employmentStartDate')}
                </span>
                <Controller
                  control={control}
                  name="employmentStartDate"
                  render={({ field }) => (
                    <DatePicker
                      ariaLabel={t('staffManagement.create.fields.employmentStartDate')}
                      align="left"
                      value={field.value ?? ''}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="staff-create-code" className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('staffManagement.create.fields.staffCode')}
                </label>
                <input id="staff-create-code" readOnly value={t('staffManagement.create.generatedCode')} className={`${inputClass} cursor-default bg-slate-50 text-slate-500`} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="staff-create-notes" className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('staffManagement.create.fields.notes')}
                </label>
                <textarea id="staff-create-notes" maxLength={1000} rows={3} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  aria-invalid={Boolean(errors.notes)} aria-describedby={errors.notes ? 'staff-create-notes-error' : undefined} {...register('notes')} />
                {errors.notes?.message && <p id={`staff-create-notes-error`} className="text-xs font-medium text-red-700">{t(errors.notes.message)}</p>}
              </div>
            </div>
            <fieldset aria-describedby={errors.branchIds ? 'staff-create-branches-error' : undefined} className="space-y-2">
              <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('staffManagement.create.fields.branches')} *</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {branches.map((branch) => (
                  <label key={branch.branchId} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 transition-colors hover:border-brand-200 has-[:checked]:border-brand-500 has-[:checked]:bg-emerald-50/60">
                    <input type="checkbox" value={branch.branchId} className="size-4 accent-emerald-600" {...register('branchIds')} />
                    <span className="text-sm font-medium text-slate-800">{branch.branchName}</span>
                  </label>
                ))}
              </div>
              {errors.branchIds?.message && <p id="staff-create-branches-error" className="text-xs font-medium text-red-700">{t(errors.branchIds.message)}</p>}
            </fieldset>
            {errors.root?.message && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <p>{t(errors.root.message)}</p>
                {validationDetail && <p className="mt-1">{validationDetail}</p>}
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              <Button type="button" variant="outline" className="h-10 rounded-xl px-4" disabled={create.isPending} onClick={() => changeOpen(false)}>
                {t(uncertain ? 'staffManagement.create.done' : 'staffManagement.create.cancel')}
              </Button>
              <Button type="submit" className="h-10 rounded-xl px-4" loading={create.isPending} disabled={create.isPending || uncertain || branches.length === 0}>
                {t(create.isPending ? 'staffManagement.create.submitting' : 'staffManagement.create.submit')}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
