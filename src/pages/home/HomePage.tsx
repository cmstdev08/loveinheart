import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BookHeart,
  CalendarHeart,
  Flame,
  Heart,
  Images,
  Link2,
  MapPin,
  MessageCircleHeart,
  PawPrint,
  Sparkles,
  Timer,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatViDate, getDaysTogether, getNextAnniversaryCountdown } from '@/utils/date';
import { Avatar } from '@/components/common/Avatar';
import { PrivateImage } from '@/components/common/PrivateImage';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import type { CountdownEvent, JournalEntry, MoodEntry, PhotoItem } from '@/types/database';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile, partner, couple } = useAuthStore();
  const { addToast } = useUiStore();

  const isPaired = couple?.status === 'active' && Boolean(partner);
  const coupleId = couple?.id;

  const { data: homeData, isLoading } = useQuery({
    queryKey: ['home-summary', coupleId],
    enabled: Boolean(coupleId && isPaired),
    queryFn: async () => {
      const [moodsRes, eventsRes, journalsRes, photosRes, msgCountRes] = await Promise.all([
        supabase
          .from('moods')
          .select('*')
          .eq('couple_id', coupleId!)
          .order('created_at', { ascending: false })
          .limit(4),
        supabase
          .from('events')
          .select('*')
          .eq('couple_id', coupleId!)
          .gte('target_at', new Date().toISOString())
          .order('target_at', { ascending: true })
          .limit(3),
        supabase
          .from('journals')
          .select('*')
          .eq('couple_id', coupleId!)
          .eq('is_private', false)
          .order('created_at', { ascending: false })
          .limit(3),
        supabase
          .from('photos')
          .select('*')
          .eq('couple_id', coupleId!)
          .order('created_at', { ascending: false })
          .limit(4),
        supabase
          .from('messages')
          .select('id', { count: 'exact', head: true })
          .eq('couple_id', coupleId!),
      ]);

      return {
        moods: (moodsRes.data as MoodEntry[]) ?? [],
        events: (eventsRes.data as CountdownEvent[]) ?? [],
        journals: (journalsRes.data as JournalEntry[]) ?? [],
        photos: (photosRes.data as PhotoItem[]) ?? [],
        messageCount: msgCountRes.count ?? 0,
      };
    },
  });

  const sendQuickHeart = async () => {
    if (!user || !partner || !coupleId) return;
    const { error } = await supabase.from('interactions').insert({
      couple_id: coupleId,
      sender_id: user.id,
      receiver_id: partner.id,
      touch_type: 'heart',
      message: 'Gửi bạn một nhịp đập trái tim ❤️',
    });
    if (error) {
      addToast({ title: 'Không thể gửi', description: error.message, variant: 'error' });
    } else {
      addToast({ title: `Đã gửi trái tim đến ${partner.display_name}!`, variant: 'love' });
    }
  };

  if (!isPaired) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <Card className="text-center space-y-5 p-8">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-[#ebf0ec] text-fern-600 flex items-center justify-center">
            <Link2 className="h-8 w-8" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Kết nối với người thương
            </h1>
            <p className="text-sm text-slate-500">
              Bạn chưa ghép đôi. Hãy tạo mã mời hoặc nhập mã từ người ấy để mở khóa không gian riêng
              tư của hai bạn.
            </p>
          </div>
          <Button onClick={() => navigate('/couple')} className="w-full" size="lg">
            <Heart className="h-4 w-4 fill-white" />
            Bắt đầu ghép đôi
          </Button>
        </Card>
      </div>
    );
  }

  const daysTogether = getDaysTogether(couple?.start_date);
  const nextAnniv = getNextAnniversaryCountdown(couple?.start_date);
  const partnerMood = homeData?.moods.find((m) => m.user_id === partner?.id);

  const quickPills = [
    { to: '/chat', label: 'Nhắn tin', short: 'Ch', bg: 'bg-sky-600', icon: MessageCircleHeart },
    { to: '/location', label: 'Vị trí', short: 'Vt', bg: 'bg-fern-600', icon: MapPin },
    { to: '/touch', label: 'Love Touch', short: 'Lt', bg: 'bg-rose-500', icon: Sparkles },
    { to: '/pet', label: 'Thú cưng', short: 'Pt', bg: 'bg-amber-600', icon: PawPrint },
    { to: '/mood', label: 'Cảm xúc', short: 'Md', bg: 'bg-purple-600', icon: Heart },
  ];

  const milestones = [
    { label: '7d', unlocked: daysTogether >= 7, bg: 'bg-amber-100 text-amber-700' },
    { label: '30d', unlocked: daysTogether >= 30, bg: 'bg-sky-100 text-sky-700' },
    { label: '100d', unlocked: daysTogether >= 100, bg: 'bg-emerald-100 text-emerald-700' },
    { label: '365d', unlocked: daysTogether >= 365, bg: 'bg-rose-100 text-rose-700' },
    { label: 'Ảnh', unlocked: (homeData?.photos.length ?? 0) > 0, bg: 'bg-lavender-100 text-lavender-500' },
    { label: 'Nhật ký', unlocked: (homeData?.journals.length ?? 0) > 0, bg: 'bg-orange-100 text-orange-700' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left 2 Columns (Fernwhistle Main Feed) */}
      <div className="lg:col-span-2 space-y-6">
        {/* Quick Links Row */}
        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Truy cập nhanh</h2>
          <div className="flex flex-wrap gap-2">
            {quickPills.map((pill) => (
              <button
                key={pill.to}
                onClick={() => navigate(pill.to)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#e8eae6] dark:border-[#232926] bg-white dark:bg-[#151917] hover:bg-[#f5f6f4] dark:hover:bg-[#1c221f] text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
              >
                <span className={`h-5 w-5 rounded-md ${pill.bg} text-white text-[10px] font-bold flex items-center justify-center`}>
                  {pill.short}
                </span>
                {pill.label}
              </button>
            ))}
          </div>
        </section>

        {/* Couple Hero Card */}
        <Card className="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex items-center -space-x-3">
                <Avatar src={profile?.avatar_url} name={profile?.display_name} size="lg" ring />
                <div className="z-10 h-7 w-7 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-sm animate-pulse-heart">
                  <Heart className="h-3.5 w-3.5 fill-white" />
                </div>
                <Avatar src={partner?.avatar_url} name={partner?.display_name} size="lg" ring />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                  {couple?.name || `${profile?.display_name} & ${partner?.display_name}`}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bên nhau <span className="font-semibold text-fern-600">{daysTogether} ngày</span> • Kỷ
                  niệm tiếp theo còn {nextAnniv.days} ngày
                </p>
                {partnerMood && (
                  <p className="text-xs text-rose-500 mt-1">
                    {partner?.display_name}: {partnerMood.emoji}{' '}
                    {partnerMood.note || 'Đang cập nhật tâm trạng'}
                  </p>
                )}
              </div>
            </div>
            <Button variant="soft" size="sm" onClick={sendQuickHeart} className="shrink-0">
              <Heart className="h-4 w-4 fill-rose-500" />
              Gửi trái tim
            </Button>
          </div>
        </Card>

        {/* Fernwhistle Card List: Recent Journals & Upcoming Countdowns */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Hoạt động & Kỷ niệm gần đây
            </h2>
            <button
              onClick={() => navigate('/journal')}
              className="text-xs font-medium text-fern-600 hover:underline"
            >
              Xem nhật ký
            </button>
          </div>

          {isLoading ? (
            <div className="space-y-2.5">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : (
            <div className="space-y-2.5">
              {homeData?.events.map((ev) => (
                <button
                  key={ev.id}
                  onClick={() => navigate('/countdown')}
                  className="w-full text-left glass-card rounded-2xl p-3.5 flex items-center gap-3.5 hover:border-fern-500/40 transition-colors"
                >
                  <div className="h-11 w-11 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 flex items-center justify-center shrink-0">
                    <Timer className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {ev.title}
                    </p>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <CalendarHeart className="h-3.5 w-3.5" />
                      Đếm ngược đến {formatViDate(ev.target_at)}
                    </p>
                  </div>
                </button>
              ))}

              {homeData?.journals.map((j) => (
                <button
                  key={j.id}
                  onClick={() => navigate('/journal')}
                  className="w-full text-left glass-card rounded-2xl p-3.5 flex items-center gap-3.5 hover:border-fern-500/40 transition-colors"
                >
                  <div className="h-11 w-11 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                    <BookHeart className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {j.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {formatViDate(j.entry_date)} • {j.content}
                    </p>
                  </div>
                </button>
              ))}

              {(homeData?.events.length ?? 0) === 0 && (homeData?.journals.length ?? 0) === 0 && (
                <Card className="text-center py-6 text-xs text-slate-500">
                  Chưa có hoạt động nào. Hãy viết dòng nhật ký đầu tiên hoặc tạo sự kiện đếm ngược!
                </Card>
              )}
            </div>
          )}
        </section>

        {/* Recent Shared Photos */}
        {(homeData?.photos.length ?? 0) > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Ảnh mới chia sẻ
              </h2>
              <button
                onClick={() => navigate('/gallery')}
                className="text-xs font-medium text-fern-600 hover:underline flex items-center gap-1"
              >
                <Images className="h-3.5 w-3.5" />
                Thư viện
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {homeData?.photos.map((photo) => (
                <button
                  key={photo.id}
                  onClick={() => navigate('/gallery')}
                  className="aspect-square rounded-2xl overflow-hidden border border-[#e8eae6] dark:border-[#232926]"
                >
                  <PrivateImage
                    bucket="couple-media"
                    path={photo.storage_path}
                    alt={photo.caption || 'Kỷ niệm'}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Right Column (Fernwhistle Achievements & Statistics) */}
      <div className="space-y-5">
        <Card className="space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Cột mốc tình yêu</h3>
          <div className="grid grid-cols-4 sm:grid-cols-3 gap-3 justify-items-center">
            {milestones.map((m) => (
              <div key={m.label} className="flex flex-col items-center gap-1">
                <div
                  className={`hex-badge h-14 w-12 flex items-center justify-center text-xs font-bold transition-opacity ${
                    m.unlocked ? m.bg : 'bg-[#f5f6f4] dark:bg-[#1c221f] text-slate-400 opacity-50'
                  }`}
                >
                  {m.label}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Thống kê cặp đôi</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[11px] text-slate-500">Ngày bên nhau</p>
              <p className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5 mt-0.5">
                <Flame className="h-4 w-4 text-amber-500 fill-amber-500" />
                {daysTogether}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Kỷ niệm tiếp</p>
              <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                {nextAnniv.days} ngày
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Tin nhắn</p>
              <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                {homeData?.messageCount ?? 0}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Ảnh kỷ niệm</p>
              <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                {homeData?.photos.length ?? 0}+
              </p>
            </div>
          </div>
        </Card>

        <p className="text-center text-xs text-slate-400">
          Yêu nhau từ {couple?.start_date ? formatViDate(couple.start_date) : '—'}
        </p>
      </div>
    </div>
  );
};
