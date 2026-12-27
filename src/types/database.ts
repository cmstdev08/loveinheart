export type GenderType = 'female' | 'male' | 'non_binary' | 'prefer_not_to_say';
export type CoupleStatus = 'pending' | 'active' | 'dissolved';
export type MoodType =
  | 'happy'
  | 'missing_you'
  | 'sad'
  | 'tired'
  | 'stressed'
  | 'sulking'
  | 'neutral'
  | 'in_love';
export type PetSpecies = 'cat' | 'dog' | 'bunny' | 'bear' | 'fox';
export type TouchType = 'heart' | 'kiss' | 'hug' | 'miss_you' | 'buzz' | 'sparkle' | 'quick_note';

export interface Profile {
  id: string;
  email: string | null;
  display_name: string;
  avatar_url: string | null;
  cover_url: string | null;
  bio: string | null;
  birth_date: string | null;
  gender: GenderType | null;
  is_banned: boolean;
  current_status?: string | null;
  status_updated_at?: string | null;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Couple {
  id: string;
  name: string;
  start_date: string;
  status: CoupleStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface CoupleMember {
  id: string;
  couple_id: string;
  user_id: string;
  role: 'creator' | 'partner';
  nickname: string | null;
  joined_at: string;
  left_at: string | null;
  profile?: Profile;
}

export interface CoupleInvitation {
  id: string;
  couple_id: string;
  inviter_id: string;
  invitee_email: string | null;
  invitee_id: string | null;
  invite_code: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
  expires_at: string;
  created_at: string;
}

export interface CoupleSettings {
  id: string;
  couple_id: string;
  theme_preset: string;
  home_wallpaper_url: string | null;
  chat_theme_preset?: string;
  chat_wallpaper_url?: string | null;
  accent_color: string;
  home_layout: 'classic' | 'minimal' | 'polaroid';
  allow_location_history: boolean;
}

export interface UserSettings {
  id: string;
  user_id: string;
  theme_mode: 'light' | 'dark' | 'system';
  app_theme_preset?: string;
  app_wallpaper_url?: string | null;
  language: 'vi' | 'en';
  haptics_enabled: boolean;
  share_online_status: boolean;
  share_battery: boolean;
}

export interface LocationEntry {
  id: string;
  couple_id: string;
  user_id: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speed_kmh: number | null;
  address_label: string | null;
  is_temporary: boolean;
  recorded_at: string;
}

export interface SpeedLimit {
  id: string;
  couple_id: string;
  target_user_id: string;
  set_by_user_id: string;
  max_speed_kmh: number;
  is_enabled: boolean;
  updated_at: string;
}

export interface LocationSharingSession {
  id: string;
  couple_id: string;
  user_id: string;
  is_sharing: boolean;
  mode: 'off' | 'continuous' | 'temporary';
  expires_at: string | null;
  updated_at: string;
}

export interface BatteryStatus {
  id: string;
  couple_id: string;
  user_id: string;
  level: number | null;
  is_charging: boolean | null;
  is_supported: boolean;
  platform: string;
  updated_at: string;
}

export interface Pet {
  id: string;
  couple_id: string;
  name: string;
  species: PetSpecies;
  level: number;
  experience: number;
  coins: number;
  hunger: number;
  happiness: number;
  energy: number;
  cleanliness: number;
  health: number;
  room_theme: string;
  last_cared_at: string;
}

export interface PetItem {
  id: string;
  name: string;
  category: 'food' | 'toy' | 'accessory' | 'decor' | 'medicine';
  price: number;
  hunger_boost: number;
  happiness_boost: number;
  energy_boost: number;
  cleanliness_boost: number;
  health_boost: number;
  min_level: number;
  icon_key: string;
}

export interface JournalEntry {
  id: string;
  couple_id: string;
  author_id: string;
  title: string;
  content: string;
  entry_date: string;
  location_name: string | null;
  mood_tag: string | null;
  is_private: boolean;
  is_milestone: boolean;
  created_at: string;
  updated_at: string;
  media?: JournalMedia[];
}

export interface JournalMedia {
  id: string;
  journal_id: string;
  couple_id: string;
  uploader_id: string;
  storage_path: string;
  media_type: 'image' | 'video';
}

export interface Album {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  description: string | null;
  cover_path: string | null;
  created_at: string;
}

export interface PhotoItem {
  id: string;
  couple_id: string;
  album_id: string | null;
  uploader_id: string;
  storage_path: string;
  thumbnail_path: string | null;
  caption: string | null;
  taken_at: string | null;
  is_favorite: boolean;
  file_size: number | null;
  mime_type: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  couple_id: string;
  sender_id: string;
  content: string;
  message_type: 'text' | 'image' | 'video' | 'voice' | 'sticker' | 'heart_effect';
  reply_to_id: string | null;
  is_pinned: boolean;
  is_recalled: boolean;
  edited_at: string | null;
  read_at: string | null;
  created_at: string;
  reactions?: MessageReaction[];
  attachments?: MessageAttachment[];
}

export interface MessageReaction {
  id: string;
  message_id: string;
  couple_id: string;
  user_id: string;
  emoji: string;
}

export interface MessageAttachment {
  id: string;
  message_id: string;
  couple_id: string;
  storage_path: string;
  file_type: 'image' | 'video' | 'audio' | 'sticker';
  file_size: number | null;
  duration_seconds: number | null;
}

export interface MoodEntry {
  id: string;
  couple_id: string;
  user_id: string;
  mood_type: MoodType;
  emoji: string;
  note: string | null;
  photo_path: string | null;
  mood_date: string;
  created_at: string;
}

export interface QuestionItem {
  id: string;
  category: string;
  prompt: string;
  is_daily: boolean;
}

export interface QuestionSession {
  id: string;
  couple_id: string;
  question_id: string;
  session_date: string;
  status: 'open' | 'completed';
  question?: QuestionItem;
  answers?: QuestionAnswer[];
}

export interface QuestionAnswer {
  id: string;
  session_id: string;
  couple_id: string;
  user_id: string;
  answer: string;
  created_at: string;
}

export interface CountdownEvent {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  category: 'birthday' | 'anniversary' | 'valentine' | 'holiday' | 'meetup' | 'trip' | 'special';
  target_at: string;
  cover_path: string | null;
  note: string | null;
  notify_enabled: boolean;
  created_at: string;
}

export interface LoveInteraction {
  id: string;
  couple_id: string;
  sender_id: string;
  receiver_id: string;
  touch_type: TouchType;
  message: string | null;
  vibrate: boolean;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  couple_id: string | null;
  actor_id: string | null;
  type: string;
  title: string;
  body: string;
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}

export interface WishlistItem {
  id: string;
  wishlist_id: string;
  couple_id: string;
  created_by: string;
  title: string;
  note: string | null;
  image_path: string | null;
  priority: 'low' | 'medium' | 'high';
  is_completed: boolean;
  completed_at: string | null;
  created_at: string;
}

export interface MemoryPlace {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  category: 'first_met' | 'first_date' | 'restaurant' | 'travel' | 'date' | 'special';
  latitude: number;
  longitude: number;
  address: string | null;
  visited_at: string;
  note: string | null;
  photo_path: string | null;
  created_at: string;
}

export interface GameCatalogItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  game_type: string;
  config: Record<string, unknown>;
}

export interface GameSession {
  id: string;
  couple_id: string;
  game_id: string;
  started_by: string;
  status: 'active' | 'completed';
  state: Record<string, unknown>;
  score: number;
  created_at: string;
}

export interface TimeCapsule {
  id: string;
  couple_id: string;
  author_id: string;
  recipient_id: string;
  title: string;
  content: string | null;
  unlock_at: string;
  opened_at: string | null;
  created_at: string;
  is_unlocked: boolean;
}
