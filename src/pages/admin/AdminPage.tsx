import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, ShieldCheck, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

export const AdminPage: React.FC = () => {
  const { isAdmin } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [newPrompt, setNewPrompt] = useState('');

  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    enabled: isAdmin,
    queryFn: async () => {
      const [usersRes, couplesRes, reportsRes, questionsRes] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('couples').select('id', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('reports').select('*').order('created_at', { ascending: false }).limit(20),
        supabase.from('questions').select('*').order('created_at', { ascending: false }).limit(20),
      ]);
      return {
        userCount: usersRes.count ?? 0,
        coupleCount: couplesRes.count ?? 0,
        reports: reportsRes.data ?? [],
        questions: questionsRes.data ?? [],
      };
    },
  });

  if (!isAdmin) {
    return (
      <Card className="p-8 text-center text-sm text-red-500">
        Bạn không có quyền truy cập trang Quản trị.
      </Card>
    );
  }

  const addQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrompt.trim()) return;
    await supabase.from('questions').insert({
      category: 'love',
      prompt: newPrompt.trim(),
      is_daily: true,
    });
    setNewPrompt('');
    queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    addToast({ title: 'Đã thêm câu hỏi mới', variant: 'success' });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-6 w-6 text-fern-600" />
        <h1 className="text-xl font-bold">Bảng điều khiển Quản trị</h1>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Users className="h-4 w-4" />
            Tổng người dùng
          </p>
          <p className="text-2xl font-bold mt-1">{stats?.userCount ?? 0}</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Cặp đôi đang hoạt động</p>
          <p className="text-2xl font-bold mt-1">{stats?.coupleCount ?? 0}</p>
        </Card>
      </div>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold">Quản lý câu hỏi cặp đôi</h2>
        <form onSubmit={addQuestion} className="flex gap-2">
          <Input
            placeholder="Nhập câu hỏi mới..."
            value={newPrompt}
            onChange={(e) => setNewPrompt(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" size="sm">
            <Plus className="h-4 w-4" />
            Thêm
          </Button>
        </form>
      </Card>

      <Card className="space-y-2">
        <h2 className="text-sm font-semibold">Báo cáo vi phạm ({stats?.reports.length ?? 0})</h2>
        {stats?.reports.length === 0 && (
          <p className="text-xs text-slate-500">Không có báo cáo nào.</p>
        )}
      </Card>
    </div>
  );
};
