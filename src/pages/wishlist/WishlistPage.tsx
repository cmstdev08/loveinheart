import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import type { WishlistItem } from '@/types/database';

const CATEGORIES = [
  { id: 'place', label: 'Địa điểm muốn đi' },
  { id: 'food', label: 'Món ăn muốn thử' },
  { id: 'movie', label: 'Phim muốn xem' },
  { id: 'gift', label: 'Quà muốn tặng' },
  { id: 'activity', label: 'Việc làm cùng nhau' },
] as const;

export const WishlistPage: React.FC = () => {
  const { user, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<string>('place');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');

  const { data: items = [] } = useQuery({
    queryKey: ['wishlist-items', couple?.id],
    enabled: Boolean(couple?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('wishlist_items')
        .select('*')
        .eq('couple_id', couple!.id)
        .order('is_completed', { ascending: true })
        .order('created_at', { ascending: false });
      return (data as WishlistItem[]) ?? [];
    },
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !couple || !title.trim()) return;

    // Ensure a wishlist container exists for the category
    let { data: list } = await supabase
      .from('wishlists')
      .select('id')
      .eq('couple_id', couple.id)
      .eq('category', category)
      .maybeSingle();

    if (!list) {
      const { data: created } = await supabase
        .from('wishlists')
        .insert({
          couple_id: couple.id,
          created_by: user.id,
          title: CATEGORIES.find((c) => c.id === category)?.label || 'Wishlist',
          category,
        })
        .select('id')
        .single();
      list = created;
    }

    if (!list) return;

    await supabase.from('wishlist_items').insert({
      wishlist_id: list.id,
      couple_id: couple.id,
      created_by: user.id,
      title: title.trim(),
      note: note.trim(),
      priority,
    });

    setTitle('');
    setNote('');
    setModalOpen(false);
    queryClient.invalidateQueries({ queryKey: ['wishlist-items', couple.id] });
    addToast({ title: 'Đã thêm vào danh sách mong muốn', variant: 'success' });
  };

  const toggleDone = async (item: WishlistItem) => {
    await supabase
      .from('wishlist_items')
      .update({
        is_completed: !item.is_completed,
        completed_at: !item.is_completed ? new Date().toISOString() : null,
      })
      .eq('id', item.id);
    queryClient.invalidateQueries({ queryKey: ['wishlist-items', couple?.id] });
  };

  const deleteItem = async (id: string) => {
    await supabase.from('wishlist_items').delete().eq('id', id);
    queryClient.invalidateQueries({ queryKey: ['wishlist-items', couple?.id] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Danh sách mong muốn</h1>
          <p className="text-xs text-slate-500">Những điều hai bạn muốn cùng nhau thực hiện</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Thêm mục
        </Button>
      </div>

      <div className="space-y-2.5">
        {items.map((item) => (
          <Card key={item.id} className="flex items-center justify-between gap-3">
            <button
              onClick={() => toggleDone(item)}
              className="flex items-start gap-3 text-left flex-1"
            >
              {item.is_completed ? (
                <CheckCircle2 className="h-5 w-5 text-fern-600 shrink-0 mt-0.5" />
              ) : (
                <Circle className="h-5 w-5 text-slate-300 shrink-0 mt-0.5" />
              )}
              <div>
                <p
                  className={`text-sm font-medium ${
                    item.is_completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {item.title}
                </p>
                {item.note && <p className="text-xs text-slate-500 mt-0.5">{item.note}</p>}
              </div>
            </button>
            <div className="flex items-center gap-2">
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                  item.priority === 'high'
                    ? 'bg-rose-100 text-rose-600'
                    : item.priority === 'medium'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {item.priority === 'high' ? 'Ưu tiên' : item.priority === 'medium' ? 'Vừa' : 'Thấp'}
              </span>
              <button onClick={() => deleteItem(item.id)} className="text-slate-400 hover:text-red-500">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </Card>
        ))}

        {items.length === 0 && (
          <Card className="text-center py-10 text-sm text-slate-500">
            Danh sách trống. Hãy thêm địa điểm du lịch, món ăn hoặc bộ phim muốn xem cùng nhau!
          </Card>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Thêm mong muốn mới">
        <form onSubmit={handleAdd} className="space-y-3.5">
          <Input
            label="Tên mong muốn"
            required
            placeholder="Đi Đà Lạt ngắm hoa mai anh đào..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600">Phân loại</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#e8eae6] dark:border-[#2a312d] bg-[#fafaf9] dark:bg-[#151917] px-3 py-2.5 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600">Độ ưu tiên</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
                className="w-full rounded-xl border border-[#e8eae6] dark:border-[#2a312d] bg-[#fafaf9] dark:bg-[#151917] px-3 py-2.5 text-sm"
              >
                <option value="high">Cao</option>
                <option value="medium">Trung bình</option>
                <option value="low">Thấp</option>
              </select>
            </div>
          </div>
          <Input
            label="Ghi chú"
            placeholder="Chi tiết thêm..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button type="submit" className="w-full">
            Thêm vào danh sách
          </Button>
        </form>
      </Modal>
    </div>
  );
};
