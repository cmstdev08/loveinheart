-- ============================================================================
-- LOVE IN HEART — Migration 007: Reliable get_my_couple_context() RPC
-- Returns the authenticated user's profile, active couple, partner profile,
-- couple_settings, user_settings, and is_admin in a single server-verified call.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_my_couple_context()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_email text := (SELECT auth.jwt()->>'email');
  v_profile jsonb;
  v_user_settings jsonb;
  v_is_admin boolean;
  v_couple_id uuid;
  v_couple jsonb;
  v_partner_id uuid;
  v_partner jsonb;
  v_couple_settings jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Ensure profile & user_settings exist for older accounts
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (v_user_id, v_email, split_part(COALESCE(v_email, 'User'), '@', 1))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_settings (user_id)
  VALUES (v_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT to_jsonb(p.*) INTO v_profile FROM public.profiles p WHERE p.id = v_user_id;
  SELECT to_jsonb(us.*) INTO v_user_settings FROM public.user_settings us WHERE us.user_id = v_user_id;
  SELECT EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = v_user_id) INTO v_is_admin;

  SELECT cm.couple_id INTO v_couple_id
  FROM public.couple_members cm
  WHERE cm.user_id = v_user_id AND cm.left_at IS NULL
  LIMIT 1;

  IF v_couple_id IS NOT NULL THEN
    SELECT to_jsonb(c.*) INTO v_couple FROM public.couples c WHERE c.id = v_couple_id;
    SELECT to_jsonb(cs.*) INTO v_couple_settings FROM public.couple_settings cs WHERE cs.couple_id = v_couple_id;

    SELECT cm.user_id INTO v_partner_id
    FROM public.couple_members cm
    WHERE cm.couple_id = v_couple_id
      AND cm.user_id <> v_user_id
      AND cm.left_at IS NULL
    LIMIT 1;

    IF v_partner_id IS NOT NULL THEN
      SELECT to_jsonb(p.*) INTO v_partner FROM public.profiles p WHERE p.id = v_partner_id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'profile', v_profile,
    'userSettings', v_user_settings,
    'isAdmin', v_is_admin,
    'couple', v_couple,
    'partner', v_partner,
    'coupleSettings', v_couple_settings
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_couple_context() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_couple_context() TO authenticated;
