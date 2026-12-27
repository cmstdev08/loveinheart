import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Heart,
  Home,
  MapPin,
  MessageCircleHeart,
  PawPrint,
  LayoutGrid,
  Settings,
  BookHeart,
  Images,
  Smile,
  HelpCircle,
  Timer,
  Sparkles,
  ListChecks,
  MapPinned,
  Gamepad2,
  ShieldCheck,
  Flame,
  Hourglass,
  History,
  Smartphone,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { Modal } from '@/components/ui/Modal';
import { Avatar } from '@/components/common/Avatar';
import { getDaysTogether } from '@/utils/date';
import { createSignedUrl } from '@/utils/media';
import { triggerHaptic } from '@/utils/haptics';

interface AppShellProps {
  children: React.ReactNode;
  unreadNotifications?: number;
  onRefresh?: () => Promise<void> | void;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  unreadNotifications = 0,
  onRefresh,
}) => {
  const navigate = useNavigate();
  const { isAdmin, profile, couple, userSettings } = useAuthStore();
  const [hubOpen, setHubOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pullDist, setPullDist] = useState(0);
  const touchStartY = useRef<number | null>(null);
  const [appBgUrl, setAppBgUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const path = userSettings?.app_wallpaper_url;
    if (!path) {
      setAppBgUrl(null);
      return;
    }
    createSignedUrl('avatars', path).then((url) => {
      if (active) setAppBgUrl(url);
    });
    return () => {
      active = false;
    };
  }, [userSettings?.app_wallpaper_url]);

  const appPresetBg: Record<string, string> = {
    'romantic-pink': 'bg-[#fff8fa] dark:bg-[#0e1110]',
    'sakura-blush': 'bg-gradient-to-br from-[#ffe4e8] via-[#fff5f7] to-[#f6f4ff] dark:from-[#1f1016] dark:via-[#121016] dark:to-[#0e1110]',
    'lavender-dream': 'bg-gradient-to-br from-[#f3e8ff] via-[#fff8fa] to-[#ffe4e8] dark:from-[#1a1226] dark:via-[#121016] dark:to-[#0e1110]',
    'sunset-rose': 'bg-gradient-to-br from-[#ffedd5] via-[#ffe4e8] to-[#fce7f3] dark:from-[#231412] dark:via-[#1c1016] dark:to-[#0e1110]',
  };
  const activeBgClass = appPresetBg[userSettings?.app_theme_preset || 'romantic-pink'] || appPresetBg['romantic-pink'];

  const daysTogether = couple?.status === 'active' ? getDaysTogether(couple.start_date) : 0;

  const handlePullRefresh = async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    triggerHaptic('light');
    try {
      await onRefresh();
    } finally {
      setTimeout(() => setRefreshing(false), 450);
    }
  };

  const primaryNav = [
    { to: '/home', icon: Home, label: 'Trang chủ' },
    { to: '/chat', icon: MessageCircleHeart, label: 'Trò chuyện' },
    { to: '/location', icon: MapPin, label: 'Vị trí' },
    { to: '/pet', icon: PawPrint, label: 'Thú cưng' },
  ];

  const memoryNav = [
    { to: '/journal', icon: BookHeart, label: 'Nhật ký', color: 'bg-rose-50 text-rose-500' },
    { to: '/gallery', icon: Images, label: 'Thư viện ảnh', color: 'bg-sky-50 text-sky-600' },
    { to: '/mood', icon: Smile, label: 'Cảm xúc', color: 'bg-amber-50 text-amber-600' },
    { to: '/countdown', icon: Timer, label: 'Đếm ngược', color: 'bg-indigo-50 text-indigo-600' },
    { to: '/timeline', icon: History, label: 'Dòng thời gian', color: 'bg-pink-50 text-pink-600' },
    { to: '/capsule', icon: Hourglass, label: 'Thư tương lai', color: 'bg-purple-50 text-purple-600' },
    { to: '/map', icon: MapPinned, label: 'Bản đồ kỷ niệm', color: 'bg-fern-50 text-fern-600' },
  ];

  const interactNav = [
    { to: '/touch', icon: Sparkles, label: 'Love Touch', color: 'bg-rose-50 text-rose-500' },
    { to: '/questions', icon: HelpCircle, label: 'Câu hỏi đôi', color: 'bg-lavender-50 text-lavender-500' },
    { to: '/wishlist', icon: ListChecks, label: 'Mong muốn', color: 'bg-emerald-50 text-emerald-600' },
    { to: '/games', icon: Gamepad2, label: 'Mini Game', color: 'bg-purple-50 text-purple-600' },
    { to: '/couple', icon: Heart, label: 'Hồ sơ đôi', color: 'bg-rose-50 text-rose-600' },
    { to: '/widgets', icon: Smartphone, label: 'Love Widget', color: 'bg-pink-50 text-pink-600' },
    { to: '/settings', icon: Settings, label: 'Cài đặt', color: 'bg-slate-100 text-slate-700' },
    ...(isAdmin
      ? [{ to: '/admin', icon: ShieldCheck, label: 'Quản trị', color: 'bg-slate-900 text-white' }]
      : []),
  ];

  const sidebarLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
      isActive
        ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/20 dark:text-rose-200'
        : 'text-slate-600 dark:text-slate-400 hover:bg-rose-50/50 dark:hover:bg-[#1a1f1c]'
    }`;

  return (
    <div className={`min-h-screen relative flex ${activeBgClass}`}>
      {appBgUrl && (
        <div
          className="fixed inset-0 z-0 bg-cover bg-center opacity-20 dark:opacity-15 pointer-events-none"
          style={{ backgroundImage: `url(${appBgUrl})` }}
        />
      )}
      {/* Fernwhistle-style Clean Sidebar in Romantic Pink */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 border-r border-rose-100 dark:border-[#232926] bg-[#fff5f7] dark:bg-[#111513] px-3 py-4 overflow-y-auto no-scrollbar">
        <button
          onClick={() => navigate('/home')}
          className="flex items-center gap-2.5 px-2.5 mb-5 text-left"
        >
          <div className="h-7 w-7 rounded-lg bg-fern-600 flex items-center justify-center">
            <Heart className="h-3.5 w-3.5 text-white fill-white" />
          </div>
          <span className="font-semibold text-[15px] tracking-tight text-slate-900 dark:text-white">
            Love In Heart
          </span>
        </button>

        <div className="space-y-5 flex-1">
          <div className="space-y-0.5">
            {primaryNav.map((item) => (
              <NavLink key={item.to} to={item.to} className={sidebarLinkClass}>
                <item.icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>

          <div>
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Kỷ niệm
            </p>
            <div className="space-y-0.5">
              {memoryNav.map((item) => (
                <NavLink key={item.to} to={item.to} className={sidebarLinkClass}>
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          </div>

          <div>
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Tương tác & Hệ thống
            </p>
            <div className="space-y-0.5">
              {interactNav.map((item) => (
                <NavLink key={item.to} to={item.to} className={sidebarLinkClass}>
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-60 flex flex-col min-h-screen">
        {/* Crisp Fernwhistle Top Bar */}
        <header className="sticky top-0 z-30 safe-top px-4 sm:px-6 py-2.5 bg-[#fff8fa]/90 dark:bg-[#0e1110]/90 backdrop-blur-md border-b border-rose-100 dark:border-[#232926]">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3 h-10">
            <div className="flex items-center gap-2.5 lg:hidden">
              <button onClick={handlePullRefresh} className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-fern-600 flex items-center justify-center">
                  <Heart className="h-3.5 w-3.5 text-white fill-white" />
                </div>
                <span className="font-semibold text-sm text-slate-900 dark:text-white">
                  Love In Heart
                </span>
              </button>
              {refreshing && <span className="text-[11px] text-fern-600">Đang đồng bộ...</span>}
            </div>

            <div className="hidden lg:flex items-center gap-2 text-xs text-rose-500 font-medium">
              <Heart className="h-3.5 w-3.5 fill-rose-500" />
              <span>{couple?.name || 'Không gian tình yêu'}</span>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              {daysTogether > 0 && (
                <button
                  onClick={() => navigate('/couple')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#f5f6f4] dark:bg-[#1a1f1c] border border-[#e8eae6] dark:border-[#232926] text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Flame className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                  <span>{daysTogether} ngày</span>
                </button>
              )}

              <button
                onClick={() => {
                  triggerHaptic('light');
                  navigate('/notifications');
                }}
                className="relative p-2 rounded-xl hover:bg-[#f5f6f4] dark:hover:bg-[#1a1f1c] text-slate-600 dark:text-slate-300 transition-colors"
                aria-label="Thông báo"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1 right-1 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>

              <button onClick={() => navigate('/settings')} className="shrink-0">
                <Avatar src={profile?.avatar_url} name={profile?.display_name} size="sm" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Body with Pull-to-Refresh Touch Gesture */}
        <main
          onTouchStart={(e) => {
            if (window.scrollY === 0) touchStartY.current = e.touches[0].clientY;
          }}
          onTouchMove={(e) => {
            if (touchStartY.current === null || window.scrollY > 0) return;
            const delta = e.touches[0].clientY - touchStartY.current;
            if (delta > 0 && delta < 110) setPullDist(delta);
          }}
          onTouchEnd={() => {
            if (pullDist > 64) handlePullRefresh();
            setPullDist(0);
            touchStartY.current = null;
          }}
          className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-10"
        >
          {pullDist > 12 && (
            <div
              className="text-center text-[11px] font-medium text-rose-500 pb-2 transition-all"
              style={{ opacity: Math.min(1, pullDist / 64) }}
            >
              {pullDist > 64 ? 'Thả để đồng bộ dữ liệu...' : 'Kéo xuống để làm mới'}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile / Tablet Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 safe-bottom px-3 pt-1.5 bg-white/95 dark:bg-[#111513]/95 backdrop-blur-xl border-t border-[#e8eae6] dark:border-[#232926]">
        <div className="max-w-xl mx-auto grid grid-cols-5 items-center h-13">
          {primaryNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => triggerHaptic('light')}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition-colors ${
                  isActive
                    ? 'text-fern-600 dark:text-fern-200 font-semibold'
                    : 'text-slate-400 dark:text-slate-500'
                }`
              }
            >
              <item.icon className="h-5 w-5" />
              <span className="text-[10px]">{item.label}</span>
            </NavLink>
          ))}
          <button
            onClick={() => {
              triggerHaptic('light');
              setHubOpen(true);
            }}
            className="flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl text-slate-400 hover:text-fern-600"
          >
            <LayoutGrid className="h-5 w-5" />
            <span className="text-[10px]">Khám phá</span>
          </button>
        </div>
      </nav>

      {/* Explore All Features Sheet */}
      <Modal open={hubOpen} onClose={() => setHubOpen(false)} title="Khám phá Love In Heart">
        <div className="grid grid-cols-3 gap-2.5">
          {[...memoryNav, ...interactNav].map((item) => (
            <button
              key={item.to}
              onClick={() => {
                triggerHaptic('light');
                setHubOpen(false);
                navigate(item.to);
              }}
              className="flex flex-col items-center gap-2 p-3 rounded-2xl border border-rose-100/80 dark:border-[#232926] bg-[#fff9fa] dark:bg-[#151917] hover:bg-rose-50 transition-colors active:scale-95"
            >
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${item.color}`}>
                <item.icon className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200 text-center">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
};
