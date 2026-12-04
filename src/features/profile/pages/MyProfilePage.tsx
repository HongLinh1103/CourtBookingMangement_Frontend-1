import { ChangePasswordDialog } from '../components/ChangePasswordDialog';
import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  LockKeyhole,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useBlocker } from 'react-router';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldLabel, FieldShell } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { TextInput } from '@/components/ui/text-input';
import {
  ProfileAvatarEditor,
  type AvatarDraft,
} from '@/features/profile/components/ProfileAvatarEditor';
import { useApiErrorMessage } from '@/hooks/useApiErrorMessage';
import { useMyProfile } from '@/features/profile/hooks/useMyProfile';
import { useUpdateMyProfile } from '@/features/profile/hooks/useProfileMutations';
import type { ApiErrorShape } from '@/types/api';

const isApiErrorShape = (error: unknown): error is ApiErrorShape =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  'code' in error &&
  'message' in error;

const isDisplayNameField = (field: string) =>
  ['displayname', 'fullname'].includes(field.replace(/[^a-z]/gi, '').toLowerCase());

const ReadOnlyProfileField = ({
  id,
  label,
  value,
  badgeLabel,
  icon: Icon,
}: {
  id: string;
  label: string;
  value: string;
  badgeLabel: string;
  icon: typeof Mail;
}) => (
  <Field>
    <div className="mb-2 flex items-center justify-between gap-2">
      <FieldLabel htmlFor={id} className="mb-0">
        {label}
      </FieldLabel>
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
        <LockKeyhole aria-hidden className="size-3" />
        {badgeLabel}
      </span>
    </div>
    <FieldShell className="border-slate-200/90 bg-slate-50/90 focus-within:border-slate-300">
      <span className="flex items-center pl-3.5 text-slate-400">
        <Icon aria-hidden className="size-4" />
      </span>
      <input
        id={id}
        value={value}
        readOnly
        aria-readonly="true"
        className="min-w-0 flex-1 cursor-default bg-transparent px-3 text-[15px] font-medium text-slate-600 outline-none"
      />
    </FieldShell>
  </Field>
);

const MyProfilePage = () => {
  const { t } = useTranslation();
  const getErrorMessage = useApiErrorMessage();
  const profileQuery = useMyProfile();
  const updateMutation = useUpdateMyProfile();
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState(false);
  const [avatarDraft, setAvatarDraft] = useState<AvatarDraft | null>(null);
  const [avatarUploadPending, setAvatarUploadPending] = useState(false);
  const [avatarResetKey, setAvatarResetKey] = useState(0);

  const schema = z.object({
    displayName: z
      .string()
      .trim()
      .min(1, t('account.profilePage.nameRequired'))
      .min(2, t('account.profilePage.nameMin'))
      .max(150, t('account.profilePage.nameMax')),
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors, isDirty },
  } = useForm<{ displayName: string }>({
    resolver: zodResolver(schema),
    defaultValues: { displayName: '' },
  });
  const liveDisplayName = watch('displayName');
  const hasUnsavedChanges = isDirty || Boolean(avatarDraft) || avatarUploadPending;
  const blocker = useBlocker(hasUnsavedChanges);

  useEffect(() => {
    if (profileQuery.data && !isDirty) {
      reset({ displayName: profileQuery.data.displayName ?? '' });
    }
  }, [profileQuery.data, isDirty, reset]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const submit = handleSubmit(async ({ displayName }) => {
    setFormError('');
    setSaved(false);

    try {
      const request = {
        displayName: displayName.trim(),
        ...(avatarDraft && 'avatarFileId' in avatarDraft
          ? { avatarFileId: avatarDraft.avatarFileId }
          : {}),
        ...(avatarDraft && 'removeAvatar' in avatarDraft ? { removeAvatar: true } : {}),
      };
      const updatedProfile = await updateMutation.mutateAsync(request);
      reset({ displayName: updatedProfile.displayName ?? '' });
      setAvatarDraft(null);
      setAvatarUploadPending(false);
      setAvatarResetKey((current) => current + 1);
      setSaved(true);
    } catch (error) {
      const fields = isApiErrorShape(error) ? error.fields : undefined;
      const displayNameServerError = fields
        ? Object.entries(fields).find(([field]) => isDisplayNameField(field))?.[1]
        : undefined;

      if (displayNameServerError) {
        setError('displayName', { type: 'server', message: displayNameServerError });
      } else {
        setFormError(getErrorMessage(error) ?? t('account.profilePage.saveError'));
      }
    }
  });

  if (profileQuery.isLoading) {
    return (
      <div className="space-y-6 py-4 sm:py-6" role="status">
        <span className="sr-only">{t('account.profilePage.loading')}</span>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3.5">
            <Skeleton className="size-12 shrink-0 rounded-2xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-full max-w-md" />
            </div>
          </div>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-[310px_minmax(0,1fr)]">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col items-center space-y-3">
              <Skeleton className="size-28 rounded-full" />
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-3.5 w-44" />
            </div>
            <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-4">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          </div>
          <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <div className="grid gap-5 sm:grid-cols-2">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
            <Skeleton className="h-10 w-40 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <div className="py-6">
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-10 text-center shadow-sm">
          <div className="grid size-14 place-items-center rounded-2xl border border-red-200 bg-red-50 text-red-600">
            <AlertTriangle aria-hidden className="size-7" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              {t('account.profilePage.title')}
            </h1>
            <p role="alert" className="text-sm font-medium text-red-700">
              {getErrorMessage(profileQuery.error) ?? t('account.profilePage.loadError')}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-10 rounded-xl"
            onClick={() => void profileQuery.refetch()}
          >
            <RefreshCw aria-hidden className="size-4" />
            {t('playerMatch.discovery.retry')}
          </Button>
        </div>
      </div>
    );
  }

  const displayNameField = register('displayName');
  const resetForm = () => {
    reset({ displayName: profileQuery.data.displayName ?? '' });
    setAvatarDraft(null);
    setAvatarUploadPending(false);
    setAvatarResetKey((current) => current + 1);
    setFormError('');
    setSaved(false);
  };

  return (
    <div className="space-y-6 py-4 sm:py-6">
      {passwordDialogOpen && <ChangePasswordDialog onClose={() => setPasswordDialogOpen(false)} />}
      <header className="rounded-2xl border border-slate-200/90 bg-gradient-to-br from-emerald-50/75 via-white to-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="bg-brand-600 grid size-12 shrink-0 place-items-center rounded-2xl text-white shadow-xs">
              <UserRound aria-hidden className="size-6 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {t('account.profilePage.title')}
              </h1>
              <p className="mt-1 text-sm text-slate-600">{t('account.profilePage.description')}</p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setPasswordDialogOpen(true)}
          >
            <LockKeyhole aria-hidden className="size-4" />
            {t('Đặt lại mật khẩu')}
          </Button>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[310px_minmax(0,1fr)]">
        <ProfileAvatarEditor
          avatar={profileQuery.data.avatar}
          displayName={liveDisplayName || profileQuery.data.displayName}
          email={profileQuery.data.email}
          resetKey={avatarResetKey}
          onDraftChange={setAvatarDraft}
          onPendingChange={setAvatarUploadPending}
        />

        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-start gap-3 border-b border-slate-100 pb-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80">
              <ShieldCheck aria-hidden className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900">
                {t('account.profilePage.sectionTitle')}
              </h2>
              <p className="mt-0.5 text-sm leading-6 text-slate-500">
                {t('account.profilePage.sectionDescription')}
              </p>
            </div>
          </div>

          <form noValidate onSubmit={submit} className="space-y-5">
            <TextInput
              id="profile-display-name"
              label={t('account.profilePage.displayName')}
              placeholder={t('account.profilePage.displayNamePlaceholder')}
              maxLength={150}
              autoComplete="name"
              aria-describedby={errors.displayName ? 'profile-display-name-error' : undefined}
              error={errors.displayName?.message}
              {...displayNameField}
              onChange={(event) => {
                void displayNameField.onChange(event);
                setFormError('');
                setSaved(false);
              }}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <ReadOnlyProfileField
                id="profile-email"
                label={t('account.profilePage.email')}
                value={profileQuery.data.email || t('account.profilePage.notProvided')}
                badgeLabel={t('account.profilePage.readOnly')}
                icon={Mail}
              />
              <ReadOnlyProfileField
                id="profile-phone"
                label={t('account.profilePage.phone')}
                value={profileQuery.data.phoneNumber || t('account.profilePage.notProvided')}
                badgeLabel={t('account.profilePage.readOnly')}
                icon={Phone}
              />
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs font-medium text-slate-600">
              <LockKeyhole aria-hidden className="size-3.5 shrink-0 text-slate-400" />
              <span>{t('account.profilePage.sectionDescription')}</span>
            </div>

            {formError ? (
              <p
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-700"
              >
                <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>{formError}</span>
              </p>
            ) : null}
            {saved ? (
              <p
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-200/90 bg-emerald-50/80 p-3.5 text-sm font-medium text-emerald-800"
              >
                <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                <span>{t('account.profilePage.saveSuccess')}</span>
              </p>
            ) : null}

            <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                disabled={!hasUnsavedChanges || updateMutation.isPending || avatarUploadPending}
                onClick={resetForm}
              >
                <RotateCcw aria-hidden className="size-4" />
                {t('account.profilePage.reset')}
              </Button>
              <Button
                type="submit"
                className="rounded-xl"
                disabled={!hasUnsavedChanges || avatarUploadPending || updateMutation.isPending}
                loading={updateMutation.isPending}
              >
                <Save aria-hidden className="size-4" />
                {updateMutation.isPending
                  ? t('account.profilePage.saving')
                  : t('account.profilePage.save')}
              </Button>
            </div>
          </form>
        </section>
      </div>

      <Dialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => {
          if (!open && blocker.state === 'blocked') blocker.reset();
        }}
      >
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <div className="mb-2 grid size-11 place-items-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/80">
              <AlertTriangle aria-hidden className="size-5" />
            </div>
            <DialogTitle>{t('account.profilePage.leaveTitle')}</DialogTitle>
            <DialogDescription>{t('account.profilePage.leaveDescription')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => {
                if (blocker.state === 'blocked') blocker.reset();
              }}
            >
              {t('account.profilePage.stay')}
            </Button>
            <Button
              type="button"
              variant="danger"
              className="rounded-xl"
              onClick={() => {
                if (blocker.state === 'blocked') blocker.proceed();
              }}
            >
              {t('account.profilePage.leave')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MyProfilePage;
