import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookHeart, Lock, MapPin, Plus, Search, Star, Trash2, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatViDate } from '@/utils/date';
import { uploadPrivateFile, validateMediaFile } from '@/utils/media';
import { PrivateImage } from '@/components/common/PrivateImage';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import type { JournalEntry } from '@/types/database';

export const JournalPage: React.FC = () => {
  const { user, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'shared' | 'private'>('shared');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [locationName, setLocationName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [isMilestone, setIsMilestone] = useState(false);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: journals = [] } = useQuery({
    queryKey: ['journals', couple?.id],
    enabled: Boolean(couple?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('journals')
        .select('*, media:journal_media(*)')
        .eq('couple_id', couple!.id)
        .order('entry_date', { ascending: false });
      if (error) throw error;
      return (data as JournalEntry[]) ?? [];
    },
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !couple) return;
    setSaving(true);
    try {
      const { data: entry, error } = await supabase
        .from('journals')
        .insert({
          couple_id: couple.id,
          author_id: user.id,
          title: title.trim(),
          content: content.trim(),
          entry_date: entryDate,
          location_name: locationName.trim() || null,
          is_private: isPrivate,
          is_milestone: isMilestone,
        })
        .select()
        .single();
      if (error) throw error;

      if (mediaFile && entry) {
        const uploaded = await uploadPrivateFile({
          bucket: 'journal-media',
          folder: couple.id,
          file: mediaFile,
        });
        await supabase.from('journal_media').insert({
          journal_id: entry.id,
          couple_id: couple.id,
          uploader_id: user.id,
          storage_path: uploaded.path,
          media_type: mediaFile.type.startsWith('video/') ? 'video' : 'image',
        });
      }

      setModalOpen(false);
      setTitle('');
      setContent('');
      setLocationName('');
      setMediaFile(null);
      queryClient.invalidateQueries({ queryKey: ['journals', couple.id] });
      addToast({ title: 'Đã lưu trang nhật ký mới', variant: 'love' });
    } catch (err) {
      addToast({ title: 'Lỗi lưu nhật ký', description: (err as Error).message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await supabase.from('journals').delete().eq('id', id);
    queryClient.invalidateQueries({ queryKey: ['journals', couple?.id] });
    addToast({ title: 'Đã xóa nhật ký', variant: 'default' });
  };

  const visible = journals.filter((j) => {
    if (tab === 'shared' && j.is_private) return false;
    if (tab === 'private' && !j.is_private) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return j.title.toLowerCase().includes(q) || j.content.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Nhật ký tình yêu</h1>
          <p className="text-xs text-slate-500">Lưu giữ dòng cảm xúc chung và góc riêng tư</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Viết nhật ký
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
        <div className="inline-flex rounded-xl bg-[#f5f6f4] dark:bg-[#151917] p-1 border border-[#e8eae6] dark:border-[#232926]">
          <button
            onClick={() => setTab('shared')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
              tab === 'shared' ? 'bg-white dark:bg-[#232926] shadow-sm text-fern-600' : 'text-slate-500'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Nhật ký chung
          </button>
          <button
            onClick={() => setTab('private')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
              tab === 'private' ? 'bg-white dark:bg-[#232926] shadow-sm text-fern-600' : 'text-slate-500'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            Riêng tư cá nhân
          </button>
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm nhật ký..."
            className="w-full rounded-xl border border-[#e8eae6] dark:border-[#232926] bg-white dark:bg-[#151917] pl-9 pr-3 py-2 text-xs focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-3">
        {visible.map((j) => (
          <Card key={j.id} className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center">
                  <BookHeart className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-semibold text-sm">{j.title}</h3>
                    {j.is_milestone && <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />}
                  </div>
                  <p className="text-[11px] text-slate-500 flex items-center gap-2">
                    <span>{formatViDate(j.entry_date)}</span>
                    {j.location_name && (
                      <span className="inline-flex items-center gap-0.5">
                        <MapPin className="h-3 w-3" />
                        {j.location_name}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              {j.author_id === user?.id && (
                <button
                  onClick={() => handleDelete(j.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
              {j.content}
            </p>
            {j.media?.map((m) => (
              <PrivateImage
                key={m.id}
                bucket="journal-media"
                path={m.storage_path}
                className="rounded-xl max-h-72 w-full object-cover"
              />
            ))}
          </Card>
        ))}

        {visible.length === 0 && (
          <Card className="text-center py-10 text-sm text-slate-500">
            Chưa có trang nhật ký nào trong mục này.
          </Card>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Viết nhật ký mới">
        <form onSubmit={handleSave} className="space-y-3.5">
          <Input
            label="Tiêu đề"
            required
            placeholder="Ngày nắng đẹp cùng nhau..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Textarea
            label="Nội dung"
            required
            rows={4}
            placeholder="Ghi lại điều bạn muốn nhớ mãi..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Ngày"
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
            />
            <Input
              label="Địa điểm"
              placeholder="Hà Nội, Đà Lạt..."
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Đính kèm ảnh
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const err = validateMediaFile(f, 'image');
                if (err) {
                  addToast({ title: err, variant: 'error' });
                  return;
                }
                setMediaFile(f);
              }}
              className="block w-full text-xs text-slate-500"
            />
          </div>
          <div className="flex items-center gap-4 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
              />
              <span>Chỉ mình tôi xem (Riêng tư)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isMilestone}
                onChange={(e) => setIsMilestone(e.target.checked)}
              />
              <span>Đánh dấu kỷ niệm</span>
            </label>
          </div>
          <Button type="submit" loading={saving} className="w-full">
            Lưu nhật ký
          </Button>
        </form>
      </Modal>
    </div>
  );
};
