-- ============================================================================
-- LOVE IN HEART — Migration 004: Private Storage Buckets & RLS
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('couple-media', 'couple-media', false, 52428800, ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']),
  ('journal-media', 'journal-media', false, 52428800, ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']),
  ('chat-media', 'chat-media', false, 52428800, ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'audio/webm', 'audio/mp4', 'audio/mpeg']),
  ('memory-media', 'memory-media', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Avatars: folder = {user_id}/...
-- Readable by self and active partner (via private.share_couple_with)
CREATE POLICY "avatars_select" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR private.share_couple_with(((storage.foldername(name))[1])::uuid)
    )
  );

CREATE POLICY "avatars_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "avatars_update" ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "avatars_delete" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- Couple-scoped private buckets: folder = {couple_id}/...
CREATE POLICY "couple_buckets_select" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id IN ('couple-media', 'journal-media', 'chat-media', 'memory-media')
    AND private.is_couple_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY "couple_buckets_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('couple-media', 'journal-media', 'chat-media', 'memory-media')
    AND private.is_couple_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY "couple_buckets_update" ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('couple-media', 'journal-media', 'chat-media', 'memory-media')
    AND private.is_couple_member(((storage.foldername(name))[1])::uuid)
  )
  WITH CHECK (
    bucket_id IN ('couple-media', 'journal-media', 'chat-media', 'memory-media')
    AND private.is_couple_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY "couple_buckets_delete" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id IN ('couple-media', 'journal-media', 'chat-media', 'memory-media')
    AND private.is_couple_member(((storage.foldername(name))[1])::uuid)
  );
