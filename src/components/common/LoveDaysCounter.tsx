import React, { useEffect, useState } from 'react';
import { CalendarHeart, Heart, Sparkles } from 'lucide-react';
import { formatViDate, getDetailedLoveDuration } from '@/utils/date';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { Couple, Profile } from '@/types/database';

interface LoveDaysCounterProps {
  couple: Couple;
  profile: Profile | null;
  partner: Profile | null;
  partnerMood?: { emoji: string; note: string | null } | null;
  onSendHeart: () => void;
  onEditDate: () => void;
}

export const LoveDaysCounter: React.FC<LoveDaysCounterProps> = ({
  couple,
  profile,
  partner,
  partnerMood,
  onSendHeart,
  onEditDate,
}) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const d = getDetailedLoveDuration(couple.start_date);

  return (
    <Card className="p-5 sm:p-6 bg-gradient-to-br from-[#fff1f3] via-white to-[#fff5f7] dark:from-[#1f1218] dark:via-[#151917] dark:to-[#1a1116]">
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
            onClick={onSendHeart}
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

        {/* Main Big Counter */}
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-rose-500 flex items-center justify-center gap-1">
            <Sparkles className="h-3.5 w-3.5" />
            Đếm ngày yêu nhau
          </p>
          <div className="flex items-baseline justify-center gap-2">
            <span className="text-5xl sm:text-6xl font-serif font-bold text-slate-900 dark:text-white tabular-nums">
              {d.totalDays}
            </span>
            <span className="text-base font-semibold text-fern-600 dark:text-fern-200">ngày</span>
          </div>
          <p className="text-xs text-slate-500">
            {d.years > 0 ? `${d.years} năm ` : ''}
            {d.months} tháng {d.days} ngày •{' '}
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
              {String(d.hours).padStart(2, '0')}:{String(d.minutes).padStart(2, '0')}:
              {String(d.seconds).padStart(2, '0')}
            </span>
          </p>
        </div>

        {/* Progress Bar to Next Milestone */}
        <div className="w-full max-w-md space-y-1.5">
          <div className="flex justify-between text-[11px] text-slate-500">
            <button
              onClick={onEditDate}
              className="inline-flex items-center gap-1 hover:text-fern-600 transition-colors"
            >
              <CalendarHeart className="h-3.5 w-3.5 text-rose-500" />
              Từ {formatViDate(couple.start_date)}
            </button>
            <span className="font-medium text-fern-600">
              Mốc {d.nextMilestone} ngày ({d.progressPct}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#e8eae6] dark:bg-[#232926] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-400 to-rose-600 transition-all duration-500"
              style={{ width: `${d.progressPct}%` }}
            />
          </div>
        </div>

        {partnerMood && (
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/80 dark:bg-[#1a1f1c] border border-[#e8eae6] dark:border-[#232926] text-xs">
            <span>{partnerMood.emoji}</span>
            <span className="text-slate-600 dark:text-slate-300">
              {partner?.display_name}: {partnerMood.note || 'Đang cập nhật tâm trạng'}
            </span>
          </div>
        )}

        <div className="flex gap-2">
          <Button variant="soft" size="sm" onClick={onSendHeart}>
            <Heart className="h-3.5 w-3.5 fill-rose-500" />
            Gửi trái tim
          </Button>
          <Button variant="secondary" size="sm" onClick={onEditDate}>
            Đổi ngày bắt đầu
          </Button>
        </div>
      </div>
    </Card>
  );
};
