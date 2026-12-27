-- ============================================================================
-- LOVE IN HEART — Migration 003: RLS Policies, Secure RPCs, Realtime
-- ============================================================================

-- 1. Security Helper Functions in private schema
CREATE OR REPLACE FUNCTION private.is_couple_member(target_couple_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.couple_members cm
    WHERE cm.couple_id = target_couple_id
      AND cm.user_id = (SELECT auth.uid())
      AND cm.left_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION private.share_couple_with(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.couple_members cm1
    JOIN public.couple_members cm2 ON cm1.couple_id = cm2.couple_id
    WHERE cm1.user_id = (SELECT auth.uid())
      AND cm2.user_id = target_user_id
      AND cm1.left_at IS NULL
      AND cm2.left_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_roles ar
    WHERE ar.user_id = (SELECT auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION private.is_couple_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.share_couple_with(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_couple_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.share_couple_with(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

-- 2. Enable RLS on all 41 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_sharing_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battery_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mood_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anniversaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. RLS Policies
-- ============================================================================

-- profiles: own profile, active partner profile, or admin
CREATE POLICY "profiles_select" ON public.profiles FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR private.share_couple_with(id) OR private.is_admin());
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()) OR private.is_admin())
  WITH CHECK (id = (SELECT auth.uid()) OR private.is_admin());

-- couples
CREATE POLICY "couples_select" ON public.couples FOR SELECT TO authenticated
  USING (private.is_couple_member(id) OR created_by = (SELECT auth.uid()) OR private.is_admin());
CREATE POLICY "couples_update" ON public.couples FOR UPDATE TO authenticated
  USING (private.is_couple_member(id))
  WITH CHECK (private.is_couple_member(id));

-- couple_members
CREATE POLICY "couple_members_select" ON public.couple_members FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id) OR user_id = (SELECT auth.uid()) OR private.is_admin());
CREATE POLICY "couple_members_update_own" ON public.couple_members FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND left_at IS NULL)
  WITH CHECK (user_id = (SELECT auth.uid()));

-- couple_invitations
CREATE POLICY "couple_invitations_select" ON public.couple_invitations FOR SELECT TO authenticated
  USING (
    inviter_id = (SELECT auth.uid())
    OR invitee_id = (SELECT auth.uid())
    OR lower(invitee_email) = lower((SELECT auth.jwt()->>'email'))
    OR private.is_couple_member(couple_id)
  );

-- couple_settings
CREATE POLICY "couple_settings_select" ON public.couple_settings FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id));
CREATE POLICY "couple_settings_update" ON public.couple_settings FOR UPDATE TO authenticated
  USING (private.is_couple_member(couple_id))
  WITH CHECK (private.is_couple_member(couple_id));

-- locations
CREATE POLICY "locations_select" ON public.locations FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id));
CREATE POLICY "locations_insert" ON public.locations FOR INSERT TO authenticated
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));
CREATE POLICY "locations_delete_own" ON public.locations FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- location_sharing_sessions
CREATE POLICY "loc_sessions_select" ON public.location_sharing_sessions FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id));
CREATE POLICY "loc_sessions_insert" ON public.location_sharing_sessions FOR INSERT TO authenticated
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));
CREATE POLICY "loc_sessions_update" ON public.location_sharing_sessions FOR UPDATE TO authenticated
  USING (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()))
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

-- battery_status
CREATE POLICY "battery_select" ON public.battery_status FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id));
CREATE POLICY "battery_insert" ON public.battery_status FOR INSERT TO authenticated
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));
CREATE POLICY "battery_update" ON public.battery_status FOR UPDATE TO authenticated
  USING (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()))
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

-- pets
CREATE POLICY "pets_select" ON public.pets FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id) OR private.is_admin());
CREATE POLICY "pets_insert" ON public.pets FOR INSERT TO authenticated
  WITH CHECK (private.is_couple_member(couple_id));
CREATE POLICY "pets_update" ON public.pets FOR UPDATE TO authenticated
  USING (private.is_couple_member(couple_id))
  WITH CHECK (private.is_couple_member(couple_id));

-- pet_items (catalog readable by all authenticated; admin-managed)
CREATE POLICY "pet_items_select" ON public.pet_items FOR SELECT TO authenticated
  USING (true);
CREATE POLICY "pet_items_admin_all" ON public.pet_items FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- pet_inventory
CREATE POLICY "pet_inventory_select" ON public.pet_inventory FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id));
CREATE POLICY "pet_inventory_modify" ON public.pet_inventory FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id)) WITH CHECK (private.is_couple_member(couple_id));

-- pet_activities
CREATE POLICY "pet_activities_select" ON public.pet_activities FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id));
CREATE POLICY "pet_activities_insert" ON public.pet_activities FOR INSERT TO authenticated
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

-- journals (private journals strictly restricted to author_id)
CREATE POLICY "journals_select" ON public.journals FOR SELECT TO authenticated
  USING (
    private.is_couple_member(couple_id)
    AND (is_private = false OR author_id = (SELECT auth.uid()))
  );
CREATE POLICY "journals_insert" ON public.journals FOR INSERT TO authenticated
  WITH CHECK (private.is_couple_member(couple_id) AND author_id = (SELECT auth.uid()));
CREATE POLICY "journals_update" ON public.journals FOR UPDATE TO authenticated
  USING (
    private.is_couple_member(couple_id)
    AND (is_private = false OR author_id = (SELECT auth.uid()))
  )
  WITH CHECK (private.is_couple_member(couple_id));
CREATE POLICY "journals_delete" ON public.journals FOR DELETE TO authenticated
  USING (private.is_couple_member(couple_id) AND author_id = (SELECT auth.uid()));

-- journal_media
CREATE POLICY "journal_media_select" ON public.journal_media FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.journals j
      WHERE j.id = journal_id
        AND private.is_couple_member(j.couple_id)
        AND (j.is_private = false OR j.author_id = (SELECT auth.uid()))
    )
  );
CREATE POLICY "journal_media_insert" ON public.journal_media FOR INSERT TO authenticated
  WITH CHECK (private.is_couple_member(couple_id) AND uploader_id = (SELECT auth.uid()));
CREATE POLICY "journal_media_delete" ON public.journal_media FOR DELETE TO authenticated
  USING (private.is_couple_member(couple_id) AND uploader_id = (SELECT auth.uid()));

-- albums, photos, videos
CREATE POLICY "albums_all" ON public.albums FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id)) WITH CHECK (private.is_couple_member(couple_id));
CREATE POLICY "photos_all" ON public.photos FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id)) WITH CHECK (private.is_couple_member(couple_id));
CREATE POLICY "videos_all" ON public.videos FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id)) WITH CHECK (private.is_couple_member(couple_id));

-- messages, message_reactions, message_attachments
CREATE POLICY "messages_select" ON public.messages FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id));
CREATE POLICY "messages_insert" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (private.is_couple_member(couple_id) AND sender_id = (SELECT auth.uid()));
CREATE POLICY "messages_update" ON public.messages FOR UPDATE TO authenticated
  USING (private.is_couple_member(couple_id))
  WITH CHECK (private.is_couple_member(couple_id));

CREATE POLICY "msg_reactions_all" ON public.message_reactions FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id))
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

CREATE POLICY "msg_attachments_all" ON public.message_attachments FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id))
  WITH CHECK (private.is_couple_member(couple_id));

-- moods & mood_reactions
CREATE POLICY "moods_select" ON public.moods FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id));
CREATE POLICY "moods_insert" ON public.moods FOR INSERT TO authenticated
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));
CREATE POLICY "moods_update" ON public.moods FOR UPDATE TO authenticated
  USING (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()))
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

CREATE POLICY "mood_reactions_all" ON public.mood_reactions FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id))
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

-- questions, question_sessions, question_answers
CREATE POLICY "questions_select" ON public.questions FOR SELECT TO authenticated
  USING (is_active = true OR private.is_admin());
CREATE POLICY "questions_admin_all" ON public.questions FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

CREATE POLICY "q_sessions_all" ON public.question_sessions FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id)) WITH CHECK (private.is_couple_member(couple_id));
CREATE POLICY "q_answers_all" ON public.question_answers FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id))
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

-- anniversaries & events
CREATE POLICY "anniversaries_all" ON public.anniversaries FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id)) WITH CHECK (private.is_couple_member(couple_id));
CREATE POLICY "events_all" ON public.events FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id)) WITH CHECK (private.is_couple_member(couple_id));

-- interactions (Love Touch)
CREATE POLICY "interactions_select" ON public.interactions FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id));
CREATE POLICY "interactions_insert" ON public.interactions FOR INSERT TO authenticated
  WITH CHECK (private.is_couple_member(couple_id) AND sender_id = (SELECT auth.uid()));

-- notifications & notification_preferences
CREATE POLICY "notifications_select" ON public.notifications FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "notifications_insert" ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    OR (couple_id IS NOT NULL AND private.is_couple_member(couple_id))
    OR private.is_admin()
  );
CREATE POLICY "notifications_update" ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "notifications_delete" ON public.notifications FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "notif_prefs_all" ON public.notification_preferences FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- wishlists, wishlist_items, memory_places
CREATE POLICY "wishlists_all" ON public.wishlists FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id)) WITH CHECK (private.is_couple_member(couple_id));
CREATE POLICY "wishlist_items_all" ON public.wishlist_items FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id)) WITH CHECK (private.is_couple_member(couple_id));
CREATE POLICY "memory_places_all" ON public.memory_places FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id)) WITH CHECK (private.is_couple_member(couple_id));

-- games, game_sessions, game_answers
CREATE POLICY "games_select" ON public.games FOR SELECT TO authenticated
  USING (is_active = true OR private.is_admin());
CREATE POLICY "games_admin_all" ON public.games FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

CREATE POLICY "game_sessions_all" ON public.game_sessions FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id)) WITH CHECK (private.is_couple_member(couple_id));
CREATE POLICY "game_answers_all" ON public.game_answers FOR ALL TO authenticated
  USING (private.is_couple_member(couple_id))
  WITH CHECK (private.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

-- devices & user_settings
CREATE POLICY "devices_all" ON public.devices FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "user_settings_all" ON public.user_settings FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- reports
CREATE POLICY "reports_insert" ON public.reports FOR INSERT TO authenticated
  WITH CHECK (reporter_id = (SELECT auth.uid()));
CREATE POLICY "reports_select" ON public.reports FOR SELECT TO authenticated
  USING (reporter_id = (SELECT auth.uid()) OR private.is_admin());
CREATE POLICY "reports_admin_update" ON public.reports FOR UPDATE TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- admin_roles (read own or admin; never self-insert)
CREATE POLICY "admin_roles_select" ON public.admin_roles FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR private.is_admin());

-- activity_logs
CREATE POLICY "activity_logs_select" ON public.activity_logs FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (couple_id IS NOT NULL AND private.is_couple_member(couple_id)) OR private.is_admin());
CREATE POLICY "activity_logs_insert" ON public.activity_logs FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

-- ============================================================================
-- 4. Server-Verified RPCs for Couple Connection & Pet Actions
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_couple_with_invite(
  p_couple_name text DEFAULT 'Không gian của chúng mình',
  p_start_date date DEFAULT CURRENT_DATE,
  p_invitee_email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_existing_couple uuid;
  v_couple_id uuid;
  v_code text;
  v_invite_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Check if user already belongs to an active couple
  SELECT cm.couple_id INTO v_existing_couple
  FROM public.couple_members cm
  WHERE cm.user_id = v_user_id AND cm.left_at IS NULL
  LIMIT 1;

  IF v_existing_couple IS NOT NULL THEN
    -- Reuse existing pending couple if not paired yet, or error if active
    IF EXISTS (SELECT 1 FROM public.couples WHERE id = v_existing_couple AND status = 'active') THEN
      RAISE EXCEPTION 'Bạn đã thuộc một cặp đôi đang hoạt động.';
    END IF;
    v_couple_id := v_existing_couple;
  ELSE
    INSERT INTO public.couples (name, start_date, status, created_by)
    VALUES (COALESCE(NULLIF(trim(p_couple_name), ''), 'Không gian của chúng mình'), COALESCE(p_start_date, CURRENT_DATE), 'pending', v_user_id)
    RETURNING id INTO v_couple_id;

    INSERT INTO public.couple_members (couple_id, user_id, role)
    VALUES (v_couple_id, v_user_id, 'creator');

    INSERT INTO public.couple_settings (couple_id)
    VALUES (v_couple_id);
  END IF;

  -- Cancel previous pending invitations for this couple
  UPDATE public.couple_invitations
  SET status = 'cancelled'
  WHERE couple_id = v_couple_id AND status = 'pending';

  -- Generate 6-char uppercase code using built-in gen_random_uuid()
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  INSERT INTO public.couple_invitations (couple_id, inviter_id, invitee_email, invite_code)
  VALUES (v_couple_id, v_user_id, NULLIF(trim(p_invitee_email), ''), v_code)
  RETURNING id INTO v_invite_id;

  INSERT INTO public.activity_logs (user_id, couple_id, action, entity_type, entity_id)
  VALUES (v_user_id, v_couple_id, 'couple_invite_created', 'couple_invitations', v_invite_id);

  RETURN jsonb_build_object(
    'couple_id', v_couple_id,
    'invitation_id', v_invite_id,
    'invite_code', v_code
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_couple_invitation(p_invite_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_inv record;
  v_member_count integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.couple_members WHERE user_id = v_user_id AND left_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Bạn đã có cặp đôi rồi. Hãy rời cặp đôi hiện tại trước khi ghép đôi mới.';
  END IF;

  SELECT * INTO v_inv
  FROM public.couple_invitations
  WHERE invite_code = upper(trim(p_invite_code))
    AND status = 'pending'
    AND expires_at > now()
  LIMIT 1;

  IF v_inv IS NULL THEN
    RAISE EXCEPTION 'Mã ghép đôi không hợp lệ hoặc đã hết hạn.';
  END IF;

  IF v_inv.inviter_id = v_user_id THEN
    RAISE EXCEPTION 'Bạn không thể tự ghép đôi với chính mình.';
  END IF;

  SELECT count(*) INTO v_member_count
  FROM public.couple_members
  WHERE couple_id = v_inv.couple_id AND left_at IS NULL;

  IF v_member_count >= 2 THEN
    RAISE EXCEPTION 'Cặp đôi này đã đủ hai thành viên.';
  END IF;

  INSERT INTO public.couple_members (couple_id, user_id, role)
  VALUES (v_inv.couple_id, v_user_id, 'partner')
  ON CONFLICT (couple_id, user_id) DO UPDATE SET left_at = NULL, joined_at = now();

  UPDATE public.couples
  SET status = 'active'
  WHERE id = v_inv.couple_id;

  UPDATE public.couple_invitations
  SET status = 'accepted', invitee_id = v_user_id
  WHERE id = v_inv.id;

  INSERT INTO public.notifications (user_id, couple_id, actor_id, type, title, body, action_url)
  VALUES (
    v_inv.inviter_id,
    v_inv.couple_id,
    v_user_id,
    'couple_paired',
    'Ghép đôi thành công! 💕',
    'Người ấy đã chấp nhận lời mời kết nối của bạn.',
    '/home'
  );

  INSERT INTO public.activity_logs (user_id, couple_id, action, entity_type, entity_id)
  VALUES (v_user_id, v_inv.couple_id, 'couple_paired', 'couples', v_inv.couple_id);

  RETURN jsonb_build_object('couple_id', v_inv.couple_id, 'status', 'active');
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_couple_invitation(p_invitation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
BEGIN
  UPDATE public.couple_invitations
  SET status = 'cancelled'
  WHERE id = p_invitation_id AND inviter_id = v_user_id AND status = 'pending';
END;
$$;

CREATE OR REPLACE FUNCTION public.leave_couple()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_couple_id uuid;
BEGIN
  SELECT couple_id INTO v_couple_id
  FROM public.couple_members
  WHERE user_id = v_user_id AND left_at IS NULL
  LIMIT 1;

  IF v_couple_id IS NULL THEN
    RAISE EXCEPTION 'Bạn chưa thuộc cặp đôi nào.';
  END IF;

  UPDATE public.couple_members
  SET left_at = now()
  WHERE couple_id = v_couple_id AND left_at IS NULL;

  UPDATE public.couples
  SET status = 'dissolved'
  WHERE id = v_couple_id;

  INSERT INTO public.activity_logs (user_id, couple_id, action, entity_type, entity_id)
  VALUES (v_user_id, v_couple_id, 'couple_dissolved', 'couples', v_couple_id);
END;
$$;

REVOKE ALL ON FUNCTION public.create_couple_with_invite(text, date, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_couple_invitation(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_couple_invitation(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.leave_couple() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_couple_with_invite(text, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_couple_invitation(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_couple_invitation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_couple() TO authenticated;

-- ============================================================================
-- 5. Enable Supabase Realtime on live-synced tables
-- ============================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE
  public.messages,
  public.message_reactions,
  public.moods,
  public.mood_reactions,
  public.journals,
  public.photos,
  public.pets,
  public.pet_activities,
  public.locations,
  public.location_sharing_sessions,
  public.battery_status,
  public.interactions,
  public.notifications,
  public.game_sessions,
  public.game_answers,
  public.question_answers,
  public.couple_members,
  public.couples;
