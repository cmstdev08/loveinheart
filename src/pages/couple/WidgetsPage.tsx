import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Heart, PawPrint, Smartphone, Timer } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { getDaysTogether, getNextAnniversaryCountdown } from '@/utils/date';
import { Avatar } from '@/components/common/Avatar';
import { Card } from '@/components/ui/Card';
import type { JournalEntry, MoodEntry, Pet } from '@/types/database';

export const WidgetsPage: React.FC = () => {
  const navigate = useNavigate();
  const { partner, couple } = useAuthStore();
  const coupleId = couple?.id;

  const { data } = useQuery({
    queryKey: ['widgets-live', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const [moodRes, petRes, journalRes] = await Promise.all([
        supabase
          .from('moods')
          .select('*')
          .eq('couple_id', coupleId!)
          .order('created_at', { ascending: false })
          .limit(2),
        supabase.from('pets').select('*').eq('couple_id', coupleId!).maybeSingle(),
        supabase
          .from('journals')
          .select('*')
          .eq('couple_id', coupleId!)
          .eq('is_private', false)
          .order('created_at', { ascending: false })
          .limit(1),
      ]);
      return {
        mood: ((moodRes.data as MoodEntry[]) ?? []).find((m) => m.user_id === partner?.id),
        pet: (petRes.data as Pet | null) ?? null,
        journal: ((journalRes.data as JournalEntry[]) ?? [])[0] ?? null,
      };
    },
  });

  const days = getDaysTogether(couple?.start_date);
  const nextAnniv = getNextAnniversaryCountdown(couple?.start_date);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-rose-500" />
            Love Widget Studio
          </h1>
          <p className="text-xs text-slate-500">
            Xem trước 8 mẫu Widget màn hình chính iPhone với dữ liệu thật của hai bạn
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* 1. Days Together */}
        <Card
          onClick={() => navigate('/home')}
          className="cursor-pointer aspect-square flex flex-col justify-between bg-gradient-to-br from-rose-500 to-pink-500 text-white border-0"
        >
          <Heart className="h-5 w-5 fill-white" />
          <div>
            <p className="text-3xl font-serif font-bold">{days}</p>
            <p className="text-[11px] opacity-90">ngày bên nhau</p>
          </div>
        </Card>

        {/* 2. Partner Avatar */}
        <Card
          onClick={() => navigate('/couple')}
          className="cursor-pointer aspect-square flex flex-col items-center justify-center gap-2 text-center"
        >
          <Avatar src={partner?.avatar_url} name={partner?.display_name || 'N'} size="lg" ring />
          <p className="text-xs font-semibold truncate w-full">{partner?.display_name || 'Người thương'}</p>
        </Card>

        {/* 3. Partner Mood */}
        <Card
          onClick={() => navigate('/mood')}
          className="cursor-pointer aspect-square flex flex-col justify-between bg-amber-50/70 dark:bg-amber-500/10"
        >
          <span className="text-3xl">{data?.mood?.emoji || '🥰'}</span>
          <div>
            <p className="text-xs font-semibold">Tâm trạng</p>
            <p className="text-[11px] text-slate-500 truncate">
              {data?.mood?.note || partner?.current_status || 'Đang nhớ bạn'}
            </p>
          </div>
        </Card>

        {/* 4. Countdown */}
        <Card
          onClick={() => navigate('/countdown')}
          className="cursor-pointer aspect-square flex flex-col justify-between bg-sky-50/70 dark:bg-sky-500/10"
        >
          <Timer className="h-5 w-5 text-sky-500" />
          <div>
            <p className="text-2xl font-bold text-sky-600">{nextAnniv.days}d</p>
            <p className="text-[11px] text-slate-500">Kỷ niệm tiếp theo</p>
          </div>
        </Card>

        {/* 5. Pet */}
        <Card
          onClick={() => navigate('/pet')}
          className="cursor-pointer aspect-square flex flex-col justify-between bg-rose-50/70 dark:bg-rose-500/10"
        >
          <PawPrint className="h-5 w-5 text-rose-500" />
          <div>
            <p className="text-sm font-bold">{data?.pet?.name || 'Mochi'}</p>
            <p className="text-[11px] text-slate-500">
              {data?.pet ? `Lv.${data.pet.level} • Vui ${data.pet.happiness}%` : 'Chưa nhận nuôi'}
            </p>
          </div>
        </Card>

        {/* 6. Quick Note */}
        <Card
          onClick={() => navigate('/chat')}
          className="cursor-pointer aspect-square flex flex-col justify-between"
        >
          <span className="text-xs font-semibold text-rose-500">💌 Lời nhắn</span>
          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">
            {partner?.current_status || 'Chạm để nhắn tin ngay với người thương!'}
          </p>
        </Card>

        {/* 7. Heart Touch */}
        <Card
          onClick={() => navigate('/touch')}
          className="cursor-pointer aspect-square flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-rose-100 to-lavender-100 dark:from-rose-950 dark:to-purple-950"
        >
          <Heart className="h-10 w-10 text-rose-500 fill-rose-500 animate-pulse-heart" />
          <span className="text-xs font-semibold text-rose-600">Chạm gửi tim</span>
        </Card>

        {/* 8. Latest Memory */}
        <Card
          onClick={() => navigate('/journal')}
          className="cursor-pointer aspect-square flex flex-col justify-between"
        >
          <span className="text-[11px] font-semibold text-lavender-500">📖 Kỷ niệm gần nhất</span>
          <p className="text-xs font-medium line-clamp-3">
            {data?.journal?.title || 'Viết trang nhật ký đầu tiên của hai bạn'}
          </p>
        </Card>
      </div>
    </div>
  );
};
