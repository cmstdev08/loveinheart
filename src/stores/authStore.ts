import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import type { Couple, CoupleSettings, Profile, UserSettings } from '@/types/database';

interface AuthState {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  partner: Profile | null;
  couple: Couple | null;
  coupleSettings: CoupleSettings | null;
  userSettings: UserSettings | null;
  isAdmin: boolean;
  isLoading: boolean;
  setSession: (session: Session | null) => void;
  setProfile: (profile: Profile | null) => void;
  setPartner: (partner: Profile | null) => void;
  setCouple: (couple: Couple | null) => void;
  setCoupleSettings: (settings: CoupleSettings | null) => void;
  setUserSettings: (settings: UserSettings | null) => void;
  setIsAdmin: (isAdmin: boolean) => void;
  setIsLoading: (isLoading: boolean) => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  profile: null,
  partner: null,
  couple: null,
  coupleSettings: null,
  userSettings: null,
  isAdmin: false,
  isLoading: true,
  setSession: (session) => set({ session, user: session?.user ?? null }),
  setProfile: (profile) => set({ profile }),
  setPartner: (partner) => set({ partner }),
  setCouple: (couple) => set({ couple }),
  setCoupleSettings: (coupleSettings) => set({ coupleSettings }),
  setUserSettings: (userSettings) => set({ userSettings }),
  setIsAdmin: (isAdmin) => set({ isAdmin }),
  setIsLoading: (isLoading) => set({ isLoading }),
  reset: () =>
    set({
      session: null,
      user: null,
      profile: null,
      partner: null,
      couple: null,
      coupleSettings: null,
      userSettings: null,
      isAdmin: false,
      isLoading: false,
    }),
}));
