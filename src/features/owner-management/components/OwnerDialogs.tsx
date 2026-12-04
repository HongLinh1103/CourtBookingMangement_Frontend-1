import { accountEmailPattern, accountNamePattern, accountPhonePattern, accountTaxPattern } from '@/lib/account-validation';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/lib/toast';
import { useLocaleFormatters } from '@/hooks/useLocaleFormatters';
import { createOwner, deleteOwner, getOwner, updateOwner } from '../api/owner.api';
import { OWNER_QUERY_KEYS } from '../api/owner.query';
import type {
  CreateOwnerRequest,
  Owner,
  UpdateOwnerRequest,
} from '../types/owner.types';

interface OwnerDialogProps {
  owner: Owner;
  onClose: () => void;
}

interface OwnerFormDialogProps {
  owner: Owner | null;
  onClose: () => void;
}

type OwnerFormField = 'fullName' | 'email' | 'phoneNumber' | 'initialPassword' | 'businessName' | 'taxId';
type OwnerFormErrors = Partial<Record<OwnerFormField, string>>;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const getMutationError = (error: unknown) => {
  if (!isRecord(error)) return { message: '', fields: {} };

  const message = typeof error.message === 'string' ? error.message : '';
  const rawFields = isRecord(error.fields) ? error.fields : {};
  const fields: OwnerFormErrors = {};

  for (const [key, value] of Object.entries(rawFields)) {
    if (typeof value !== 'string') continue;
    const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
    if (normalizedKey === 'fullname') fields.fullName = value;
    if (normalizedKey === 'email') fields.email = value;
    if (normalizedKey === 'phonenumber') fields.phoneNumber = value;
    if (normalizedKey === 'initialpassword') fields.initialPassword = value;
    if (normalizedKey === 'businessname') fields.businessName = value;
    if (normalizedKey === 'taxid') fields.taxId = value;
  }
  return { message, fields };
};

export const OwnerFormDialog = ({ owner, onClose }: OwnerFormDialogProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const isEditing = Boolean(owner);
  const [formErrors, setFormErrors] = useState<OwnerFormErrors>({});

  const invalidateOwnerData = async () => {
    await queryClient.invalidateQueries({ queryKey: OWNER_QUERY_KEYS.lists() });
    if (owner) {
      await queryClient.invalidateQueries({ queryKey: OWNER_QUERY_KEYS.detail(owner.id) });
    }
    toast.success(
      t('ownerManagement.successTitle'),
      t(isEditing ? 'ownerManagement.updateSuccess' : 'ownerManagement.createSuccess'),
    );
    onClose();
  };

  const createMutation = useMutation({
    mutationFn: (request: CreateOwnerRequest) => createOwner(request),
    retry: false,
    onSuccess: invalidateOwnerData,
    onError: (error) => {
      const details = getMutationError(error);
      if (isRecord(error) && error.code === 'Owner.PhoneAlreadyExists') {
        const message = 'Số điện thoại đã được chủ sân hoặc khách hàng khác sử dụng.';
        setFormErrors({ phoneNumber: message });
        return;
      }
      setFormErrors(details.fields);
      toast.error(
        t('ownerManagement.saveErrorTitle'),
        details.message || t('ownerManagement.saveError'),
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, request }: { id: string; request: UpdateOwnerRequest }) =>
      updateOwner(id, request),
    retry: false,
    onSuccess: invalidateOwnerData,
    onError: (error) => {
      const details = getMutationError(error);
      if (isRecord(error) && error.code === 'Owner.PhoneAlreadyExists') {
        const message = 'Số điện thoại đã được chủ sân hoặc khách hàng khác sử dụng.';
        setFormErrors({ phoneNumber: message });
        return;
      }
      setFormErrors(details.fields);
      toast.error(
        t('ownerManagement.saveErrorTitle'),
        details.message || t('ownerManagement.saveError'),
      );
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const businessName = String(formData.get('businessName') ?? '').trim();
    const taxId = String(formData.get('taxId') ?? '').trim();
    const isActive = formData.get('isActive') === 'on';
    const errors: OwnerFormErrors = {};

    const fullName = String(formData.get('fullName') ?? '').trim();
    const email = String(formData.get('email') ?? '');
    const phoneNumber = String(formData.get('phoneNumber') ?? '').trim();
    const initialPassword = String(formData.get('initialPassword') ?? '');
    if (!businessName) errors.businessName = t('ownerManagement.businessRequired');
    if (!accountNamePattern.test(fullName)) errors.fullName = t('auth.errors.nameLettersOnly');
    if (!accountEmailPattern.test(email)) errors.email = t('auth.errors.emailRules');
    if (!accountPhonePattern.test(phoneNumber)) errors.phoneNumber = t('auth.errors.phoneInvalid');
    if (taxId && !accountTaxPattern.test(taxId)) errors.taxId = t('auth.errors.taxDigitsOnly');
    if ((!owner || initialPassword) && (initialPassword.length < 8 || new TextEncoder().encode(initialPassword).length > 72)) errors.initialPassword = t('auth.errors.accountPassword');
    setFormErrors(errors);
    if (Object.keys(errors).length) return;
    const request = { businessName, taxId: taxId || undefined, isActive };
    if (owner) {
      updateMutation.mutate({
        id: owner.id,
        request: {
          ...request,
          fullName: fullName === (owner.fullName ?? '') ? undefined : fullName,
          email: email === owner.email ? undefined : email,
          phoneNumber: phoneNumber === (owner.phoneNumber ?? '') ? undefined : phoneNumber,
          initialPassword: initialPassword || undefined,
        },
      });
      return;
    }

    createMutation.mutate({ ...request, fullName, email, phoneNumber, initialPassword });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent closeDisabled={isPending} className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {t(isEditing ? 'ownerManagement.editTitle' : 'ownerManagement.createTitle')}
          </DialogTitle>
          <DialogDescription>
            {t(isEditing ? 'ownerManagement.editDescription' : 'ownerManagement.createDescription')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {([
            { name: 'fullName', label: 'fullName', type: 'text', autoComplete: 'name', maxLength: 100, defaultValue: owner?.fullName ?? '', required: true },
            { name: 'email', label: 'email', type: 'email', autoComplete: 'email', maxLength: 255, defaultValue: owner?.email ?? '', required: true },
            { name: 'phoneNumber', label: 'phone', type: 'tel', autoComplete: 'tel', maxLength: 20, defaultValue: owner?.phoneNumber ?? '', required: !owner },
            { name: 'initialPassword', label: owner ? 'newPassword' : 'initialPassword', type: 'password', autoComplete: 'new-password',
              defaultValue: owner ? '' : '12345678', minLength: 8, maxLength: 72, required: !owner },
          ] as const).map(({ name, label, ...attributes }) => (
            <div key={name} className="space-y-1.5">
              <label htmlFor={`owner-${name}`} className="text-sm font-medium text-slate-700">
                {t(`ownerManagement.${label}`)}
              </label>
              <input
                {...attributes} id={`owner-${name}`} name={name}
                aria-invalid={Boolean(formErrors[name])}
                aria-describedby={formErrors[name] ? `owner-${name}-error` : undefined}
                onChange={() => setFormErrors((current) => ({ ...current, [name]: undefined }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              {formErrors[name] && <p id={`owner-${name}-error`} className="text-xs text-red-700" role="alert">
                {formErrors[name]}
              </p>}
            </div>
          ))}
          <div className="space-y-1.5">
            <label htmlFor="owner-business-name" className="text-sm font-medium text-slate-700">
              {t('ownerManagement.businessName')}
            </label>
            <input
              id="owner-business-name"
              name="businessName"
              defaultValue={owner?.businessName ?? ''}
              maxLength={150}
              required
              onChange={() =>
                setFormErrors((current) => ({ ...current, businessName: undefined }))
              }
              aria-invalid={Boolean(formErrors.businessName)}
              aria-describedby={formErrors.businessName ? 'owner-business-error' : undefined}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            {formErrors.businessName && (
              <p id="owner-business-error" className="text-xs text-red-700" role="alert">
                {formErrors.businessName}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="owner-tax-id" className="text-sm font-medium text-slate-700">
              {t('ownerManagement.taxId')}
            </label>
            <input
              id="owner-tax-id"
              name="taxId"
              defaultValue={owner?.taxId ?? ''}
              maxLength={50}
              onChange={() => setFormErrors((current) => ({ ...current, taxId: undefined }))}
              aria-invalid={Boolean(formErrors.taxId)}
              aria-describedby={formErrors.taxId ? 'owner-tax-error' : undefined}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            {formErrors.taxId && (
              <p id="owner-tax-error" className="text-xs text-red-700" role="alert">
                {formErrors.taxId}
              </p>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              name="isActive"
              type="checkbox"
              defaultChecked={owner?.isActive ?? true}
              className="size-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            {t('ownerManagement.active')}
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              {t('ownerManagement.cancel')}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 aria-hidden className="size-4 animate-spin" />
                  {t('ownerManagement.saving')}
                </>
              ) : (
                t(isEditing ? 'ownerManagement.save' : 'ownerManagement.create')
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export const OwnerDetailDialog = ({ owner, onClose }: OwnerDialogProps) => {
  const { t } = useTranslation();
  const { formatDate } = useLocaleFormatters();
  const ownerQuery = useQuery({
    queryKey: OWNER_QUERY_KEYS.detail(owner.id),
    queryFn: () => getOwner(owner.id),
    staleTime: 2 * 60 * 1000,
  });
  const details = ownerQuery.data;
  const missing = t('ownerManagement.missing');
  const fields: Array<[string, string | null | undefined]> = details
    ? [
        [t('ownerManagement.userId'), details.userId],
        [t('ownerManagement.fullName'), details.fullName],
        [t('ownerManagement.email'), details.email],
        [t('ownerManagement.phone'), details.phoneNumber],
        [t('ownerManagement.businessName'), details.businessName],
        [t('ownerManagement.taxId'), details.taxId],
        [
          t('ownerManagement.status'),
          t(details.isActive ? 'ownerManagement.active' : 'ownerManagement.inactive'),
        ],
        [t('ownerManagement.createdAt'), formatDate(details.createdAt)],
        [t('ownerManagement.updatedAt'), formatDate(details.updatedAt)],
      ]
    : [];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('ownerManagement.detailTitle')}</DialogTitle>
          <DialogDescription>{owner.fullName || owner.email}</DialogDescription>
        </DialogHeader>
        {ownerQuery.isLoading && (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 aria-hidden className="size-4 animate-spin" />
            {t('ownerManagement.loadingDetails')}
          </p>
        )}
        {ownerQuery.isError && (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            <span>{t('ownerManagement.detailError')}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => ownerQuery.refetch()}>
              {t('ownerManagement.retry')}
            </Button>
          </div>
        )}
        {details && (
          <dl className="grid gap-3 sm:grid-cols-2">
            {fields.map(([label, value]) => (
              <div key={label} className="min-w-0 rounded-lg bg-slate-50 p-3">
                <dt className="text-xs font-medium text-slate-500">{label}</dt>
                <dd className="mt-1 break-words text-sm text-slate-900">{value || missing}</dd>
              </div>
            ))}
          </dl>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('ownerManagement.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const DeleteOwnerDialog = ({ owner, onClose }: OwnerDialogProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const deleteMutation = useMutation({
    mutationFn: () => deleteOwner(owner.id),
    retry: false,
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: OWNER_QUERY_KEYS.detail(owner.id) });
      await queryClient.invalidateQueries({ queryKey: OWNER_QUERY_KEYS.lists() });
      toast.success(t('ownerManagement.successTitle'), t('ownerManagement.deleteSuccess'));
      onClose();
    },
    onError: (error) => {
      const details = getMutationError(error);
      if (isRecord(error) && error.code === 'Owner.PhoneAlreadyExists') {
        const message = 'Số điện thoại đã được chủ sân hoặc khách hàng khác sử dụng.';
        setFormErrors({ phoneNumber: message });
        return;
      }
      toast.error(
        t('ownerManagement.deleteErrorTitle'),
        details.message || t('ownerManagement.deleteError'),
      );
    },
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !deleteMutation.isPending && onClose()}>
      <DialogContent closeDisabled={deleteMutation.isPending}>
        <DialogHeader>
          <DialogTitle>{t('ownerManagement.deleteTitle')}</DialogTitle>
          <DialogDescription>
            {t('ownerManagement.deleteConfirm', { owner: owner.fullName || owner.email })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={deleteMutation.isPending}
          >
            {t('ownerManagement.cancel')}
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => deleteMutation.mutate()}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending ? (
              <>
                <Loader2 aria-hidden className="size-4 animate-spin" />
                {t('ownerManagement.deleting')}
              </>
            ) : (
              t('ownerManagement.delete')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
