import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { authService } from '@/services/authService';
import { useUiStore } from '@/stores/uiStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';

export const ForgotPasswordPage: React.FC = () => {
  const { addToast } = useUiStore();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authService.resetPassword(email.trim());
      addToast({
        title: 'Đã gửi email khôi phục mật khẩu',
        description: 'Vui lòng kiểm tra hộp thư của bạn.',
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Không thể gửi email',
        description: (err as Error).message,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen romantic-gradient flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <Link
          to="/auth/login"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300 hover:text-rose-500"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại đăng nhập
        </Link>
        <Card>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-rose-100 text-rose-500 flex items-center justify-center">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-semibold">Quên mật khẩu</h1>
                <p className="text-xs text-slate-500">Nhập email để nhận liên kết đặt lại mật khẩu</p>
              </div>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Email"
                type="email"
                required
                placeholder="ban@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" loading={loading} className="w-full">
                Gửi liên kết khôi phục
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
};
