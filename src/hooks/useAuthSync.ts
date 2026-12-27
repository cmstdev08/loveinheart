import { useCallback, useEffect } from 'react';
import { isSupabaseConfigured, supabase } from '@/integrations/supabase/client';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';

export function useAuthSync() {
  const {
    setSession,
    setProfile,
    setPartner,
    setCouple,
    setCoupleSettings,
    setUserSettings,
    setIsAdmin,
    setIsLoading,
    reset,
  } = useAuthStore();
  const { setThemeMode } = useUiStore();

  const refreshContext = useCallback(
    async (userId: string) => {
      try {
        const ctx = await authService.loadFullContext(userId);
        setProfile(ctx.profile);
        setPartner(ctx.partner);
        setCouple(ctx.couple);
        setCoupleSettings(ctx.coupleSettings);
        setUserSettings(ctx.userSettings);
        setIsAdmin(ctx.isAdmin);
        if (ctx.userSettings?.theme_mode) {
          setThemeMode(ctx.userSettings.theme_mode);
        }
      } catch (err) {
        console.error('Failed to load user context:', err);
      } finally {
        setIsLoading(false);
      }
    },
    [setProfile, setPartner, setCouple, setCoupleSettings, setUserSettings, setIsAdmin, setIsLoading, setThemeMode]
  );

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        refreshContext(data.session.user.id);
      } else {
        setIsLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      setSession(session);
      if (session?.user) {
        refreshContext(session.user.id);
        if (event === 'SIGNED_IN') {
          authService.registerDevice(session.user.id).catch(() => {});
        }
      } else {
        reset();
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [refreshContext, reset, setIsLoading, setSession]);

  return { refreshContext };
}
