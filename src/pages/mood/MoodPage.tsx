import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HeartHandshake, Send } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatRelativeVi } from '@/utils/date';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type { MoodEntry, MoodType } from '@/types/database';

const MOOD_OPTIONS: { type: MoodType; emoji: string; label: string }[] = [
  { type: 'happy', emoji: '😊', label: 'Hạnh phúc' },
  { type: 'in_love', emoji: '🥰', label: 'Yêu đời' },
  { type: 'missing_you', emoji: '🥺', label: 'Nhớ bạn' },
  { type: 'neutral', emoji: '😌', label: 'Bình thường' },
  { type: 'tired', emoji: '😴', label: 'Mệt mỏi' },
  { type: 'stressed', emoji: '😣', label: 'Căng thẳng' },
  { type: 'sad', emoji: '😢', label: 'Buồn' },
  { type: 'sulking', emoji: '😤', label: 'Giận dỗi' },
];

export const MoodPage: React.FC = () => {
  const { user, partner, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [selected, setSelected] = useState(MOOD_OPTIONS[0]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: moods = [] } = useQuery({
    queryKey: ['moods', couple?.id],
    enabled: Boolean(couple?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('moods')
        .select('*')
        .eq('couple_id', couple!.id)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data as MoodEntry[]) ?? [];
    },
  });

  const handlePostMood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !couple) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('moods').insert({
        couple_id: couple.id,
        user_id: user.id,
        mood_type: selected.type,
        emoji: selected.emoji,
        note: note.trim(),
      });
      if (error) throw error;

      if (partner) {
        await supabase.from('notifications').insert({
          user_id: partner.id,
          couple_id: couple.id,
          actor_id: user.id,
          type: 'mood_updated',
          title: `${selected.emoji} Tâm trạng mới`,
          body: note.trim() || `Đang cảm thấy ${selected.label.toLowerCase()}`,
          action_url: '/mood',
        });
      }

      setNote('');
      queryClient.invalidateQueries({ queryKey: ['moods', couple.id] });
      addToast({ title: 'Đã cập nhật tâm trạng hôm nay', variant: 'love' });
    } catch (err) {
      addToast({ title: 'Lỗi', description: (err as Error).message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const sendEncouragement = async (moodId: string) => {
    if (!user || !couple || !partner) return;
    await supabase.from('mood_reactions').insert({
      mood_id: moodId,
      couple_id: couple.id,
      user_id: user.id,
      emoji: '🤍',
      message: 'Ôm bạn một cái thật chặt nhé!',
    });
    await supabase.from('notifications').insert({
      user_id: partner.id,
      couple_id: couple.id,
      actor_id: user.id,
      type: 'mood_encouragement',
      title: '🤍 Lời động viên từ người ấy',
      body: 'Ôm bạn một cái thật chặt nhé!',
      action_url: '/mood',
    });
    addToast({ title: 'Đã gửi lời động viên!', variant: 'love' });
  };

  const partnerLatest = moods.find((m) => m.user_id === partner?.id);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Cảm xúc hằng ngày</h1>
        <p className="text-xs text-slate-500">Chia sẻ tâm trạng và gửi lời động viên cho nhau</p>
      </div>

      {partnerLatest && (
        <Card className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{partnerLatest.emoji}</span>
            <div>
              <p className="text-sm font-semibold">
                {partner?.display_name} •{' '}
                {MOOD_OPTIONS.find((m) => m.type === partnerLatest.mood_type)?.label}
              </p>
              <p className="text-xs text-slate-500">
                {partnerLatest.note || formatRelativeVi(partnerLatest.created_at)}
              </p>
            </div>
          </div>
          <Button size="sm" variant="soft" onClick={() => sendEncouragement(partnerLatest.id)}>
            <HeartHandshake className="h-4 w-4" />
            Động viên
          </Button>
        </Card>
      )}

      <Card>
        <form onSubmit={handlePostMood} className="space-y-4">
          <h2 className="text-sm font-semibold">Hôm nay bạn thấy thế nào?</h2>
          <div className="grid grid-cols-4 gap-2">
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m.type}
                type="button"
                onClick={() => setSelected(m)}
                className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border text-xs transition-all ${
                  selected.type === m.type
                    ? 'border-fern-600 bg-[#ebf0ec] text-fern-700 dark:bg-fern-600/20 dark:text-fern-200 font-semibold'
                    : 'border-[#e8eae6] dark:border-[#232926] hover:bg-[#f5f6f4]'
                }`}
              >
                <span className="text-2xl">{m.emoji}</span>
                <span className="truncate w-full text-center text-[11px]">{m.label}</span>
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Viết vài lời nhắn kèm theo..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" loading={saving} className="shrink-0">
              <Send className="h-4 w-4" />
              Gửi
            </Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-semibold">Lịch sử tâm trạng gần đây</h3>
        <div className="space-y-2">
          {moods.slice(0, 10).map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between py-2 border-b last:border-b-0 border-[#e8eae6] dark:border-[#232926]"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-xl">{m.emoji}</span>
                <div>
                  <p className="text-xs font-medium text-slate-900 dark:text-white">
                    {m.user_id === user?.id ? 'Bạn' : partner?.display_name}:{' '}
                    {MOOD_OPTIONS.find((o) => o.type === m.mood_type)?.label}
                  </p>
                  {m.note && <p className="text-xs text-slate-500">{m.note}</p>}
                </div>
              </div>
              <span className="text-[11px] text-slate-400">{formatRelativeVi(m.created_at)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
