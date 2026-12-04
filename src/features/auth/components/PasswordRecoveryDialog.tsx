import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PasswordInput } from '@/components/ui/password-input';
import { toast } from '@/lib/toast';
import { authApi } from '../api/auth.api';

export function PasswordRecoveryDialog({ token, close }: { token: string; close: () => void }) {
  const [error, setError] = useState('');
  const mutation = useMutation({
    mutationFn: authApi.resetPassword,
    onSuccess: () => {
      toast.success('Đã cập nhật mật khẩu', 'Vui lòng đăng nhập bằng mật khẩu mới.');
      close();
    },
    onError: () => setError('Mật khẩu tạm không đúng hoặc đã hết hạn. Vui lòng thử lại.'),
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get('currentPassword') ?? '');
    const newPassword = String(form.get('newPassword') ?? '');
    const confirmPassword = String(form.get('confirmPassword') ?? '');
    if (newPassword.length < 8 || !newPassword.trim() || new TextEncoder().encode(newPassword).length > 72) {
      setError('Mật khẩu mới cần ít nhất 8 ký tự và tối đa 72 byte.');
      return;
    }
    if (newPassword !== confirmPassword || newPassword === currentPassword) {
      setError('Mật khẩu mới phải khác mật khẩu tạm và trùng với ô nhập lại.');
      return;
    }
    setError('');
    mutation.mutate({ recoveryToken: token, currentPassword, newPassword, confirmPassword });
  };
  return <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) close(); }}>
    <DialogContent closeDisabled={mutation.isPending}>
      <DialogHeader>
        <DialogTitle>Cập nhật mật khẩu</DialogTitle>
        <DialogDescription>Nhập mật khẩu tạm đã nhận qua email và chọn mật khẩu mới.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <PasswordInput id="recovery-current" name="currentPassword" label="Mật khẩu hiện tại" autoComplete="current-password" required />
        <PasswordInput id="recovery-new" name="newPassword" label="Mật khẩu mới" autoComplete="new-password" required minLength={8} />
        <PasswordInput id="recovery-confirm" name="confirmPassword" label="Nhập lại mật khẩu mới" autoComplete="new-password" required />
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <Button type="submit" loading={mutation.isPending}>Lưu mật khẩu</Button>
      </form>
    </DialogContent>
  </Dialog>;
}
