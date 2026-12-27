import { Capacitor } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';
import type { Couple, CoupleSettings, Profile, UserSettings } from '@/types/database';
import { uploadPrivateFile } from '@/utils/media';

export const authService = {
  async signUp(email: string, password: string, displayName: string) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName },
        emailRedirectTo: `${window.location.origin}/auth/login`,
      },
    });
    if (error) throw error;
    return data;
  },

  async signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },

  async signInWithProvider(provider: 'google' | 'apple') {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/home`,
      },
    });
    if (error) throw error;
    return data;
  },

  async resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/settings`,
    });
    if (error) throw error;
  },

  async updatePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },

  async loadFullContext(userId: string) {
    // Primary path: single server-verified RPC (avoids RLS/join edge cases)
    const { data: rpcData, error: rpcError } = await supabase.rpc('get_my_couple_context');
    if (!rpcError && rpcData) {
      const ctx = rpcData as {
        profile: Profile | null;
        userSettings: UserSettings | null;
        isAdmin: boolean;
        couple: Couple | null;
        partner: Profile | null;
        coupleSettings: CoupleSettings | null;
      };
      return ctx;
    }

    // Fallback path: direct table queries
    const [profileRes, settingsRes, adminRes, memberRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('admin_roles').select('role').eq('user_id', userId).maybeSingle(),
      supabase
        .from('couple_members')
        .select('couple_id, role')
        .eq('user_id', userId)
        .is('left_at', null)
        .maybeSingle(),
    ]);

    const profile = (profileRes.data as Profile | null) ?? null;
    const userSettings = (settingsRes.data as UserSettings | null) ?? null;
    const isAdmin = Boolean(adminRes.data);

    let couple: Couple | null = null;
    let partner: Profile | null = null;
    let coupleSettings: CoupleSettings | null = null;

    if (memberRes.data?.couple_id) {
      const coupleId = memberRes.data.couple_id;

      const [coupleRes, partnerMemberRes, cSettingsRes] = await Promise.all([
        supabase.from('couples').select('*').eq('id', coupleId).maybeSingle(),
        supabase
          .from('couple_members')
          .select('user_id')
          .eq('couple_id', coupleId)
          .neq('user_id', userId)
          .is('left_at', null)
          .maybeSingle(),
        supabase.from('couple_settings').select('*').eq('couple_id', coupleId).maybeSingle(),
      ]);

      couple = (coupleRes.data as Couple | null) ?? null;
      coupleSettings = (cSettingsRes.data as CoupleSettings | null) ?? null;

      if (partnerMemberRes.data?.user_id) {
        const { data: partnerProfile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', partnerMemberRes.data.user_id)
          .maybeSingle();
        partner = (partnerProfile as Profile | null) ?? null;
      }
    }

    return { profile, userSettings, isAdmin, couple, partner, coupleSettings };
  },

  async updateProfile(userId: string, updates: Partial<Profile>) {
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();
    if (error) throw error;
    return data as Profile;
  },

  async uploadAvatar(userId: string, file: File) {
    const uploaded = await uploadPrivateFile({
      bucket: 'avatars',
      folder: userId,
      file,
      compress: true,
    });
    return this.updateProfile(userId, { avatar_url: uploaded.path });
  },

  async uploadCover(userId: string, file: File) {
    const uploaded = await uploadPrivateFile({
      bucket: 'avatars',
      folder: userId,
      file,
      compress: true,
    });
    return this.updateProfile(userId, { cover_url: uploaded.path });
  },

  async registerDevice(userId: string) {
    const platform = Capacitor.getPlatform() as 'web' | 'ios' | 'android';
    const deviceName =
      platform === 'web'
        ? navigator.userAgent.includes('iPhone')
          ? 'iPhone Safari'
          : navigator.userAgent.includes('Android')
          ? 'Android Browser'
          : 'Web Browser'
        : `Love In Heart (${platform.toUpperCase()})`;

    await supabase.from('devices').insert({
      user_id: userId,
      device_name: deviceName,
      platform: ['web', 'ios', 'android'].includes(platform) ? platform : 'web',
      user_agent: navigator.userAgent.slice(0, 200),
      last_active_at: new Date().toISOString(),
    });
  },
};
