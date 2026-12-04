import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { paths } from '@/app/router/paths';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { authApi } from '@/features/auth/api/auth.api';
import { useAuthStore } from '@/features/auth/store/auth.store';

const passwordFields = [
  { name: 'currentPassword', autoComplete: 'current-password' },
  { name: 'newPassword', autoComplete: 'new-password' },
  { name: 'confirmPassword', autoComplete: 'new-password' },
] as const;

export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [error, setError] = useState('');
  const { mutate, isPending } = useMutation({
    mutationFn: authApi.changePassword,
    retry: false,
    gcTime: 0,
    onSuccess: () => {
      useAuthStore.getState().logout();
      window.location.replace(paths.login);
    },
    onError: (failure) =>
      setError(
        typeof failure === 'object' &&
          failure !== null &&
          'code' in failure &&
          failure.code === 'Auth.IncorrectCurrentPassword'
          ? t('account.changePassword.incorrect')
          : t('account.changePassword.failed'),
      ),
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) return;

    const data = new FormData(event.currentTarget);
    const currentPassword = String(data.get('currentPassword') ?? '');
    const newPassword = String(data.get('newPassword') ?? '');
    const confirmPassword = String(data.get('confirmPassword') ?? '');

    if (newPassword !== confirmPassword) {
      setError(t('account.changePassword.mismatch'));
      return;
    }
    if (
      !newPassword.trim() ||
      newPassword.length < 8 ||
      new TextEncoder().encode(newPassword).length > 72
    ) {
      setError(t('account.changePassword.length'));
      return;
    }
    if (currentPassword === newPassword) {
      setError(t('account.changePassword.same'));
      return;
    }

    setError('');
    mutate({ currentPassword, newPassword, confirmPassword });
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isPending) onClose();
      }}
    >
      <DialogContent closeDisabled={isPending}>
        <DialogHeader>
          <DialogTitle>{t('Đặt lại mật khẩu')}</DialogTitle>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          {passwordFields.map(({ name, autoComplete }) => (
            <label key={name} className="block space-y-1.5 text-sm font-medium">
              <span>{t(`account.changePassword.${name}`)}</span>
              <input
                name={name}
                type="password"
                autoComplete={autoComplete}
                required
                disabled={isPending}
                className="border-line w-full rounded-lg border bg-white px-3 py-2"
              />
            </label>
          ))}
          {error && (
            <p role="alert" className="text-danger text-sm">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" size="sm" loading={isPending}>
              {t('account.changePassword.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
