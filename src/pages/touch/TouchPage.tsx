import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Send, Sparkles } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatRelativeVi } from '@/utils/date';
import { triggerHaptic } from '@/utils/haptics';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type { LoveInteraction, TouchType } from '@/types/database';

const TOUCH_ACTIONS: { type: TouchType; emoji: string; label: string; bg: string }[] = [
  { type: 'heart', emoji: '❤️', label: 'Gửi trái tim', bg: 'bg-rose-50 text-rose-600 border-rose-200' },
  { type: 'kiss', emoji: '😘', label: 'Gửi nụ hôn', bg: 'bg-pink-50 text-pink-600 border-pink-200' },
  { type: 'hug', emoji: '🫂', label: 'Gửi cái ôm', bg: 'bg-amber-50 text-amber-700 border-amber-200' },
  { type: 'miss_you', emoji: '🥺', label: 'Nhớ bạn lắm', bg: 'bg-lavender-50 text-lavender-500 border-lavender-200' },
  { type: 'buzz', emoji: '💓', label: 'Rung điện thoại', bg: 'bg-fern-50 text-fern-600 border-fern-200' },
  { type: 'sparkle', emoji: '✨', label: 'Hiệu ứng lấp lánh', bg: 'bg-sky-50 text-sky-600 border-sky-200' },
];

export const TouchPage: React.FC = () => {
  const { user, partner, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [quickMsg, setQuickMsg] = useState('');
  const [sending, setSending] = useState(false);

  const { data: history = [] } = useQuery({
    queryKey: ['interactions', couple?.id],
    enabled: Boolean(couple?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('interactions')
        .select('*')
        .eq('couple_id', couple!.id)
        .order('created_at', { ascending: false })
        .limit(20);
      return (data as LoveInteraction[]) ?? [];
    },
  });

  const sendTouch = async (type: TouchType, message?: string) => {
    if (!user || !partner || !couple) return;
    setSending(true);
    triggerHaptic('medium');
    try {
      const { error } = await supabase.from('interactions').insert({
        couple_id: couple.id,
        sender_id: user.id,
        receiver_id: partner.id,
        touch_type: type,
        message: message || null,
        vibrate: true,
      });
      if (error) throw error;

      await supabase.from('notifications').insert({
        user_id: partner.id,
        couple_id: couple.id,
        actor_id: user.id,
        type: 'love_touch',
        title: `Love Touch từ ${user.email?.split('@')[0] || 'người ấy'}`,
        body: message || TOUCH_ACTIONS.find((t) => t.type === type)?.label || 'Đã chạm nhẹ bạn',
        action_url: '/touch',
      });

      queryClient.invalidateQueries({ queryKey: ['interactions', couple.id] });
      addToast({ title: 'Đã gửi Love Touch!', variant: 'love' });
    } catch (err) {
      addToast({ title: 'Lỗi', description: (err as Error).message, variant: 'error' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Love Touch</h1>
        <p className="text-xs text-slate-500">Chạm nhẹ để gửi cảm xúc tức thì đến màn hình người ấy</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {TOUCH_ACTIONS.map((item) => (
          <button
            key={item.type}
            disabled={sending}
            onClick={() => sendTouch(item.type)}
            className={`p-4 rounded-2xl border flex flex-col items-center gap-2 transition-transform active:scale-95 ${item.bg} dark:bg-[#151917] dark:border-[#232926]`}
          >
            <span className="text-3xl">{item.emoji}</span>
            <span className="text-xs font-semibold">{item.label}</span>
          </button>
        ))}
      </div>

      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!quickMsg.trim()) return;
            sendTouch('quick_note', quickMsg.trim());
            setQuickMsg('');
          }}
          className="flex gap-2"
        >
          <Input
            placeholder="Hoặc gửi lời nhắn nhanh..."
            value={quickMsg}
            onChange={(e) => setQuickMsg(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" loading={sending}>
            <Send className="h-4 w-4" />
            Gửi
          </Button>
        </form>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-rose-500" />
          <span>Tương tác gần đây</span>
        </div>
        <div className="space-y-2">
          {history.map((h) => {
            const meta = TOUCH_ACTIONS.find((t) => t.type === h.touch_type);
            return (
              <div
                key={h.id}
                className="flex items-center justify-between py-2 border-b last:border-b-0 border-[#e8eae6] dark:border-[#232926] text-xs"
              >
                <span>
                  {meta?.emoji || '💌'}{' '}
                  <strong>{h.sender_id === user?.id ? 'Bạn' : partner?.display_name}</strong>{' '}
                  {h.message || meta?.label}
                </span>
                <span className="text-slate-400">{formatRelativeVi(h.created_at)}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};
