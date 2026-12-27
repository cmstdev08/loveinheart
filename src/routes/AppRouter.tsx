import React, { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useAuthSync } from '@/hooks/useAuthSync';
import { useAutoLocationSync } from '@/hooks/useAutoLocationSync';
import { useRealtimeCouple } from '@/hooks/useRealtimeCouple';
import { ensureNotificationPermissionOnce } from '@/services/notificationService';
import { AppShell } from '@/components/layout/AppShell';
import { RomanticLoader } from '@/components/common/RomanticLoader';

const SetupEnvPage = lazy(() => import('@/pages/auth/SetupEnvPage').then((m) => ({ default: m.SetupEnvPage })));
const LoginPage = lazy(() => import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() =>
  import('@/pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);

const HomePage = lazy(() => import('@/pages/home/HomePage').then((m) => ({ default: m.HomePage })));
const CouplePage = lazy(() => import('@/pages/couple/CouplePage').then((m) => ({ default: m.CouplePage })));
const ChatPage = lazy(() => import('@/pages/chat/ChatPage').then((m) => ({ default: m.ChatPage })));
const LocationPage = lazy(() => import('@/pages/location/LocationPage').then((m) => ({ default: m.LocationPage })));
const PetPage = lazy(() => import('@/pages/pet/PetPage').then((m) => ({ default: m.PetPage })));
const JournalPage = lazy(() => import('@/pages/journal/JournalPage').then((m) => ({ default: m.JournalPage })));
const GalleryPage = lazy(() => import('@/pages/gallery/GalleryPage').then((m) => ({ default: m.GalleryPage })));
const MoodPage = lazy(() => import('@/pages/mood/MoodPage').then((m) => ({ default: m.MoodPage })));
const QuestionsPage = lazy(() => import('@/pages/questions/QuestionsPage').then((m) => ({ default: m.QuestionsPage })));
const CountdownPage = lazy(() => import('@/pages/countdown/CountdownPage').then((m) => ({ default: m.CountdownPage })));
const TouchPage = lazy(() => import('@/pages/touch/TouchPage').then((m) => ({ default: m.TouchPage })));
const WishlistPage = lazy(() => import('@/pages/wishlist/WishlistPage').then((m) => ({ default: m.WishlistPage })));
const LoveMapPage = lazy(() => import('@/pages/map/LoveMapPage').then((m) => ({ default: m.LoveMapPage })));
const GamesPage = lazy(() => import('@/pages/games/GamesPage').then((m) => ({ default: m.GamesPage })));
const NotificationsPage = lazy(() =>
  import('@/pages/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AdminPage = lazy(() => import('@/pages/admin/AdminPage').then((m) => ({ default: m.AdminPage })));
const TimeCapsulePage = lazy(() =>
  import('@/pages/capsule/TimeCapsulePage').then((m) => ({ default: m.TimeCapsulePage }))
);
const TimelinePage = lazy(() =>
  import('@/pages/timeline/TimelinePage').then((m) => ({ default: m.TimelinePage }))
);
const WidgetsPage = lazy(() =>
  import('@/pages/couple/WidgetsPage').then((m) => ({ default: m.WidgetsPage }))
);

const PageLoader = () => <RomanticLoader label="Đang mở trang..." />;

export const AppRouter: React.FC = () => {
  const { refreshContext } = useAuthSync();
  useRealtimeCouple(refreshContext);
  useAutoLocationSync();
  const queryClient = useQueryClient();

  const { user, isLoading } = useAuthStore();

  // Prefetch main tabs in background when browser is idle & request native notification permission
  useEffect(() => {
    if (!user) return;
    ensureNotificationPermissionOnce(user.id);
    const timer = setTimeout(() => {
      import('@/pages/home/HomePage');
      import('@/pages/chat/ChatPage');
      import('@/pages/location/LocationPage');
    }, 1500);
    return () => clearTimeout(timer);
  }, [user]);

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications-unread', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user!.id)
        .eq('is_read', false);
      return count ?? 0;
    },
  });

  if (!isSupabaseConfigured) {
    return (
      <Suspense fallback={<RomanticLoader fullScreen />}>
        <SetupEnvPage />
      </Suspense>
    );
  }

  if (isLoading) {
    return <RomanticLoader fullScreen label="Đang kết nối nhịp đập hai bạn..." />;
  }

  if (!user) {
    return (
      <Suspense fallback={<RomanticLoader fullScreen />}>
        <Routes>
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/auth/register" element={<RegisterPage />} />
          <Route path="/auth/forgot" element={<ForgotPasswordPage />} />
          <Route path="*" element={<Navigate to="/auth/login" replace />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <AppShell
      unreadNotifications={unreadCount}
      onRefresh={async () => {
        await refreshContext(user.id);
        await queryClient.invalidateQueries();
      }}
    >
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/home" element={<HomePage />} />
          <Route path="/couple" element={<CouplePage onRefreshContext={refreshContext} />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/location" element={<LocationPage />} />
          <Route path="/pet" element={<PetPage />} />
          <Route path="/journal" element={<JournalPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/mood" element={<MoodPage />} />
          <Route path="/questions" element={<QuestionsPage />} />
          <Route path="/countdown" element={<CountdownPage />} />
          <Route path="/touch" element={<TouchPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/map" element={<LoveMapPage />} />
          <Route path="/games" element={<GamesPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<SettingsPage onRefreshContext={refreshContext} />} />
          <Route path="/capsule" element={<TimeCapsulePage />} />
          <Route path="/timeline" element={<TimelinePage />} />
          <Route path="/widgets" element={<WidgetsPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
};
