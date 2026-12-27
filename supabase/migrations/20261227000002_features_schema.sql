-- ============================================================================
-- LOVE IN HEART — Migration 002: Feature Tables (Tables 6 to 36)
-- ============================================================================

-- 6. locations
CREATE TABLE public.locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  accuracy double precision,
  address_label text,
  is_temporary boolean NOT NULL DEFAULT false,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_locations_couple_user_time ON public.locations(couple_id, user_id, recorded_at DESC);

-- 7. location_sharing_sessions
CREATE TABLE public.location_sharing_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_sharing boolean NOT NULL DEFAULT false,
  mode text NOT NULL DEFAULT 'off' CHECK (mode IN ('off', 'continuous', 'temporary')),
  expires_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (couple_id, user_id)
);

CREATE TRIGGER set_location_sharing_sessions_updated_at
  BEFORE UPDATE ON public.location_sharing_sessions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 8. battery_status
CREATE TABLE public.battery_status (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  level integer CHECK (level >= 0 AND level <= 100),
  is_charging boolean,
  is_supported boolean NOT NULL DEFAULT false,
  platform text NOT NULL DEFAULT 'web',
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (couple_id, user_id)
);

CREATE TRIGGER set_battery_status_updated_at
  BEFORE UPDATE ON public.battery_status
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 9. pets
CREATE TABLE public.pets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL UNIQUE REFERENCES public.couples(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Mochi',
  species text NOT NULL CHECK (species IN ('cat', 'dog', 'bunny', 'bear', 'fox')),
  level integer NOT NULL DEFAULT 1 CHECK (level >= 1),
  experience integer NOT NULL DEFAULT 0 CHECK (experience >= 0),
  coins integer NOT NULL DEFAULT 100 CHECK (coins >= 0),
  hunger integer NOT NULL DEFAULT 80 CHECK (hunger >= 0 AND hunger <= 100),
  happiness integer NOT NULL DEFAULT 80 CHECK (happiness >= 0 AND happiness <= 100),
  energy integer NOT NULL DEFAULT 80 CHECK (energy >= 0 AND energy <= 100),
  cleanliness integer NOT NULL DEFAULT 80 CHECK (cleanliness >= 0 AND cleanliness <= 100),
  health integer NOT NULL DEFAULT 95 CHECK (health >= 0 AND health <= 100),
  room_theme text NOT NULL DEFAULT 'pastel-nursery',
  last_cared_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_pets_updated_at
  BEFORE UPDATE ON public.pets
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 10. pet_items
CREATE TABLE public.pet_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('food', 'toy', 'accessory', 'decor', 'medicine')),
  price integer NOT NULL DEFAULT 20 CHECK (price >= 0),
  hunger_boost integer NOT NULL DEFAULT 0,
  happiness_boost integer NOT NULL DEFAULT 0,
  energy_boost integer NOT NULL DEFAULT 0,
  cleanliness_boost integer NOT NULL DEFAULT 0,
  health_boost integer NOT NULL DEFAULT 0,
  min_level integer NOT NULL DEFAULT 1,
  icon_key text NOT NULL DEFAULT 'sparkles',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. pet_inventory
CREATE TABLE public.pet_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  pet_id uuid NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.pet_items(id) ON DELETE CASCADE,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  is_equipped boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pet_id, item_id)
);

CREATE TRIGGER set_pet_inventory_updated_at
  BEFORE UPDATE ON public.pet_inventory
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 12. pet_activities
CREATE TABLE public.pet_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  pet_id uuid NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action_type text NOT NULL CHECK (action_type IN ('feed', 'bath', 'play', 'sleep', 'heal', 'equip', 'daily_task')),
  xp_gained integer NOT NULL DEFAULT 10,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_pet_activities_pet_time ON public.pet_activities(pet_id, created_at DESC);

-- 13. journals
CREATE TABLE public.journals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  location_name text,
  mood_tag text,
  is_private boolean NOT NULL DEFAULT false,
  is_milestone boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_journals_couple_date ON public.journals(couple_id, entry_date DESC);

CREATE TRIGGER set_journals_updated_at
  BEFORE UPDATE ON public.journals
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 14. journal_media
CREATE TABLE public.journal_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_id uuid NOT NULL REFERENCES public.journals(id) ON DELETE CASCADE,
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  uploader_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 15. albums
CREATE TABLE public.albums (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text DEFAULT '',
  cover_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_albums_couple ON public.albums(couple_id, created_at DESC);

CREATE TRIGGER set_albums_updated_at
  BEFORE UPDATE ON public.albums
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 16. photos
CREATE TABLE public.photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  album_id uuid REFERENCES public.albums(id) ON DELETE SET NULL,
  uploader_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  thumbnail_path text,
  caption text DEFAULT '',
  taken_at timestamptz DEFAULT now(),
  is_favorite boolean NOT NULL DEFAULT false,
  file_size bigint,
  mime_type text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_photos_couple_created ON public.photos(couple_id, created_at DESC);

CREATE TRIGGER set_photos_updated_at
  BEFORE UPDATE ON public.photos
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 17. videos
CREATE TABLE public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  album_id uuid REFERENCES public.albums(id) ON DELETE SET NULL,
  uploader_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  caption text DEFAULT '',
  duration_seconds integer,
  is_favorite boolean NOT NULL DEFAULT false,
  file_size bigint,
  mime_type text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_videos_couple_created ON public.videos(couple_id, created_at DESC);

CREATE TRIGGER set_videos_updated_at
  BEFORE UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 18. messages
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL DEFAULT '',
  message_type text NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'video', 'voice', 'sticker', 'heart_effect')),
  reply_to_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  is_pinned boolean NOT NULL DEFAULT false,
  is_recalled boolean NOT NULL DEFAULT false,
  edited_at timestamptz,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_messages_couple_created ON public.messages(couple_id, created_at DESC);

CREATE TRIGGER set_messages_updated_at
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 19. message_reactions
CREATE TABLE public.message_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id, emoji)
);

-- 20. message_attachments
CREATE TABLE public.message_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  file_type text NOT NULL CHECK (file_type IN ('image', 'video', 'audio', 'sticker')),
  file_size bigint,
  duration_seconds integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 21. moods
CREATE TABLE public.moods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mood_type text NOT NULL CHECK (mood_type IN ('happy', 'missing_you', 'sad', 'tired', 'stressed', 'sulking', 'neutral', 'in_love')),
  emoji text NOT NULL,
  note text DEFAULT '',
  photo_path text,
  mood_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_moods_couple_date ON public.moods(couple_id, mood_date DESC, created_at DESC);

CREATE TRIGGER set_moods_updated_at
  BEFORE UPDATE ON public.moods
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 22. mood_reactions
CREATE TABLE public.mood_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mood_id uuid NOT NULL REFERENCES public.moods(id) ON DELETE CASCADE,
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message text NOT NULL DEFAULT 'Ôm bạn một cái thật chặt!',
  emoji text NOT NULL DEFAULT '🤍',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 23. questions
CREATE TABLE public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('getting_to_know', 'memories', 'love', 'future', 'hobbies', 'fun', 'deep', 'challenge')),
  prompt text NOT NULL,
  is_daily boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 24. question_sessions
CREATE TABLE public.question_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  session_date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (couple_id, question_id, session_date)
);

CREATE TRIGGER set_question_sessions_updated_at
  BEFORE UPDATE ON public.question_sessions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 25. question_answers
CREATE TABLE public.question_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.question_sessions(id) ON DELETE CASCADE,
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  answer text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, user_id)
);

CREATE TRIGGER set_question_answers_updated_at
  BEFORE UPDATE ON public.question_answers
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 26. anniversaries
CREATE TABLE public.anniversaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  title text NOT NULL,
  anniversary_date date NOT NULL,
  is_recurring boolean NOT NULL DEFAULT true,
  note text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_anniversaries_updated_at
  BEFORE UPDATE ON public.anniversaries
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 27. events (Countdowns)
CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'special' CHECK (category IN ('birthday', 'anniversary', 'valentine', 'holiday', 'meetup', 'trip', 'special')),
  target_at timestamptz NOT NULL,
  cover_path text,
  note text DEFAULT '',
  notify_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_events_couple_target ON public.events(couple_id, target_at ASC);

CREATE TRIGGER set_events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 28. interactions (Love Touch)
CREATE TABLE public.interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  touch_type text NOT NULL CHECK (touch_type IN ('heart', 'kiss', 'hug', 'miss_you', 'buzz', 'sparkle', 'quick_note')),
  message text,
  vibrate boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_interactions_couple_time ON public.interactions(couple_id, created_at DESC);

-- 29. notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  couple_id uuid REFERENCES public.couples(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  action_url text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

-- 30. notification_preferences
CREATE TABLE public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  chat_enabled boolean NOT NULL DEFAULT true,
  mood_enabled boolean NOT NULL DEFAULT true,
  journal_enabled boolean NOT NULL DEFAULT true,
  gallery_enabled boolean NOT NULL DEFAULT true,
  touch_enabled boolean NOT NULL DEFAULT true,
  event_enabled boolean NOT NULL DEFAULT true,
  pet_enabled boolean NOT NULL DEFAULT true,
  quiet_hours_start time,
  quiet_hours_end time,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 31. wishlists
CREATE TABLE public.wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'activity' CHECK (category IN ('place', 'food', 'movie', 'gift', 'activity')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_wishlists_updated_at
  BEFORE UPDATE ON public.wishlists
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 32. wishlist_items
CREATE TABLE public.wishlist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_id uuid NOT NULL REFERENCES public.wishlists(id) ON DELETE CASCADE,
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  note text DEFAULT '',
  image_path text,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  is_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_wishlist_items_couple ON public.wishlist_items(couple_id, is_completed, priority);

CREATE TRIGGER set_wishlist_items_updated_at
  BEFORE UPDATE ON public.wishlist_items
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 33. memory_places (Love Map)
CREATE TABLE public.memory_places (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'date' CHECK (category IN ('first_met', 'first_date', 'restaurant', 'travel', 'date', 'special')),
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  address text DEFAULT '',
  visited_at date NOT NULL DEFAULT CURRENT_DATE,
  note text DEFAULT '',
  photo_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_memory_places_couple ON public.memory_places(couple_id, visited_at DESC);

CREATE TRIGGER set_memory_places_updated_at
  BEFORE UPDATE ON public.memory_places
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 34. games
CREATE TABLE public.games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL,
  game_type text NOT NULL CHECK (game_type IN ('guess_preference', 'who_knows_better', 'love_quiz', 'truth_or_dare', 'spin_wheel', 'couple_bingo', 'daily_challenge')),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 35. game_sessions
CREATE TABLE public.game_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  started_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  score integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_game_sessions_couple ON public.game_sessions(couple_id, created_at DESC);

CREATE TRIGGER set_game_sessions_updated_at
  BEFORE UPDATE ON public.game_sessions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 36. game_answers
CREATE TABLE public.game_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  round_index integer NOT NULL DEFAULT 0,
  answer jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
