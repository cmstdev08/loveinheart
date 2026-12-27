import React, { useEffect, useRef, useState } from 'react';
import { CalendarHeart, Camera, Download, Heart, Sparkles } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatViDate, getDetailedLoveDuration } from '@/utils/date';
import { createSignedUrl, uploadPrivateFile, validateMediaFile } from '@/utils/media';
import { playCuteSound } from '@/utils/sound';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { Couple, Profile } from '@/types/database';

interface LoveDaysCounterProps {
  couple: Couple;
  profile: Profile | null;
  partner: Profile | null;
  partnerMood?: { emoji: string; note: string | null } | null;
  wallpaperPath?: string | null;
  onSendHeart: () => void;
  onEditDate: () => void;
  onWallpaperUpdated?: () => void;
}

export const LoveDaysCounter: React.FC<LoveDaysCounterProps> = ({
  couple,
  profile,
  partner,
  partnerMood,
  wallpaperPath,
  onSendHeart,
  onEditDate,
  onWallpaperUpdated,
}) => {
  const { addToast } = useUiStore();
  const { user } = useAuthStore();
  const [, setTick] = useState(0);
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null);
  const [uploadingBg, setUploadingBg] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    if (!wallpaperPath) {
      setWallpaperUrl(null);
      return;
    }
    createSignedUrl('couple-media', wallpaperPath).then((url) => {
      if (active) setWallpaperUrl(url);
    });
    return () => {
      active = false;
    };
  }, [wallpaperPath]);

  const d = getDetailedLoveDuration(couple.start_date);
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (d.progressPct / 100) * circumference;

  const handleWallpaperUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const err = validateMediaFile(file, 'image');
    if (err) {
      addToast({ title: err, variant: 'error' });
      return;
    }
    setUploadingBg(true);
    try {
      const uploaded = await uploadPrivateFile({
        bucket: 'couple-media',
        folder: couple.id,
        file,
        compress: true,
      });
      await supabase
        .from('couple_settings')
        .update({ home_wallpaper_url: uploaded.path })
        .eq('couple_id', couple.id);
      onWallpaperUpdated?.();
      addToast({ title: 'Đã cập nhật ảnh nền cặp đôi!', variant: 'love' });
    } catch (uploadErr) {
      addToast({ title: 'Lỗi tải ảnh nền', description: (uploadErr as Error).message, variant: 'error' });
    } finally {
      setUploadingBg(false);
      e.target.value = '';
    }
  };

  const downloadMilestoneCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, '#fff1f3');
    grad.addColorStop(0.5, '#ffe4e8');
    grad.addColorStop(1, '#f6f4ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.fillStyle = '#e11d4f';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOVE IN HEART', 540, 180);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 56px serif';
    ctx.fillText(
      `${profile?.display_name || 'Bạn'}  ❤️  ${partner?.display_name || 'Người thương'}`,
      540,
      340
    );

    ctx.fillStyle = '#e11d4f';
    ctx.font = 'bold 210px serif';
    ctx.fillText(`${d.totalDays}`, 540, 680);

    ctx.fillStyle = '#475569';
    ctx.font = '600 44px sans-serif';
    ctx.fillText('NGÀY BÊN NHAU', 540, 770);

    ctx.fillStyle = '#64748b';
    ctx.font = '36px sans-serif';
    ctx.fillText(`Kể từ ngày ${formatViDate(couple.start_date)}`, 540, 920);
    ctx.fillText(`Cột mốc tiếp theo: ${d.nextMilestone} ngày (${d.progressPct}%)`, 540, 990);

    const a = document.createElement('a');
    a.download = `love-in-heart-${d.totalDays}-days.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    playCuteSound('sparkle');
    addToast({ title: 'Đã tải thiệp kỷ niệm!', variant: 'love' });
  };

  return (
    <Card padded={false} className="relative overflow-hidden">
      {/* Optional Couple Wallpaper Banner */}
      {wallpaperUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20 dark:opacity-25 pointer-events-none"
          style={{ backgroundImage: `url(${wallpaperUrl})` }}
        />
      )}

      <div className="relative z-10 p-5 sm:p-6 bg-gradient-to-br from-[#fff1f3]/90 via-white/85 to-[#fff5f7]/90 dark:from-[#1f1218]/90 dark:via-[#151917]/85 dark:to-[#1a1116]/90">
        <div className="flex justify-end gap-1.5 mb-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleWallpaperUpload}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploadingBg}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/80 dark:bg-black/30 border border-rose-100 dark:border-white/10 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-rose-500"
          >
            <Camera className="h-3 w-3" />
            {uploadingBg ? 'Đang tải...' : 'Đổi ảnh nền'}
          </button>
          <button
            onClick={downloadMilestoneCard}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/80 dark:bg-black/30 border border-rose-100 dark:border-white/10 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-rose-500"
          >
            <Download className="h-3 w-3" />
            Tải thiệp
          </button>
        </div>

        <div className="flex flex-col items-center text-center space-y-4">
          {/* Avatars + Pulsing Heart */}
          <div className="flex items-center justify-center gap-3 sm:gap-5">
            <div className="flex flex-col items-center gap-1">
              <Avatar src={profile?.avatar_url} name={profile?.display_name} size="lg" ring />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-24 truncate">
                {profile?.display_name}
              </span>
            </div>

            <button
              onClick={() => {
                playCuteSound('heart');
                onSendHeart();
              }}
              title="Gửi trái tim"
              className="h-11 w-11 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-soft animate-pulse-heart hover:bg-rose-600 transition-colors"
            >
              <Heart className="h-5 w-5 fill-white" />
            </button>

            <div className="flex flex-col items-center gap-1">
              <Avatar src={partner?.avatar_url} name={partner?.display_name} size="lg" ring />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-24 truncate">
                {partner?.display_name}
              </span>
            </div>
          </div>

          {/* InLove Glowing Circular Progress Ring */}
          <div className="relative flex items-center justify-center">
            <svg width="160" height="160" className="-rotate-90">
              <circle
                cx="80"
                cy="80"
                r={radius}
                stroke="currentColor"
                strokeWidth="8"
                fill="transparent"
                className="text-rose-100 dark:text-rose-950/60"
              />
              <circle
                cx="80"
                cy="80"
                r={radius}
                stroke="url(#inloveGrad)"
                strokeWidth="8"
                strokeLinecap="round"
                fill="transparent"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-700"
              />
              <defs>
                <linearGradient id="inloveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fb718d" />
                  <stop offset="100%" stopColor="#e11d4f" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-rose-500 flex items-center gap-0.5">
                <Sparkles className="h-3 w-3" />
                Bên nhau
              </span>
              <span className="text-4xl font-serif font-bold text-slate-900 dark:text-white tabular-nums leading-none mt-1">
                {d.totalDays}
              </span>
              <span className="text-xs font-semibold text-rose-500 mt-1">ngày</span>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            {d.years > 0 ? `${d.years} năm ` : ''}
            {d.months} tháng {d.days} ngày •{' '}
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
              {String(d.hours).padStart(2, '0')}:{String(d.minutes).padStart(2, '0')}:
              {String(d.seconds).padStart(2, '0')}
            </span>
          </p>

          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <button
              onClick={onEditDate}
              className="inline-flex items-center gap-1 hover:text-rose-500 transition-colors"
            >
              <CalendarHeart className="h-3.5 w-3.5 text-rose-500" />
              Từ {formatViDate(couple.start_date)}
            </button>
            <span>•</span>
            <span className="font-medium text-rose-600">
              Mốc {d.nextMilestone} ngày ({d.progressPct}%)
            </span>
          </div>

          {partnerMood && (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 dark:bg-[#1a1f1c] border border-rose-100 dark:border-[#232926] text-xs">
              <span>{partnerMood.emoji}</span>
              <span className="text-slate-600 dark:text-slate-300">
                {partner?.display_name}: {partnerMood.note || 'Đang cập nhật tâm trạng'}
              </span>
            </div>
          )}

          <div className="flex gap-2">
            <Button
              variant="soft"
              size="sm"
              onClick={() => {
                playCuteSound('heart');
                onSendHeart();
              }}
            >
              <Heart className="h-3.5 w-3.5 fill-rose-500" />
              Gửi trái tim
            </Button>
            <Button variant="secondary" size="sm" onClick={onEditDate}>
              Đổi ngày bắt đầu
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
};
