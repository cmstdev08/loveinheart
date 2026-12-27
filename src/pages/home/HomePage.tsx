import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Battery,
  BookHeart,
  CalendarHeart,
  Flame,
  Gauge,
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
import { formatViDate, getDaysTogether, getDistanceKm, getNextAnniversaryCountdown } from '@/utils/date';
import { LoveDaysCounter } from '@/components/common/LoveDaysCounter';
import { PrivateImage } from '@/components/common/PrivateImage';
import { RomanticParticles } from '@/components/common/RomanticParticles';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import type {
  BatteryStatus,
  CountdownEvent,
  JournalEntry,
  LocationEntry,
  MoodEntry,
  Pet,
  PhotoItem,
} from '@/types/database';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile, partner, couple, coupleSettings, setProfile } = useAuthStore();
  const { addToast } = useUiStore();

  const [particlesEnabled, setParticlesEnabled] = React.useState(true);

  const isPaired = couple?.status === 'active';
  const coupleId = couple?.id;

  const { data: homeData, isLoading } = useQuery({
    queryKey: ['home-summary', coupleId],
    enabled: Boolean(coupleId && isPaired),
    queryFn: async () => {
      const [moodsRes, eventsRes, journalsRes, photosRes, msgCountRes, petRes, locRes, batRes] =
        await Promise.all([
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
          supabase.from('pets').select('*').eq('couple_id', coupleId!).maybeSingle(),
          supabase
            .from('locations')
            .select('*')
            .eq('couple_id', coupleId!)
            .order('recorded_at', { ascending: false })
            .limit(10),
          supabase.from('battery_status').select('*').eq('couple_id', coupleId!),
        ]);

      return {
        moods: (moodsRes.data as MoodEntry[]) ?? [],
        events: (eventsRes.data as CountdownEvent[]) ?? [],
        journals: (journalsRes.data as JournalEntry[]) ?? [],
        photos: (photosRes.data as PhotoItem[]) ?? [],
        messageCount: msgCountRes.count ?? 0,
        pet: (petRes.data as Pet | null) ?? null,
        locations: (locRes.data as LocationEntry[]) ?? [],
        batteries: (batRes.data as BatteryStatus[]) ?? [],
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
  const myLoc = homeData?.locations.find((l) => l.user_id === user?.id);
  const partnerLoc = homeData?.locations.find((l) => l.user_id === partner?.id);
  const partnerBat = homeData?.batteries.find((b) => b.user_id === partner?.id);
  const distanceKm =
    myLoc && partnerLoc
      ? getDistanceKm(myLoc.latitude, myLoc.longitude, partnerLoc.latitude, partnerLoc.longitude)
      : null;

  const updateLiveStatus = async (status: string) => {
    if (!user) return;
    const { data } = await supabase
      .from('profiles')
      .update({ current_status: status, status_updated_at: new Date().toISOString() })
      .eq('id', user.id)
      .select()
      .single();
    if (data) setProfile(data);
    addToast({ title: `Trạng thái: ${status}`, variant: 'love' });
  };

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
    <>
      <RomanticParticles enabled={particlesEnabled} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 relative z-20">
      {/* Left 2 Columns (Fernwhistle Main Feed) */}
      <div className="lg:col-span-2 space-y-6">
        {/* Quick Links Row */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Truy cập nhanh</h2>
            <button
              onClick={() => setParticlesEnabled((p) => !p)}
              className="text-[11px] px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-500 font-medium"
            >
              {particlesEnabled ? '🌸 Tắt hoa rơi' : '🌸 Bật hoa rơi'}
            </button>
          </div>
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

        {/* Dedicated Love Days Counter Hero */}
        {couple && (
          <LoveDaysCounter
            couple={couple}
            profile={profile}
            partner={partner ?? null}
            partnerMood={partnerMood}
            wallpaperPath={coupleSettings?.home_wallpaper_url}
            onSendHeart={sendQuickHeart}
            onEditDate={() => navigate('/couple')}
          />
        )}

        {/* Bump Live Status Pills */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Trạng thái hiện tại của bạn
            </span>
            {partner?.current_status && (
              <span className="text-[11px] text-rose-500 font-medium">
                {partner.display_name}: {partner.current_status}
              </span>
            )}
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {[
              '🥰 Đang nhớ bạn',
              '💼 Đang làm việc',
              '🚗 Đang đi đường',
              '🎧 Đang nghe nhạc',
              '☕ Đang chill',
              '🍽️ Đang ăn cơm',
              '😴 Sắp đi ngủ',
            ].map((st) => (
              <button
                key={st}
                onClick={() => updateLiveStatus(st)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium shrink-0 border transition-colors ${
                  profile?.current_status === st
                    ? 'bg-rose-500 text-white border-rose-500'
                    : 'bg-white dark:bg-[#151917] border-rose-100 dark:border-[#232926] hover:bg-rose-50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </section>

        {/* Love8 2x2 Quick Widgets Grid */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            onClick={() => navigate('/location')}
            className="glass-card rounded-2xl p-3.5 text-left hover:border-rose-300 transition-colors space-y-1.5"
          >
            <div className="flex items-center justify-between text-rose-500">
              <MapPin className="h-4 w-4" />
              <span className="text-[10px] font-semibold">Khoảng cách</span>
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              {distanceKm !== null ? `${distanceKm.toFixed(1)} km` : 'Mở bản đồ'}
            </p>
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <Gauge className="h-3 w-3" />
              {Math.round(partnerLoc?.speed_kmh ?? 0)} km/h
            </p>
          </button>

          <button
            onClick={() => navigate('/location')}
            className="glass-card rounded-2xl p-3.5 text-left hover:border-rose-300 transition-colors space-y-1.5"
          >
            <div className="flex items-center justify-between text-emerald-500">
              <Battery className="h-4 w-4" />
              <span className="text-[10px] font-semibold">Love Battery</span>
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              {partnerBat?.is_supported && partnerBat.level !== null
                ? `${partnerBat.level}%`
                : 'Chưa hỗ trợ'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {partner?.display_name || 'Người thương'}
            </p>
          </button>

          <button
            onClick={() => navigate('/pet')}
            className="glass-card rounded-2xl p-3.5 text-left hover:border-rose-300 transition-colors space-y-1.5"
          >
            <div className="flex items-center justify-between text-amber-500">
              <PawPrint className="h-4 w-4" />
              <span className="text-[10px] font-semibold">Thú cưng</span>
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white truncate">
              {homeData?.pet ? homeData.pet.name : 'Nhận nuôi'}
            </p>
            <p className="text-[11px] text-slate-500">
              {homeData?.pet ? `Lv.${homeData.pet.level} • Vui ${homeData.pet.happiness}%` : 'Chưa có bé nào'}
            </p>
          </button>

          <button
            onClick={() => navigate('/countdown')}
            className="glass-card rounded-2xl p-3.5 text-left hover:border-rose-300 transition-colors space-y-1.5"
          >
            <div className="flex items-center justify-between text-sky-500">
              <Timer className="h-4 w-4" />
              <span className="text-[10px] font-semibold">Kỷ niệm</span>
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              {nextAnniv.days} ngày
            </p>
            <p className="text-[11px] text-slate-500 truncate">Đến kỷ niệm tiếp</p>
          </button>
        </section>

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
    </>
  );
};
