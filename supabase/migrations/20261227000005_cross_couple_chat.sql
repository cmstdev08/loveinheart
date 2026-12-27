-- ============================================================================
-- LOVE IN HEART — Migration 005: Cross-Couple Messaging (Giữa các cặp đôi)
-- Keeps all private couple data strictly isolated; only opt-in cross-couple
-- rooms and messages are shared between participating couples.
-- ============================================================================

CREATE TABLE public.cross_couple_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_a_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  couple_b_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (couple_a_id <> couple_b_id)
);

CREATE UNIQUE INDEX idx_cross_couple_pair
  ON public.cross_couple_rooms (LEAST(couple_a_id, couple_b_id), GREATEST(couple_a_id, couple_b_id));

CREATE TRIGGER set_cross_couple_rooms_updated_at
  BEFORE UPDATE ON public.cross_couple_rooms
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE public.cross_couple_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.cross_couple_rooms(id) ON DELETE CASCADE,
  sender_couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_cross_couple_messages_room_time
  ON public.cross_couple_messages(room_id, created_at ASC);

ALTER TABLE public.cross_couple_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cross_couple_messages ENABLE ROW LEVEL SECURITY;

-- Only members of couple_a or couple_b can view or create rooms
CREATE POLICY "cross_rooms_select" ON public.cross_couple_rooms FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_a_id) OR private.is_couple_member(couple_b_id));

CREATE POLICY "cross_rooms_insert" ON public.cross_couple_rooms FOR INSERT TO authenticated
  WITH CHECK (
    (private.is_couple_member(couple_a_id) OR private.is_couple_member(couple_b_id))
    AND created_by = (SELECT auth.uid())
  );

-- Only members of the two couples in the room can read/send messages
CREATE POLICY "cross_msgs_select" ON public.cross_couple_messages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.cross_couple_rooms r
      WHERE r.id = room_id
        AND (private.is_couple_member(r.couple_a_id) OR private.is_couple_member(r.couple_b_id))
    )
  );

CREATE POLICY "cross_msgs_insert" ON public.cross_couple_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND private.is_couple_member(sender_couple_id)
    AND EXISTS (
      SELECT 1 FROM public.cross_couple_rooms r
      WHERE r.id = room_id
        AND (r.couple_a_id = sender_couple_id OR r.couple_b_id = sender_couple_id)
    )
  );

-- Secure RPC to start/open a chat room with another active couple by their Couple ID or Name
CREATE OR REPLACE FUNCTION public.open_cross_couple_room(p_target_couple_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_my_couple_id uuid;
  v_room_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT cm.couple_id INTO v_my_couple_id
  FROM public.couple_members cm
  JOIN public.couples c ON c.id = cm.couple_id
  WHERE cm.user_id = v_user_id AND cm.left_at IS NULL AND c.status = 'active'
  LIMIT 1;

  IF v_my_couple_id IS NULL THEN
    RAISE EXCEPTION 'Bạn cần ghép đôi trước khi nhắn tin với cặp đôi khác.';
  END IF;

  IF v_my_couple_id = p_target_couple_id THEN
    RAISE EXCEPTION 'Không thể tạo phòng chat với chính cặp đôi của bạn.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.couples WHERE id = p_target_couple_id AND status = 'active') THEN
    RAISE EXCEPTION 'Cặp đôi đích không tồn tại hoặc chưa hoạt động.';
  END IF;

  SELECT id INTO v_room_id
  FROM public.cross_couple_rooms
  WHERE LEAST(couple_a_id, couple_b_id) = LEAST(v_my_couple_id, p_target_couple_id)
    AND GREATEST(couple_a_id, couple_b_id) = GREATEST(v_my_couple_id, p_target_couple_id)
  LIMIT 1;

  IF v_room_id IS NULL THEN
    INSERT INTO public.cross_couple_rooms (couple_a_id, couple_b_id, created_by)
    VALUES (v_my_couple_id, p_target_couple_id, v_user_id)
    RETURNING id INTO v_room_id;
  END IF;

  RETURN v_room_id;
END;
$$;

-- Helper RPC to list active couples (public display name & id only, no private data)
CREATE OR REPLACE FUNCTION public.list_discoverable_couples()
RETURNS TABLE (id uuid, name text, start_date date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT c.id, c.name, c.start_date
  FROM public.couples c
  WHERE c.status = 'active'
  ORDER BY c.created_at DESC
  LIMIT 50;
$$;

REVOKE ALL ON FUNCTION public.open_cross_couple_room(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_discoverable_couples() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.open_cross_couple_room(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_discoverable_couples() TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE
  public.cross_couple_rooms,
  public.cross_couple_messages;
