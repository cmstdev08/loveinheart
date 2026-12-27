import React from 'react';
import { Database, Heart, ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/Card';

export const SetupEnvPage: React.FC = () => {
  return (
    <div className="min-h-screen romantic-gradient flex items-center justify-center p-4">
      <Card className="max-w-lg w-full space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-rose-100 text-rose-500 flex items-center justify-center">
            <Heart className="h-6 w-6 fill-rose-500" />
          </div>
          <div>
            <h1 className="text-xl font-serif font-bold">Love In Heart — Cấu hình Supabase</h1>
            <p className="text-xs text-slate-500">Ứng dụng sử dụng dữ liệu thật trên Supabase Cloud</p>
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5 flex gap-3 text-xs text-amber-800 dark:text-amber-200">
          <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
          <p>
            Chưa phát hiện biến môi trường <code>VITE_SUPABASE_URL</code> và{' '}
            <code>VITE_SUPABASE_ANON_KEY</code>. Hãy tạo file <code>.env</code> từ{' '}
            <code>.env.example</code>.
          </p>
        </div>

        <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2 font-medium">
            <Database className="h-4 w-4 text-rose-500" />
            <span>Các bước khởi tạo nhanh:</span>
          </div>
          <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
            <li>Tạo project mới trên Supabase Cloud.</li>
            <li>Chạy 4 file migration trong <code>supabase/migrations/</code> và <code>supabase/seed.sql</code>.</li>
            <li>Sao chép <code>.env.example</code> thành <code>.env</code> và điền URL + Anon Key.</li>
            <li>Khởi động lại Vite dev server (<code>npm run dev</code>).</li>
          </ol>
        </div>
      </Card>
    </div>
  );
};
