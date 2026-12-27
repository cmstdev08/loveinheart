import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookHeart, Images, MapPinned } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { formatViDate } from '@/utils/date';
import { PrivateImage } from '@/components/common/PrivateImage';
import { Card } from '@/components/ui/Card';
import type { JournalEntry, MemoryPlace, PhotoItem } from '@/types/database';

interface TimelineItem {
  id: string;
  kind: 'journal' | 'photo' | 'place';
  date: string;
  title: string;
  subtitle?: string;
  imagePath?: string;
}

export const TimelinePage: React.FC = () => {
  const { couple } = useAuthStore();
  const coupleId = couple?.id;

  const { data: items = [] } = useQuery({
    queryKey: ['love-timeline', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const [jRes, pRes, mRes] = await Promise.all([
        supabase
          .from('journals')
          .select('*')
          .eq('couple_id', coupleId!)
          .eq('is_private', false)
          .order('entry_date', { ascending: false })
          .limit(30),
        supabase
          .from('photos')
          .select('*')
          .eq('couple_id', coupleId!)
          .order('created_at', { ascending: false })
          .limit(30),
        supabase
          .from('memory_places')
          .select('*')
          .eq('couple_id', coupleId!)
          .order('visited_at', { ascending: false })
          .limit(30),
      ]);

      const merged: TimelineItem[] = [
        ...((jRes.data as JournalEntry[]) ?? []).map((j) => ({
          id: `j-${j.id}`,
          kind: 'journal' as const,
          date: j.entry_date,
          title: j.title,
          subtitle: j.content,
        })),
        ...((pRes.data as PhotoItem[]) ?? []).map((p) => ({
          id: `p-${p.id}`,
          kind: 'photo' as const,
          date: p.created_at.slice(0, 10),
          title: p.caption || 'Khoảnh khắc được lưu lại',
          imagePath: p.storage_path,
        })),
        ...((mRes.data as MemoryPlace[]) ?? []).map((m) => ({
          id: `m-${m.id}`,
          kind: 'place' as const,
          date: m.visited_at,
          title: m.title,
          subtitle: m.note || undefined,
        })),
      ];

      return merged.sort((a, b) => b.date.localeCompare(a.date));
    },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Dòng thời gian tình yêu</h1>
        <p className="text-xs text-slate-500">
          Tổng hợp ảnh, nhật ký và những nơi hai bạn từng đi qua theo trình tự thời gian
        </p>
      </div>

      <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-rose-200 dark:before:bg-rose-900/50">
        {items.map((item) => (
          <div key={item.id} className="relative">
            <span className="absolute -left-6 top-3 h-5 w-5 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-sm">
              {item.kind === 'journal' ? (
                <BookHeart className="h-3 w-3" />
              ) : item.kind === 'photo' ? (
                <Images className="h-3 w-3" />
              ) : (
                <MapPinned className="h-3 w-3" />
              )}
            </span>

            <Card className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-rose-500">
                  {formatViDate(item.date)}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-slate-400">
                  {item.kind === 'journal' ? 'Nhật ký' : item.kind === 'photo' ? 'Ảnh' : 'Địa điểm'}
                </span>
              </div>
              <h3 className="text-sm font-semibold">{item.title}</h3>
              {item.subtitle && (
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">
                  {item.subtitle}
                </p>
              )}
              {item.imagePath && (
                <PrivateImage
                  bucket="couple-media"
                  path={item.imagePath}
                  className="rounded-2xl max-h-64 w-full object-cover"
                />
              )}
            </Card>
          </div>
        ))}

        {items.length === 0 && (
          <Card className="text-center py-10 text-sm text-slate-500">
            Chưa có dữ liệu dòng thời gian. Hãy thêm ảnh, nhật ký hoặc địa điểm kỷ niệm!
          </Card>
        )}
      </div>
    </div>
  );
};
