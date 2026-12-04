import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Card, CardBody } from '@/components/ui/card';
import { TextInput } from '@/components/ui/text-input';
import { Button } from '@/components/ui/button';
import { authApi } from '../api/auth.api';
import { paths } from '@/app/router/paths';

export const ForgotPasswordPage = () => {
  const [error, setError] = useState('');
  const recovery = useMutation({
    mutationFn: authApi.requestPasswordRecovery,
    onError: () => setError('Chưa thể gửi yêu cầu email. Vui lòng thử lại sau.'),
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Vui lòng nhập email hợp lệ.');
      return;
    }
    setError('');
    recovery.mutate(email);
  };
  return (
    <AuthLayout title="Quên mật khẩu">
      <Card><CardBody>
        {recovery.isSuccess ? (
          <div className="space-y-5">
            <p role="status">Mật khẩu tạm thời đã được gửi qua email mà bạn đã đăng ký tài khoản. Vui lòng kiểm tra thư mục Spam (thư rác) nếu không tìm thấy email.</p>
            <Button asChild block><Link to={paths.login + '?method=email'} replace>Về trang đăng nhập</Link></Button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-5">
            <TextInput id="forgot-email" name="email" type="email" autoComplete="email" maxLength={255} label="Email đăng nhập" error={error || undefined} />
            <Button type="submit" block loading={recovery.isPending} className="font-bold">Gửi mật khẩu tạm qua email</Button>
          </form>
        )}
      </CardBody></Card>
    </AuthLayout>
  );
};

export default ForgotPasswordPage;
