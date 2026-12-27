-- ============================================================================
-- LOVE IN HEART — Migration 011: Big Update (Time Capsules & Live Status)
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS current_status text DEFAULT '🥰 Đang nhớ bạn',
  ADD COLUMN IF NOT EXISTS status_updated_at timestamptz DEFAULT now();

CREATE TABLE IF NOT EXISTS public.time_capsules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  unlock_at timestamptz NOT NULL,
  opened_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_time_capsules_couple ON public.time_capsules(couple_id, unlock_at ASC);

CREATE TRIGGER set_time_capsules_updated_at
  BEFORE UPDATE ON public.time_capsules
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.time_capsules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "time_capsules_select" ON public.time_capsules FOR SELECT TO authenticated
  USING (
    private.is_couple_member(couple_id)
    AND (author_id = (SELECT auth.uid()) OR unlock_at <= now())
  );

-- Metadata view so recipient can see sealed envelopes & countdown without reading locked content
CREATE OR REPLACE VIEW public.time_capsule_previews
WITH (security_invoker = false)
AS
SELECT
  tc.id,
  tc.couple_id,
  tc.author_id,
  tc.recipient_id,
  tc.title,
  CASE
    WHEN tc.author_id = (SELECT auth.uid()) OR tc.unlock_at <= now() THEN tc.content
    ELSE NULL
  END AS content,
  tc.unlock_at,
  tc.opened_at,
  tc.created_at,
  (tc.unlock_at <= now()) AS is_unlocked
FROM public.time_capsules tc
WHERE private.is_couple_member(tc.couple_id);

CREATE POLICY "time_capsules_insert" ON public.time_capsules FOR INSERT TO authenticated
  WITH CHECK (private.is_couple_member(couple_id) AND author_id = (SELECT auth.uid()));

CREATE POLICY "time_capsules_update" ON public.time_capsules FOR UPDATE TO authenticated
  USING (private.is_couple_member(couple_id) AND (author_id = (SELECT auth.uid()) OR unlock_at <= now()))
  WITH CHECK (private.is_couple_member(couple_id));

CREATE POLICY "time_capsules_delete" ON public.time_capsules FOR DELETE TO authenticated
  USING (private.is_couple_member(couple_id) AND author_id = (SELECT auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.time_capsules TO authenticated;
GRANT SELECT ON public.time_capsule_previews TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.time_capsules;
