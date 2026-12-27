import { supabase } from '@/integrations/supabase/client';
import type { Couple, CoupleInvitation, CoupleSettings } from '@/types/database';

export const coupleService = {
  async createInvite(params: { coupleName: string; startDate: string; inviteeEmail?: string }) {
    const { data, error } = await supabase.rpc('create_couple_with_invite', {
      p_couple_name: params.coupleName,
      p_start_date: params.startDate,
      p_invitee_email: params.inviteeEmail || null,
    });
    if (error) throw error;
    return data as { couple_id: string; invitation_id: string; invite_code: string };
  },

  async acceptInvite(inviteCode: string) {
    const { data, error } = await supabase.rpc('accept_couple_invitation', {
      p_invite_code: inviteCode.trim().toUpperCase(),
    });
    if (error) throw error;
    return data as { couple_id: string; status: string };
  },

  async cancelInvite(invitationId: string) {
    const { error } = await supabase.rpc('cancel_couple_invitation', {
      p_invitation_id: invitationId,
    });
    if (error) throw error;
  },

  async leaveCouple() {
    const { error } = await supabase.rpc('leave_couple');
    if (error) throw error;
  },

  async getMyInvitations(): Promise<CoupleInvitation[]> {
    const { data, error } = await supabase
      .from('couple_invitations')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as CoupleInvitation[]) ?? [];
  },

  async updateCouple(coupleId: string, updates: Partial<Pick<Couple, 'name' | 'start_date'>>) {
    const { data, error } = await supabase
      .from('couples')
      .update(updates)
      .eq('id', coupleId)
      .select()
      .single();
    if (error) throw error;
    return data as Couple;
  },

  async updateCoupleSettings(coupleId: string, updates: Partial<CoupleSettings>) {
    const { data, error } = await supabase
      .from('couple_settings')
      .update(updates)
      .eq('couple_id', coupleId)
      .select()
      .single();
    if (error) throw error;
    return data as CoupleSettings;
  },
};
