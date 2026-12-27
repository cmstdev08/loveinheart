-- ============================================================================
-- LOVE IN HEART — Migration 010: Custom App & Chat Dialog Backgrounds
-- ============================================================================

ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS app_theme_preset text NOT NULL DEFAULT 'romantic-pink',
  ADD COLUMN IF NOT EXISTS app_wallpaper_url text;

ALTER TABLE public.couple_settings
  ADD COLUMN IF NOT EXISTS chat_theme_preset text NOT NULL DEFAULT 'default',
  ADD COLUMN IF NOT EXISTS chat_wallpaper_url text;
