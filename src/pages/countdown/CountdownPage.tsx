import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, Plus, Timer, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatViDate } from '@/utils/date';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import type { CountdownEvent } from '@/types/database';

function getTimeLeft(targetIso: string) {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, passed: true };
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    passed: false,
  };
}

export const CountdownPage: React.FC = () => {
  const { user, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [, setTick] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CountdownEvent['category']>('anniversary');
  const [targetAt, setTargetAt] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const { data: events = [] } = useQuery({
    queryKey: ['events', couple?.id],
    enabled: Boolean(couple?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('couple_id', couple!.id)
        .order('target_at', { ascending: true });
      if (error) throw error;
      return (data as CountdownEvent[]) ?? [];
    },
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !user || !title.trim() || !targetAt) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('events').insert({
        couple_id: couple.id,
        created_by: user.id,
        title: title.trim(),
        category,
        target_at: new Date(targetAt).toISOString(),
        note: note.trim(),
      });
      if (error) throw error;
      setModalOpen(false);
      setTitle('');
      setNote('');
      queryClient.invalidateQueries({ queryKey: ['events', couple.id] });
      addToast({ title: 'Đã thêm sự kiện đếm ngược', variant: 'success' });
    } catch (err) {
      addToast({ title: 'Lỗi', description: (err as Error).message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const toggleNotify = async (ev: CountdownEvent) => {
    await supabase.from('events').update({ notify_enabled: !ev.notify_enabled }).eq('id', ev.id);
    queryClient.invalidateQueries({ queryKey: ['events', couple?.id] });
  };

  const deleteEvent = async (id: string) => {
    await supabase.from('events').delete().eq('id', id);
    queryClient.invalidateQueries({ queryKey: ['events', couple?.id] });
    addToast({ title: 'Đã xóa sự kiện', variant: 'default' });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Đếm ngược sự kiện</h1>
          <p className="text-xs text-slate-500">Theo dõi từng giây đến ngày đặc biệt của hai bạn</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Tạo sự kiện
        </Button>
      </div>

      <div className="space-y-3">
        {events.map((ev) => {
          const left = getTimeLeft(ev.target_at);
          return (
            <Card key={ev.id} className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-fern-50 dark:bg-fern-600/20 text-fern-600 flex items-center justify-center">
                    <Timer className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                      {ev.title}
                    </h3>
                    <p className="text-xs text-slate-500">{formatViDate(ev.target_at, 'dd/MM/yyyy HH:mm')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleNotify(ev)}
                    className="p-2 rounded-xl hover:bg-[#f5f6f4] dark:hover:bg-slate-800 text-slate-500"
                    title="Bật/tắt thông báo"
                  >
                    {ev.notify_enabled ? (
                      <Bell className="h-4 w-4 text-fern-600" />
                    ) : (
                      <BellOff className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    onClick={() => deleteEvent(ev.id)}
                    className="p-2 rounded-xl hover:bg-red-50 text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {left.passed ? (
                <div className="rounded-xl bg-[#f5f6f4] dark:bg-[#1a1f1c] px-3 py-2 text-xs text-slate-500">
                  Sự kiện này đã diễn ra 🎉
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { val: left.days, label: 'Ngày' },
                    { val: left.hours, label: 'Giờ' },
                    { val: left.minutes, label: 'Phút' },
                    { val: left.seconds, label: 'Giây' },
                  ].map((unit) => (
                    <div
                      key={unit.label}
                      className="rounded-xl bg-[#fafaf9] dark:bg-[#1a1f1c] border border-[#e8eae6] dark:border-[#232926] py-2"
                    >
                      <p className="text-lg font-bold text-fern-600 dark:text-fern-200 tabular-nums">
                        {String(unit.val).padStart(2, '0')}
                      </p>
                      <p className="text-[10px] text-slate-500">{unit.label}</p>
                    </div>
                  ))}
                </div>
              )}

              {ev.note && <p className="text-xs text-slate-500">{ev.note}</p>}
            </Card>
          );
        })}

        {events.length === 0 && (
          <Card className="text-center py-10 text-sm text-slate-500">
            Chưa có sự kiện nào. Nhấn "Tạo sự kiện" để bắt đầu đếm ngược!
          </Card>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Thêm sự kiện đếm ngược">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Input
            label="Tên sự kiện"
            required
            placeholder="VD: Sinh nhật người ấy, Kỷ niệm 1 năm..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Loại sự kiện
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CountdownEvent['category'])}
              className="w-full rounded-xl border border-[#e8eae6] dark:border-[#2a312d] bg-[#fafaf9] dark:bg-[#151917] px-3.5 py-2.5 text-sm"
            >
              <option value="anniversary">Ngày kỷ niệm</option>
              <option value="birthday">Sinh nhật</option>
              <option value="valentine">Valentine</option>
              <option value="meetup">Ngày gặp nhau</option>
              <option value="trip">Chuyến du lịch</option>
              <option value="holiday">Ngày lễ</option>
              <option value="special">Sự kiện đặc biệt</option>
            </select>
          </div>
          <Input
            label="Thời gian diễn ra"
            type="datetime-local"
            required
            value={targetAt}
            onChange={(e) => setTargetAt(e.target.value)}
          />
          <Textarea
            label="Ghi chú"
            rows={2}
            placeholder="Lời nhắn hoặc kế hoạch..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button type="submit" loading={saving} className="w-full">
            Lưu sự kiện
          </Button>
        </form>
      </Modal>
    </div>
  );
};
