import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Mail, Lock, Sparkles } from 'lucide-react';
import { authService } from '@/services/authService';
import { useUiStore } from '@/stores/uiStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useUiStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authService.signIn(email.trim(), password);
      addToast({ title: 'Chào mừng trở lại!', variant: 'love' });
      navigate('/home');
    } catch (err) {
      addToast({
        title: 'Đăng nhập thất bại',
        description: (err as Error).message,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: 'google' | 'apple') => {
    try {
      await authService.signInWithProvider(provider);
    } catch (err) {
      addToast({
        title: `Không thể đăng nhập ${provider}`,
        description: (err as Error).message,
        variant: 'error',
      });
    }
  };

  return (
    <div className="min-h-screen romantic-gradient flex items-center justify-center p-4 safe-top safe-bottom">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-16 w-16 rounded-3xl bg-gradient-to-br from-rose-500 to-rose-400 flex items-center justify-center shadow-glow animate-float">
            <Heart className="h-8 w-8 text-white fill-white" />
          </div>
          <h1 className="text-3xl font-serif font-bold text-slate-900 dark:text-white">
            Love In Heart
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Không gian riêng tư dành riêng cho hai bạn
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <Input
                label="Email"
                type="email"
                required
                placeholder="ban@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Input
              label="Mật khẩu"
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="flex justify-end">
              <Link to="/auth/forgot" className="text-xs font-medium text-rose-500 hover:underline">
                Quên mật khẩu?
              </Link>
            </div>
            <Button type="submit" loading={loading} className="w-full">
              <Sparkles className="h-4 w-4" />
              Đăng nhập
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-rose-100 dark:bg-slate-800" />
            <span className="text-xs text-slate-400">hoặc tiếp tục với</span>
            <div className="h-px flex-1 bg-rose-100 dark:bg-slate-800" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="secondary" onClick={() => handleOAuth('google')}>
              <Mail className="h-4 w-4" />
              Google
            </Button>
            <Button type="button" variant="secondary" onClick={() => handleOAuth('apple')}>
              <Lock className="h-4 w-4" />
              Apple
            </Button>
          </div>
        </Card>

        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          Chưa có tài khoản?{' '}
          <Link to="/auth/register" className="font-semibold text-rose-500 hover:underline">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  );
};
