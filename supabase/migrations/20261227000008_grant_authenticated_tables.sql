-- ============================================================================
-- LOVE IN HEART — Migration 008: Grant Data API table permissions to authenticated
-- Fixes "permission denied for table <name>" when Supabase project does not
-- auto-grant privileges on newly created tables in public schema.
-- All tables remain strictly protected by Row Level Security (RLS).
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated;
