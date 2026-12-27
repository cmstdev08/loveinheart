import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { triggerHaptic } from '@/utils/haptics';
import { showSystemPhoneNotification } from '@/services/notificationService';
import type { LoveInteraction } from '@/types/database';

export function useRealtimeCouple(onRefreshContext: (userId: string) => Promise<void>) {
  const queryClient = useQueryClient();
  const { user, couple, partner } = useAuthStore();
  const { triggerTouchEffect, addToast } = useUiStore();

  useEffect(() => {
    if (!user || !couple?.id) return;

    const channel = supabase
      .channel(`couple-room:${couple.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages', filter: `couple_id=eq.${couple.id}` },
        (payload) => {
          queryClient.invalidateQueries({ queryKey: ['messages', couple.id] });
          if (payload.eventType === 'INSERT') {
            const m = payload.new as { sender_id: string; content: string };
            if (m.sender_id !== user.id) {
              showSystemPhoneNotification({
                title: `${partner?.display_name || 'Người thương'} 💬`,
                body: m.content || 'Đã gửi một tin nhắn mới',
                url: '/chat',
              });
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'moods', filter: `couple_id=eq.${couple.id}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['moods', couple.id] });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pets', filter: `couple_id=eq.${couple.id}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['pet', couple.id] });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'locations', filter: `couple_id=eq.${couple.id}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['locations', couple.id] });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'speed_limits', filter: `couple_id=eq.${couple.id}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['speed-limits', couple.id] });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'battery_status', filter: `couple_id=eq.${couple.id}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['battery', couple.id] });
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'interactions', filter: `couple_id=eq.${couple.id}` },
        (payload) => {
          const item = payload.new as LoveInteraction;
          queryClient.invalidateQueries({ queryKey: ['interactions', couple.id] });
          if (item.sender_id !== user.id) {
            triggerHaptic('heavy');
            triggerTouchEffect({
              type: item.touch_type,
              senderName: partner?.display_name || 'Người ấy',
              message: item.message,
            });
            showSystemPhoneNotification({
              title: `Love Touch từ ${partner?.display_name || 'Người ấy'} 💕`,
              body: item.message || 'Vừa chạm nhẹ bạn!',
              url: '/touch',
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        (payload) => {
          queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
          queryClient.invalidateQueries({ queryKey: ['notifications-unread', user.id] });
          const n = payload.new as { title: string; body: string; action_url?: string | null };
          addToast({ title: n.title, description: n.body, variant: 'love' });
          showSystemPhoneNotification({
            title: n.title,
            body: n.body,
            url: n.action_url,
          });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'couple_members', filter: `couple_id=eq.${couple.id}` },
        () => {
          onRefreshContext(user.id);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, couple?.id, partner?.display_name, queryClient, triggerTouchEffect, addToast, onRefreshContext]);
}
