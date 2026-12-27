-- ============================================================================
-- LOVE IN HEART — Migration 006: Fix create_couple_with_invite code generator
-- Replaces extensions.gen_random_bytes with built-in gen_random_uuid()
-- so SET search_path = '' works reliably on all Supabase projects.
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

  SELECT cm.couple_id INTO v_existing_couple
  FROM public.couple_members cm
  WHERE cm.user_id = v_user_id AND cm.left_at IS NULL
  LIMIT 1;

  IF v_existing_couple IS NOT NULL THEN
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

  UPDATE public.couple_invitations
  SET status = 'cancelled'
  WHERE couple_id = v_couple_id AND status = 'pending';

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
