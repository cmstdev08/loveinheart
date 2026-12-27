import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useAuthSync } from '@/hooks/useAuthSync';
import { useAutoLocationSync } from '@/hooks/useAutoLocationSync';
import { useRealtimeCouple } from '@/hooks/useRealtimeCouple';
import { AppShell } from '@/components/layout/AppShell';
import { Skeleton } from '@/components/ui/Skeleton';
import { SetupEnvPage } from '@/pages/auth/SetupEnvPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';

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

const PageLoader = () => (
  <div className="space-y-4 py-4">
    <Skeleton className="h-24 w-full" />
    <Skeleton className="h-40 w-full" />
  </div>
);

export const AppRouter: React.FC = () => {
  const { refreshContext } = useAuthSync();
  useRealtimeCouple(refreshContext);
  useAutoLocationSync();
  const queryClient = useQueryClient();

  const { user, isLoading } = useAuthStore();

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
    return <SetupEnvPage />;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-3">
          <Skeleton className="h-12 w-48 mx-auto" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/auth/login" element={<LoginPage />} />
        <Route path="/auth/register" element={<RegisterPage />} />
        <Route path="/auth/forgot" element={<ForgotPasswordPage />} />
        <Route path="*" element={<Navigate to="/auth/login" replace />} />
      </Routes>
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
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
};
