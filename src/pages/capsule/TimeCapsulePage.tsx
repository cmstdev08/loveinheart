import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, MailOpen, Plus, Sparkles, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatViDate } from '@/utils/date';
import { playCuteSound } from '@/utils/sound';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import type { TimeCapsule } from '@/types/database';

export const TimeCapsulePage: React.FC = () => {
  const { user, partner, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [unlockAt, setUnlockAt] = useState('');
  const [saving, setSaving] = useState(false);
  const [openedCapsule, setOpenedCapsule] = useState<TimeCapsule | null>(null);

  const coupleId = couple?.id;

  const { data: capsules = [] } = useQuery({
    queryKey: ['time-capsules', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('time_capsule_previews')
        .select('*')
        .eq('couple_id', coupleId!)
        .order('unlock_at', { ascending: true });
      if (error) throw error;
      return (data as TimeCapsule[]) ?? [];
    },
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !partner || !coupleId || !title.trim() || !content.trim() || !unlockAt) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('time_capsules').insert({
        couple_id: coupleId,
        author_id: user.id,
        recipient_id: partner.id,
        title: title.trim(),
        content: content.trim(),
        unlock_at: new Date(unlockAt).toISOString(),
      });
      if (error) throw error;

      await supabase.from('notifications').insert({
        user_id: partner.id,
        couple_id: coupleId,
        actor_id: user.id,
        type: 'time_capsule',
        title: '💌 Có một bức thư hẹn giờ mới!',
        body: `"${title.trim()}" sẽ mở khóa vào ${formatViDate(unlockAt)}.`,
        action_url: '/capsule',
      });

      setTitle('');
      setContent('');
      setUnlockAt('');
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['time-capsules', coupleId] });
      playCuteSound('sparkle');
      addToast({ title: 'Đã niêm phong thư gửi tương lai!', variant: 'love' });
    } catch (err) {
      addToast({ title: 'Lỗi', description: (err as Error).message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleOpenCapsule = async (c: TimeCapsule) => {
    if (!c.is_unlocked && c.author_id !== user?.id) {
      addToast({
        title: 'Chưa đến ngày mở khóa 🔒',
        description: `Bức thư sẽ mở vào ${formatViDate(c.unlock_at, 'dd/MM/yyyy HH:mm')}`,
        variant: 'default',
      });
      return;
    }
    if (c.is_unlocked && !c.opened_at && c.recipient_id === user?.id) {
      await supabase
        .from('time_capsules')
        .update({ opened_at: new Date().toISOString() })
        .eq('id', c.id);
      queryClient.invalidateQueries({ queryKey: ['time-capsules', coupleId] });
    }
    playCuteSound('heart');
    setOpenedCapsule(c);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('time_capsules').delete().eq('id', id);
    queryClient.invalidateQueries({ queryKey: ['time-capsules', coupleId] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Thư gửi tương lai</h1>
          <p className="text-xs text-slate-500">
            Niêm phong lời nhắn ngọt ngào và chỉ mở khi đến đúng ngày hẹn
          </p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Viết thư
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {capsules.map((c) => {
          const canRead = c.is_unlocked || c.author_id === user?.id;
          return (
            <Card
              key={c.id}
              onClick={() => handleOpenCapsule(c)}
              className="cursor-pointer hover:border-rose-300 transition-colors space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                      c.is_unlocked
                        ? 'bg-rose-100 text-rose-500'
                        : 'bg-lavender-100 text-lavender-500'
                    }`}
                  >
                    {c.is_unlocked ? <MailOpen className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">{c.title}</h3>
                    <p className="text-[11px] text-slate-500">
                      {c.author_id === user?.id ? 'Bạn gửi' : `${partner?.display_name} gửi`} •{' '}
                      {c.is_unlocked ? 'Đã mở khóa' : `Mở ngày ${formatViDate(c.unlock_at)}`}
                    </p>
                  </div>
                </div>
                {c.author_id === user?.id && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(c.id);
                    }}
                    className="p-1 text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <p className="text-xs text-slate-500 line-clamp-2">
                {canRead
                  ? c.content
                  : '🔒 Bức thư đang được niêm phong cho tới ngày hẹn...'}
              </p>
            </Card>
          );
        })}
      </div>

      {capsules.length === 0 && (
        <Card className="text-center py-10 text-sm text-slate-500">
          Chưa có bức thư hẹn giờ nào. Hãy viết lá thư đầu tiên gửi người ấy trong tương lai!
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Viết thư gửi tương lai">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Input
            label="Tiêu đề bức thư"
            required
            placeholder="Gửi em của kỷ niệm 1 năm..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Input
            label="Ngày giờ mở khóa"
            type="datetime-local"
            required
            value={unlockAt}
            onChange={(e) => setUnlockAt(e.target.value)}
          />
          <Textarea
            label="Nội dung bức thư"
            required
            rows={5}
            placeholder="Những điều muốn nhắn nhủ khi ngày ấy đến..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <Button type="submit" loading={saving} className="w-full">
            <Sparkles className="h-4 w-4" />
            Niêm phong bức thư
          </Button>
        </form>
      </Modal>

      <Modal
        open={Boolean(openedCapsule)}
        onClose={() => setOpenedCapsule(null)}
        title={openedCapsule?.title}
      >
        {openedCapsule && (
          <div className="space-y-3">
            <p className="text-xs text-rose-500 font-medium">
              Mở khóa: {formatViDate(openedCapsule.unlock_at, 'dd/MM/yyyy HH:mm')}
            </p>
            <div className="rounded-2xl bg-rose-50/70 dark:bg-white/5 p-4 text-sm whitespace-pre-wrap leading-relaxed">
              {openedCapsule.content}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
