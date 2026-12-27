-- ============================================================================
-- LOVE IN HEART — Migration 009: Movement Speed Tracking & Partner Speed Limits
-- ============================================================================

ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS speed_kmh double precision DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.speed_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  target_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  set_by_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  max_speed_kmh integer NOT NULL DEFAULT 60 CHECK (max_speed_kmh >= 10 AND max_speed_kmh <= 250),
  is_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (couple_id, target_user_id),
  CHECK (target_user_id <> set_by_user_id)
);

CREATE TRIGGER set_speed_limits_updated_at
  BEFORE UPDATE ON public.speed_limits
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.speed_limits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "speed_limits_select" ON public.speed_limits FOR SELECT TO authenticated
  USING (private.is_couple_member(couple_id));

-- Only the partner (set_by_user_id = auth.uid(), target_user_id <> auth.uid()) can set/update the limit
CREATE POLICY "speed_limits_insert" ON public.speed_limits FOR INSERT TO authenticated
  WITH CHECK (
    private.is_couple_member(couple_id)
    AND set_by_user_id = (SELECT auth.uid())
    AND target_user_id <> (SELECT auth.uid())
  );

CREATE POLICY "speed_limits_update" ON public.speed_limits FOR UPDATE TO authenticated
  USING (
    private.is_couple_member(couple_id)
    AND set_by_user_id = (SELECT auth.uid())
    AND target_user_id <> (SELECT auth.uid())
  )
  WITH CHECK (
    private.is_couple_member(couple_id)
    AND set_by_user_id = (SELECT auth.uid())
    AND target_user_id <> (SELECT auth.uid())
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.speed_limits TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.speed_limits;
