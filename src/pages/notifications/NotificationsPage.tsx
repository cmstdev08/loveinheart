import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { formatRelativeVi } from '@/utils/date';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { AppNotification } from '@/types/database';

export const NotificationsPage: React.FC = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data as AppNotification[]) ?? [];
    },
  });

  const markAllRead = async () => {
    if (!user) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
    queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
  };

  const handleOpen = async (n: AppNotification) => {
    if (!n.is_read) {
      await supabase.from('notifications').update({ is_read: true }).eq('id', n.id);
      queryClient.invalidateQueries({ queryKey: ['notifications', user?.id] });
    }
    if (n.action_url) navigate(n.action_url);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('notifications').delete().eq('id', id);
    queryClient.invalidateQueries({ queryKey: ['notifications', user?.id] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Thông báo</h1>
          <p className="text-xs text-slate-500">Hoạt động mới từ người yêu và hệ thống</p>
        </div>
        <Button size="sm" variant="secondary" onClick={markAllRead}>
          <CheckCheck className="h-4 w-4" />
          Đọc tất cả
        </Button>
      </div>

      <div className="space-y-2">
        {notifications.map((n) => (
          <Card
            key={n.id}
            className={`flex items-start justify-between gap-3 cursor-pointer ${
              !n.is_read ? 'border-fern-500/50 bg-[#f3f7f4]/60 dark:bg-fern-600/10' : ''
            }`}
            onClick={() => handleOpen(n)}
          >
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">{n.body}</p>
                <p className="text-[11px] text-slate-400 mt-1">{formatRelativeVi(n.created_at)}</p>
              </div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleDelete(n.id);
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </Card>
        ))}

        {notifications.length === 0 && (
          <Card className="text-center py-10 text-sm text-slate-500">
            Chưa có thông báo nào.
          </Card>
        )}
      </div>
    </div>
  );
};
