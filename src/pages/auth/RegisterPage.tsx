import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, UserPlus } from 'lucide-react';
import { authService } from '@/services/authService';
import { useUiStore } from '@/stores/uiStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useUiStore();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      addToast({ title: 'Mật khẩu phải từ 6 ký tự trở lên', variant: 'error' });
      return;
    }
    setLoading(true);
    try {
      const res = await authService.signUp(email.trim(), password, displayName.trim());
      if (res.session) {
        addToast({ title: 'Tạo tài khoản thành công!', variant: 'love' });
        navigate('/couple');
      } else {
        addToast({
          title: 'Kiểm tra email để xác minh tài khoản',
          description: 'Chúng mình đã gửi liên kết xác nhận đến hộp thư của bạn.',
          variant: 'success',
        });
        navigate('/auth/login');
      }
    } catch (err) {
      addToast({
        title: 'Đăng ký thất bại',
        description: (err as Error).message,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen romantic-gradient flex items-center justify-center p-4 safe-top safe-bottom">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-14 w-14 rounded-3xl bg-gradient-to-br from-rose-500 to-lavender-400 flex items-center justify-center shadow-soft">
            <Heart className="h-7 w-7 text-white fill-white" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-slate-900 dark:text-white">
            Tạo tài khoản mới
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Mỗi người một tài khoản độc lập, kết nối bằng mã ghép đôi
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Tên hiển thị"
              required
              placeholder="Ví dụ: Minh Anh"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <Input
              label="Email"
              type="email"
              required
              placeholder="ban@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Mật khẩu"
              type="password"
              required
              placeholder="Tối thiểu 6 ký tự"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" loading={loading} className="w-full">
              <UserPlus className="h-4 w-4" />
              Đăng ký
            </Button>
          </form>
        </Card>

        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          Đã có tài khoản?{' '}
          <Link to="/auth/login" className="font-semibold text-rose-500 hover:underline">
            Đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
};
