-- Runady baseline schema
--
-- One migration that creates everything a fresh Supabase project needs:
-- tables, enums, helper functions, triggers, row level security policies
-- and the storage buckets the app uploads to.
--
-- Apply with `supabase db push` (after `supabase link`), or paste this file
-- into the Supabase SQL editor and run it once.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
SET client_min_messages = warning;


-- ---------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.export_platform AS ENUM ('tiktok', 'instagram_reels', 'youtube_shorts', 'facebook_reels', 'twitter', 'linkedin', 'raw');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.life_force_desire AS ENUM ('survival_life_extension', 'food_beverages', 'freedom_from_fear', 'sexual_companionship', 'comfortable_living', 'superiority_winning', 'care_protection_loved_ones', 'social_approval');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.production_status AS ENUM ('draft', 'queued', 'generating_audio', 'generating_video', 'post_processing', 'completed', 'failed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.script_type AS ENUM ('affirmation_vision', 'problem_solution', 'quiet_truth', 'pattern_interrupt', 'story_based', 'soft_bridge', 'testimonial_bridge', 'direct_ask');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------
-- Generic updated_at trigger function
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ab_test_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ab_test_id uuid NOT NULL,
  generation_id uuid,
  name text NOT NULL,
  impressions integer NOT NULL DEFAULT 0,
  clicks integer NOT NULL DEFAULT 0,
  conversions integer NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ab_tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id uuid,
  name text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'draft',
  winner_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ad_iterations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  parent_ad_id UUID,
  iteration_type TEXT NOT NULL,
  generation_id UUID,
  performance_vs_parent DECIMAL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  original_ad_id UUID,
  patterns_used UUID[],
  changes_summary TEXT,
  script JSONB,
  visual_description TEXT,
  production_id UUID,
  metrics JSONB,
  comparison_to_original JSONB,
  status TEXT DEFAULT 'draft',
  workspace_id UUID
);

CREATE TABLE IF NOT EXISTS public.assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id uuid,
  type text NOT NULL,
  name text NOT NULL,
  url text NOT NULL,
  thumbnail_url text,
  file_size bigint,
  mime_type text,
  metadata jsonb,
  tags text[] NOT NULL DEFAULT '{}',
  collection_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.avatar_research (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  niche TEXT NOT NULL,
  research_sources JSONB,
  pain_language JSONB,
  aspiration_language JSONB,
  failed_solutions JSONB,
  objections JSONB,
  emotional_triggers JSONB,
  keywords TEXT[],
  demographics JSONB,
  psychographics JSONB,
  raw_research TEXT,
  ai_analysis TEXT,
  status TEXT DEFAULT 'in_progress',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  workspace_id UUID,
  analysis_result jsonb,
  name text
);

CREATE TABLE IF NOT EXISTS public.batch_productions (
  batch_id UUID NOT NULL,
  production_id UUID NOT NULL,
  position INTEGER,
  PRIMARY KEY (batch_id, production_id)
);

CREATE TABLE IF NOT EXISTS public.brand_kits (
  accent_color text NOT NULL DEFAULT '#6366F1',
  brand_names text[],
  business_description text,
  business_name text,
  business_type text,
  callouts text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  ctas text[],
  font_primary text NOT NULL DEFAULT 'Inter',
  font_secondary text NOT NULL DEFAULT 'Inter',
  guidelines text,
  headlines text[],
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  is_default boolean NOT NULL DEFAULT false,
  logo_dark_url text,
  logo_url text,
  name text NOT NULL,
  negative_audience_tones text[],
  offers text[],
  price_points text[],
  primary_color text NOT NULL DEFAULT '#111827',
  reference_images text[],
  secondary_color text NOT NULL DEFAULT '#FFFFFF',
  style_notes text,
  subheadlines text[],
  taglines text[],
  target_audience text,
  tone_of_voice text,
  unique_value_proposition text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL,
  workspace_id uuid
);

CREATE TABLE IF NOT EXISTS public.brand_research_cache (
  url_hash TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  research JSONB NOT NULL,
  model_used TEXT NOT NULL DEFAULT 'claude-haiku-4-5',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days')
);

CREATE TABLE IF NOT EXISTS public.campaign_briefs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL,
  business_name TEXT,
  business_type TEXT NOT NULL DEFAULT 'service',
  business_description TEXT,
  target_audience TEXT,
  unique_value_proposition TEXT,
  brand_colors TEXT[] DEFAULT '{}',
  brand_fonts TEXT[] DEFAULT '{}',
  tone_of_voice TEXT DEFAULT 'professional',
  reference_images TEXT[] DEFAULT '{}',
  style_notes TEXT,
  product_images TEXT[] DEFAULT '{}',
  product_name TEXT,
  product_description TEXT,
  service_name TEXT,
  service_description TEXT,
  headlines TEXT[] DEFAULT '{}',
  subheadlines TEXT[] DEFAULT '{}',
  ctas TEXT[] DEFAULT '{}',
  callouts TEXT[] DEFAULT '{}',
  price_points TEXT[] DEFAULT '{}',
  offers TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.campaign_characters (
  campaign_id uuid NOT NULL,
  character_id uuid NOT NULL,
  created_at timestamptz,
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  is_active boolean,
  voice_id uuid,
  weight double precision
);

CREATE TABLE IF NOT EXISTS public.campaign_daily_stats (
  campaign_id uuid NOT NULL,
  created_at timestamptz,
  date date NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  productions_completed double precision,
  productions_failed double precision,
  productions_started double precision,
  scripts_approved double precision,
  scripts_generated double precision,
  scripts_rejected double precision,
  updated_at timestamptz,
  videos_posted double precision
);

CREATE TABLE IF NOT EXISTS public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  color TEXT NOT NULL DEFAULT '#3B82F6',
  product_url TEXT,
  target_audience TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  generation_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  workspace_id UUID,
  auto_approve_enabled boolean,
  auto_approve_threshold double precision,
  daily_quota integer,
  default_aspect_ratio text,
  default_character_id uuid,
  default_video_provider text,
  default_voice_id uuid,
  guardrails jsonb,
  niche text,
  schedule_days integer[] DEFAULT '{}',
  schedule_times text[],
  schedule_timezone text,
  target_platforms text[]
);

CREATE TABLE IF NOT EXISTS public.character_presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  gender TEXT,
  age_range TEXT,
  face_shape JSONB DEFAULT '{}'::jsonb,
  eyes JSONB DEFAULT '{}'::jsonb,
  nose JSONB DEFAULT '{}'::jsonb,
  mouth_lips JSONB DEFAULT '{}'::jsonb,
  skin JSONB DEFAULT '{}'::jsonb,
  hair JSONB DEFAULT '{}'::jsonb,
  age_build JSONB DEFAULT '{}'::jsonb,
  distinctive_features JSONB DEFAULT '[]'::jsonb,
  overall_impression TEXT[] DEFAULT '{}',
  full_character_prompt TEXT,
  style_keywords TEXT[] DEFAULT '{}',
  best_for TEXT[] DEFAULT '{}',
  preview_image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.character_voices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_voice_id TEXT,
  name TEXT NOT NULL,
  voice_description TEXT,
  creation_method TEXT DEFAULT 'design',
  settings JSONB DEFAULT '{}'::jsonb,
  metadata JSONB DEFAULT '{}'::jsonb,
  voice_design_prompt TEXT,
  sample_audio_url TEXT,
  sample_duration_seconds NUMERIC(6,2),
  is_active BOOLEAN DEFAULT false,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  workspace_id UUID,
  is_primary boolean DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.characters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  niche text,
  vibe text,
  identity_card jsonb NOT NULL DEFAULT '{}'::jsonb,
  prompt_seed text NOT NULL,
  realism_keywords text[] NOT NULL DEFAULT '{}',
  outfit_variations jsonb NOT NULL DEFAULT '[]'::jsonb,
  reference_images text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  user_id UUID,
  description TEXT,
  preset_data JSONB DEFAULT '{}'::jsonb,
  reference_image_url TEXT
);

CREATE TABLE IF NOT EXISTS public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id uuid,
  name text NOT NULL,
  description text,
  cover_url text,
  is_public boolean NOT NULL DEFAULT false,
  is_favorite boolean NOT NULL DEFAULT false,
  item_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, post_id)
);

CREATE TABLE IF NOT EXISTS public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id uuid,
  generation_id uuid,
  title text,
  description text,
  media_url text NOT NULL,
  thumbnail_url text,
  media_type text NOT NULL DEFAULT 'video',
  show_prompt boolean NOT NULL DEFAULT false,
  show_model boolean NOT NULL DEFAULT true,
  prompt text,
  model text,
  tags text[] DEFAULT '{}',
  category text,
  like_count integer NOT NULL DEFAULT 0,
  view_count integer NOT NULL DEFAULT 0,
  save_count integer NOT NULL DEFAULT 0,
  flagged_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'published',
  author_name text,
  show_author boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id uuid NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_saves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, post_id)
);

CREATE TABLE IF NOT EXISTS public.daily_generation_counts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  date date NOT NULL DEFAULT current_date,
  video_count int DEFAULT 0,
  image_count int DEFAULT 0,
  UNIQUE(workspace_id, date)
);

CREATE TABLE IF NOT EXISTS public.generations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  type TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt TEXT NOT NULL,
  config JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'pending',
  output_url TEXT,
  thumbnail_url TEXT,
  duration INTEGER,
  credits_used INTEGER DEFAULT 0,
  error TEXT,
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  workspace_id UUID,
  collection_id uuid
);

CREATE TABLE IF NOT EXISTS public.hook_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hook_type TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  formula TEXT NOT NULL,
  why_it_works TEXT,
  variation_levers JSONB DEFAULT '{}'::jsonb,
  examples JSONB DEFAULT '[]'::jsonb,
  energy_level INT CHECK (energy_level BETWEEN 1 AND 10),
  best_for TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ig_scrape_cache (
  expires_at timestamptz NOT NULL DEFAULT now(),
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  image_count integer NOT NULL DEFAULT 0,
  images jsonb NOT NULL DEFAULT '{}'::jsonb,
  profile_username text NOT NULL,
  scraped_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL
);

CREATE TABLE IF NOT EXISTS public.influencer_character_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id UUID NOT NULL,
  image_url TEXT NOT NULL,
  thumbnail_url TEXT,
  prompt TEXT,
  prompt_template TEXT,
  image_type TEXT DEFAULT 'portrait',
  is_primary BOOLEAN DEFAULT false,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  model text,
  resolution text,
  status text
);

CREATE TABLE IF NOT EXISTS public.influencer_characters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID NOT NULL,
  name TEXT NOT NULL,
  concept TEXT,
  demographics JSONB,
  physical_appearance JSONB,
  style JSONB,
  settings JSONB,
  energy_presence JSONB,
  authority_signals TEXT[],
  unique_angle TEXT,
  character_bible TEXT,
  is_active BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID,
  brand_voice text,
  image_type text,
  image_url text,
  is_primary boolean DEFAULT false,
  metadata jsonb DEFAULT '{}'::jsonb,
  niche text,
  prompt text,
  target_audience text
);

CREATE TABLE IF NOT EXISTS public.influencer_productions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  influencer_id UUID,
  character_id UUID,
  script_id UUID,
  voice_id UUID,
  title TEXT NOT NULL,
  status TEXT DEFAULT 'draft',
  audio_url TEXT,
  audio_duration_seconds DECIMAL(10,2),
  audio_generated_at TIMESTAMPTZ,
  video_provider TEXT,
  video_job_id TEXT,
  video_url TEXT,
  thumbnail_url TEXT,
  video_duration_seconds DECIMAL(10,2),
  video_generated_at TIMESTAMPTZ,
  aspect_ratio TEXT DEFAULT '9:16',
  resolution TEXT DEFAULT '1080p',
  fps INTEGER DEFAULT 30,
  has_captions BOOLEAN DEFAULT false,
  caption_style JSONB,
  has_music BOOLEAN DEFAULT false,
  music_track TEXT,
  music_volume DECIMAL(3,2) DEFAULT 0.3,
  final_video_url TEXT,
  final_video_size_bytes BIGINT,
  generation_config JSONB DEFAULT '{}',
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  audio_credits_used DECIMAL(10,4) DEFAULT 0,
  video_credits_used DECIMAL(10,4) DEFAULT 0,
  queued_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  total_credits_used numeric(10,4) DEFAULT 0,
  workspace_id UUID,
  approval_status text,
  approved_at timestamptz,
  approved_by text,
  campaign_id uuid
);

CREATE TABLE IF NOT EXISTS public.influencer_scripts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  influencer_id UUID,
  character_id UUID,
  title TEXT NOT NULL,
  script_type text NOT NULL,
  niche TEXT NOT NULL,
  topic TEXT NOT NULL,
  hook TEXT NOT NULL,
  body TEXT NOT NULL,
  close TEXT NOT NULL,
  full_script TEXT NOT NULL,
  life_force_appeals TEXT[] DEFAULT '{}',
  reframe_used TEXT,
  mental_movies TEXT[] DEFAULT '{}',
  validation_scores JSONB,
  tone text DEFAULT 'warm',
  notes TEXT,
  status text DEFAULT 'draft',
  performance_stats JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  target_emotion TEXT,
  cta_type TEXT,
  cta_text TEXT,
  word_count INTEGER,
  estimated_duration_seconds INTEGER,
  times_used INTEGER DEFAULT 0,
  avg_views INTEGER,
  avg_engagement_rate DECIMAL(5,2),
  hook_score INTEGER CHECK (hook_score >= 1 AND hook_score <= 10),
  mental_movie_score INTEGER CHECK (mental_movie_score >= 1 AND mental_movie_score <= 10),
  reframe_score INTEGER CHECK (reframe_score >= 1 AND reframe_score <= 10),
  emotion_score INTEGER CHECK (emotion_score >= 1 AND emotion_score <= 10),
  voice_match_score INTEGER CHECK (voice_match_score >= 1 AND voice_match_score <= 10),
  overall_score integer,
  validation_notes JSONB DEFAULT '{}',
  offer_id UUID,
  workspace_id UUID,
  approval_status text,
  approved_at timestamptz,
  approved_by text,
  campaign_id uuid,
  generation_slot jsonb,
  rejection_reason text,
  script_batch_id uuid
);

CREATE TABLE IF NOT EXISTS public.influencer_templates (
  created_at timestamptz,
  generation_settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  reference_images jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz,
  user_id uuid NOT NULL
);

CREATE TABLE IF NOT EXISTS public.influencers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  niche TEXT NOT NULL,
  niche_category TEXT,
  status TEXT DEFAULT 'draft',
  avatar_research JSONB,
  niche_validation JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  avatar_url TEXT,
  personality_traits TEXT[] NOT NULL DEFAULT '{}',
  content_pillars TEXT[] NOT NULL DEFAULT '{}',
  tone TEXT NOT NULL DEFAULT 'casual',
  research_session_id UUID,
  total_videos INTEGER NOT NULL DEFAULT 0,
  total_views BIGINT NOT NULL DEFAULT 0,
  workspace_id UUID,
  bio text,
  brand_voice text,
  follower_count integer,
  handle text,
  is_active boolean,
  platform text,
  sub_niche text,
  target_audience text
);

CREATE TABLE IF NOT EXISTS public.lighting_presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT NOT NULL,
  color_temperature TEXT,
  mood TEXT,
  best_for TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  file_url TEXT NOT NULL,
  thumbnail_url TEXT,
  file_size INTEGER NOT NULL DEFAULT 0,
  duration INTEGER,
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  workspace_id UUID,
  campaign_id uuid
);

CREATE TABLE IF NOT EXISTS public.niche_validations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  influencer_id UUID,
  niche_idea TEXT NOT NULL,
  category TEXT,
  specific_transformation_score INTEGER,
  daily_pain_score INTEGER,
  age_demographic_score INTEGER,
  monetization_score INTEGER,
  offer_fit_score INTEGER,
  overall_score INTEGER,
  strengths TEXT[],
  weaknesses TEXT[],
  opportunities TEXT[],
  competitor_analysis JSONB,
  recommended_angles TEXT[],
  ai_feedback TEXT,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  workspace_id UUID,
  audience_size double precision,
  existing_audience boolean,
  price_point text,
  target_audience text,
  transformation_promise text,
  updated_at timestamptz,
  validated_at timestamptz,
  validation_result jsonb,
  verdict text
);

CREATE TABLE IF NOT EXISTS public.notifications (
  created_at timestamptz NOT NULL DEFAULT now(),
  data jsonb,
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  message text NOT NULL,
  read boolean NOT NULL DEFAULT false,
  title text NOT NULL,
  type text NOT NULL,
  user_id uuid NOT NULL,
  workspace_id uuid
);

CREATE TABLE IF NOT EXISTS public.production_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  influencer_id UUID,
  name TEXT NOT NULL,
  description TEXT,
  default_voice_id UUID,
  default_character_id UUID,
  default_aspect_ratio TEXT DEFAULT '9:16',
  default_video_provider TEXT DEFAULT 'sora',
  total_productions INTEGER DEFAULT 0,
  completed_productions INTEGER DEFAULT 0,
  failed_productions INTEGER DEFAULT 0,
  status TEXT DEFAULT 'draft',
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  workspace_id UUID
);

CREATE TABLE IF NOT EXISTS public.production_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  production_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  settings JSONB DEFAULT '{}',
  export_url TEXT,
  file_size_bytes BIGINT,
  status TEXT DEFAULT 'pending',
  error_message TEXT,
  exported_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  workspace_id UUID
);

CREATE TABLE IF NOT EXISTS public.production_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  production_id UUID NOT NULL,
  priority INTEGER DEFAULT 0,
  position INTEGER,
  status TEXT DEFAULT 'pending',
  scheduled_for TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  workspace_id UUID
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  plan TEXT DEFAULT 'free',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  active_workspace_id UUID,
  credits integer NOT NULL DEFAULT 0,
  credits_topup double precision NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.router_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  brief text NOT NULL,
  node_count integer NOT NULL DEFAULT 0,
  estimated_cost_usd numeric(10, 4) NOT NULL DEFAULT 0,
  model_used text,
  is_refinement boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.saved_avatars (
  created_at timestamptz,
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  image_urls text[] NOT NULL DEFAULT '{}',
  name text NOT NULL,
  user_id uuid NOT NULL
);

CREATE TABLE IF NOT EXISTS public.script_batches (
  campaign_id uuid NOT NULL,
  completed_at timestamptz,
  created_at timestamptz,
  diversity_config jsonb,
  error_message text,
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  max_regeneration_attempts integer,
  started_at timestamptz,
  status text NOT NULL DEFAULT 'pending',
  total_failed_validation double precision,
  total_generated double precision,
  total_passed double precision,
  total_regenerated double precision,
  total_requested double precision NOT NULL DEFAULT 0,
  updated_at timestamptz,
  user_id uuid NOT NULL,
  workspace_id uuid
);

CREATE TABLE IF NOT EXISTS public.script_generation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  influencer_id UUID,
  script_type text NOT NULL,
  topic TEXT NOT NULL,
  additional_context TEXT,
  scripts_generated INTEGER DEFAULT 0,
  generation_time_ms INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  workspace_id UUID
);

CREATE TABLE IF NOT EXISTS public.script_variations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  script_id UUID NOT NULL,
  variation_type text NOT NULL,
  content TEXT NOT NULL,
  notes TEXT,
  performance_stats JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  is_original BOOLEAN DEFAULT false,
  times_used INTEGER DEFAULT 0,
  avg_performance_score DECIMAL(5,2)
);

CREATE TABLE IF NOT EXISTS public.setting_presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT,
  lighting_suggestion TEXT,
  best_for TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  id text PRIMARY KEY,
  event_type text NOT NULL,
  workspace_id uuid,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL DEFAULT 'free',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  brand_research JSONB NOT NULL DEFAULT '{}'::jsonb,
  credits integer NOT NULL DEFAULT 0,
  credits_topup double precision NOT NULL DEFAULT 0,
  current_period_end text,
  stripe_customer_id text,
  stripe_subscription_id text,
  subscription_status text
);

CREATE TABLE IF NOT EXISTS public.templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id uuid,
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'custom',
  prompt_template text NOT NULL,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  variables jsonb NOT NULL DEFAULT '{}'::jsonb,
  thumbnail_url text,
  is_public boolean NOT NULL DEFAULT false,
  use_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ugc_actors (
  created_at timestamptz,
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  image_url text NOT NULL,
  is_favorite boolean,
  name text NOT NULL,
  updated_at timestamptz,
  user_id uuid NOT NULL,
  voice_id text,
  voice_name text,
  voice_provider text,
  voice_sample_url text
);

CREATE TABLE IF NOT EXISTS public.user_api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  openai_key TEXT,
  anthropic_key TEXT,
  elevenlabs_key TEXT,
  fal_key TEXT,
  kie_key TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  replicate_key text,
  creatomate_key text,
  apify_key text,
  lipsync_key text,
  mirage_key text,
  workspace_id uuid,
  piapi_key text,
  minimax_key text,
  resemble_key text,
  wavespeed_key text,
  UNIQUE(user_id)
);

CREATE TABLE IF NOT EXISTS public.user_winning_ads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  generation_id UUID,
  hook_used TEXT,
  angle_used TEXT,
  visual_style TEXT,
  spend DECIMAL,
  impressions INT,
  clicks INT,
  conversions INT,
  revenue DECIMAL,
  cpa DECIMAL,
  roas DECIMAL,
  is_winner BOOLEAN DEFAULT FALSE,
  winner_threshold DECIMAL DEFAULT 1.2,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  source_type TEXT,
  source_url TEXT,
  video_url TEXT,
  transcript TEXT,
  hook TEXT,
  body TEXT,
  cta TEXT,
  deconstructed_elements JSONB,
  identified_patterns JSONB,
  psychology_analysis JSONB,
  metrics JSONB,
  platform TEXT,
  product TEXT,
  niche TEXT,
  tags TEXT[],
  workspace_id UUID
);

CREATE TABLE IF NOT EXISTS public.visual_styles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  style_name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  when_to_use TEXT,
  visual_signature JSONB DEFAULT '{}'::jsonb,
  prompt_template TEXT,
  example_prompts JSONB DEFAULT '[]'::jsonb,
  industries TEXT[] DEFAULT '{}',
  preview_image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.voice_audio_generations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voice_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  script_id UUID,
  audio_url TEXT,
  duration_seconds NUMERIC(8,2),
  provider TEXT NOT NULL,
  provider_response JSONB,
  status TEXT DEFAULT 'pending',
  error_message TEXT,
  character_count INTEGER,
  cost_cents INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  workspace_id UUID,
  name text
);

CREATE TABLE IF NOT EXISTS public.winning_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  pattern_type TEXT NOT NULL,
  description TEXT NOT NULL,
  formula TEXT,
  when_to_use TEXT,
  visual_direction TEXT,
  example_hooks JSONB DEFAULT '[]'::jsonb,
  example_visuals JSONB DEFAULT '[]'::jsonb,
  example_copy JSONB DEFAULT '[]'::jsonb,
  revenue_range NUMRANGE,
  conversion_rate DECIMAL,
  avg_cpa DECIMAL,
  industries TEXT[] DEFAULT '{}',
  price_points TEXT[] DEFAULT '{}',
  audience_temps TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  avg_performance JSONB,
  usage_count INTEGER DEFAULT 0,
  success_rate DECIMAL(5,2)
);

CREATE TABLE IF NOT EXISTS public.workflow_collaborators (
  created_at timestamptz,
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  invited_by uuid,
  role text NOT NULL DEFAULT 'editor',
  user_id uuid NOT NULL,
  workflow_id uuid NOT NULL
);

CREATE TABLE IF NOT EXISTS public.workflow_run_nodes (
  completed_at timestamptz,
  duration_ms double precision,
  error text,
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  node_id text NOT NULL,
  node_label text NOT NULL,
  node_type text NOT NULL,
  output_summary jsonb,
  retry_count integer NOT NULL DEFAULT 0,
  run_id uuid NOT NULL,
  started_at timestamptz,
  status text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.workflow_runs (
  completed_at timestamptz,
  completed_nodes double precision NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  duration_ms double precision,
  error text,
  failed_nodes double precision NOT NULL DEFAULT 0,
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  skipped_nodes double precision NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL,
  total_nodes double precision NOT NULL DEFAULT 0,
  trigger_type text NOT NULL DEFAULT 'manual',
  user_id uuid NOT NULL,
  workflow_id uuid NOT NULL
);

CREATE TABLE IF NOT EXISTS public.workflow_schedules (
  consecutive_failures double precision NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  days_of_week integer[],
  frequency text NOT NULL DEFAULT 'daily',
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  interval_minutes double precision,
  is_active boolean NOT NULL DEFAULT false,
  last_run_at timestamptz,
  max_consecutive_failures double precision NOT NULL DEFAULT 0,
  max_runs_per_day double precision NOT NULL DEFAULT 0,
  next_run_at timestamptz,
  run_times text[] NOT NULL DEFAULT '{}',
  runs_today double precision NOT NULL DEFAULT 0,
  runs_today_date date,
  timezone text NOT NULL DEFAULT 'UTC',
  total_runs double precision NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL,
  workflow_id uuid NOT NULL,
  workspace_id uuid
);

CREATE TABLE IF NOT EXISTS public.workflow_versions (
  created_at timestamptz,
  edges jsonb NOT NULL DEFAULT '{}'::jsonb,
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text,
  nodes jsonb NOT NULL DEFAULT '{}'::jsonb,
  user_id uuid NOT NULL,
  version_number integer NOT NULL,
  workflow_id uuid NOT NULL
);

CREATE TABLE IF NOT EXISTS public.workflows (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  name text not null,
  description text,
  nodes jsonb not null default '[]'::jsonb,
  edges jsonb not null default '[]'::jsonb,
  thumbnail text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  workspace_id UUID,
  source_template_id TEXT,
  placeholders JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT false,
  share_token TEXT,
  campaign_id uuid
);

CREATE TABLE IF NOT EXISTS public.workspace_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'editor', 'viewer')),
  invited_by UUID NOT NULL REFERENCES auth.users(id),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('owner', 'admin', 'editor', 'viewer')),
  invited_by UUID REFERENCES auth.users(id),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(team_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.workspace_operators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  system_prompt text NOT NULL DEFAULT '',
  provider text NOT NULL DEFAULT 'anthropic',
  model text NOT NULL DEFAULT 'claude-sonnet-4-6',
  output_format text NOT NULL DEFAULT 'text',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  brand_kit_id UUID,
  name TEXT NOT NULL,
  description TEXT,
  product_url TEXT,
  price TEXT,
  images TEXT[] DEFAULT '{}',
  features TEXT[] DEFAULT '{}',
  benefits TEXT[] DEFAULT '{}',
  target_audience TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------
-- Foreign keys
-- ---------------------------------------------------------------
ALTER TABLE public.ab_test_variants ADD CONSTRAINT ab_test_variants_ab_test_id_fkey FOREIGN KEY (ab_test_id) REFERENCES public.ab_tests(id) ON DELETE CASCADE;
ALTER TABLE public.ab_test_variants ADD CONSTRAINT ab_test_variants_generation_id_fkey FOREIGN KEY (generation_id) REFERENCES public.generations(id) ON DELETE SET NULL;
ALTER TABLE public.ab_tests ADD CONSTRAINT ab_tests_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.ad_iterations ADD CONSTRAINT ad_iterations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.ad_iterations ADD CONSTRAINT ad_iterations_parent_ad_id_fkey FOREIGN KEY (parent_ad_id) REFERENCES public.user_winning_ads(id) ON DELETE CASCADE;
ALTER TABLE public.ad_iterations ADD CONSTRAINT ad_iterations_generation_id_fkey FOREIGN KEY (generation_id) REFERENCES public.generations(id) ON DELETE SET NULL;
ALTER TABLE public.ad_iterations ADD CONSTRAINT ad_iterations_original_ad_id_fkey FOREIGN KEY (original_ad_id) REFERENCES public.user_winning_ads(id) ON DELETE CASCADE;
ALTER TABLE public.ad_iterations ADD CONSTRAINT ad_iterations_production_id_fkey FOREIGN KEY (production_id) REFERENCES public.influencer_productions(id) ON DELETE SET NULL;
ALTER TABLE public.ad_iterations ADD CONSTRAINT ad_iterations_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.assets ADD CONSTRAINT assets_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.assets ADD CONSTRAINT assets_collection_id_fkey FOREIGN KEY (collection_id) REFERENCES public.collections(id) ON DELETE SET NULL;
ALTER TABLE public.avatar_research ADD CONSTRAINT avatar_research_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE SET NULL;
ALTER TABLE public.avatar_research ADD CONSTRAINT avatar_research_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.batch_productions ADD CONSTRAINT batch_productions_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.production_batches(id) ON DELETE CASCADE;
ALTER TABLE public.batch_productions ADD CONSTRAINT batch_productions_production_id_fkey FOREIGN KEY (production_id) REFERENCES public.influencer_productions(id) ON DELETE CASCADE;
ALTER TABLE public.campaign_briefs ADD CONSTRAINT campaign_briefs_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;
ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.character_voices ADD CONSTRAINT character_voices_character_id_fkey FOREIGN KEY (character_id) REFERENCES public.influencer_characters(id) ON DELETE CASCADE;
ALTER TABLE public.character_voices ADD CONSTRAINT character_voices_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.characters ADD CONSTRAINT characters_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.characters ADD CONSTRAINT characters_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.collections ADD CONSTRAINT collections_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.community_likes ADD CONSTRAINT community_likes_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.community_posts(id) ON DELETE CASCADE;
ALTER TABLE public.community_posts ADD CONSTRAINT community_posts_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.community_posts ADD CONSTRAINT community_posts_generation_id_fkey FOREIGN KEY (generation_id) REFERENCES public.generations(id) ON DELETE SET NULL;
ALTER TABLE public.community_reports ADD CONSTRAINT community_reports_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.community_posts(id) ON DELETE CASCADE;
ALTER TABLE public.community_saves ADD CONSTRAINT community_saves_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.community_posts(id) ON DELETE CASCADE;
ALTER TABLE public.daily_generation_counts ADD CONSTRAINT daily_generation_counts_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.generations ADD CONSTRAINT generations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.generations ADD CONSTRAINT generations_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.generations ADD CONSTRAINT generations_collection_id_fkey FOREIGN KEY (collection_id) REFERENCES public.collections(id) ON DELETE SET NULL;
ALTER TABLE public.influencer_character_images ADD CONSTRAINT influencer_character_images_character_id_fkey FOREIGN KEY (character_id) REFERENCES public.influencer_characters(id) ON DELETE CASCADE;
ALTER TABLE public.influencer_characters ADD CONSTRAINT influencer_characters_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.influencer_characters ADD CONSTRAINT influencer_characters_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.influencer_productions ADD CONSTRAINT influencer_productions_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE SET NULL;
ALTER TABLE public.influencer_productions ADD CONSTRAINT influencer_productions_character_id_fkey FOREIGN KEY (character_id) REFERENCES public.influencer_characters(id) ON DELETE SET NULL;
ALTER TABLE public.influencer_productions ADD CONSTRAINT influencer_productions_script_id_fkey FOREIGN KEY (script_id) REFERENCES public.influencer_scripts(id) ON DELETE SET NULL;
ALTER TABLE public.influencer_productions ADD CONSTRAINT influencer_productions_voice_id_fkey FOREIGN KEY (voice_id) REFERENCES public.character_voices(id) ON DELETE SET NULL;
ALTER TABLE public.influencer_productions ADD CONSTRAINT influencer_productions_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.influencer_scripts ADD CONSTRAINT influencer_scripts_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE SET NULL;
ALTER TABLE public.influencer_scripts ADD CONSTRAINT influencer_scripts_character_id_fkey FOREIGN KEY (character_id) REFERENCES public.influencer_characters(id) ON DELETE SET NULL;
ALTER TABLE public.influencer_scripts ADD CONSTRAINT influencer_scripts_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.influencers ADD CONSTRAINT influencers_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.media ADD CONSTRAINT media_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.niche_validations ADD CONSTRAINT niche_validations_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE SET NULL;
ALTER TABLE public.niche_validations ADD CONSTRAINT niche_validations_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.production_batches ADD CONSTRAINT production_batches_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE SET NULL;
ALTER TABLE public.production_batches ADD CONSTRAINT production_batches_default_voice_id_fkey FOREIGN KEY (default_voice_id) REFERENCES public.character_voices(id);
ALTER TABLE public.production_batches ADD CONSTRAINT production_batches_default_character_id_fkey FOREIGN KEY (default_character_id) REFERENCES public.influencer_characters(id);
ALTER TABLE public.production_batches ADD CONSTRAINT production_batches_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.production_exports ADD CONSTRAINT production_exports_production_id_fkey FOREIGN KEY (production_id) REFERENCES public.influencer_productions(id) ON DELETE CASCADE;
ALTER TABLE public.production_exports ADD CONSTRAINT production_exports_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.production_queue ADD CONSTRAINT production_queue_production_id_fkey FOREIGN KEY (production_id) REFERENCES public.influencer_productions(id) ON DELETE CASCADE;
ALTER TABLE public.production_queue ADD CONSTRAINT production_queue_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_active_workspace_id_fkey FOREIGN KEY (active_workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.router_calls ADD CONSTRAINT router_calls_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.script_generation_logs ADD CONSTRAINT script_generation_logs_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE SET NULL;
ALTER TABLE public.script_generation_logs ADD CONSTRAINT script_generation_logs_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.script_variations ADD CONSTRAINT script_variations_script_id_fkey FOREIGN KEY (script_id) REFERENCES public.influencer_scripts(id) ON DELETE CASCADE;
ALTER TABLE public.stripe_webhook_events ADD CONSTRAINT stripe_webhook_events_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE SET NULL;
ALTER TABLE public.templates ADD CONSTRAINT templates_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.user_api_keys ADD CONSTRAINT user_api_keys_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.user_winning_ads ADD CONSTRAINT user_winning_ads_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.user_winning_ads ADD CONSTRAINT user_winning_ads_generation_id_fkey FOREIGN KEY (generation_id) REFERENCES public.generations(id) ON DELETE SET NULL;
ALTER TABLE public.user_winning_ads ADD CONSTRAINT user_winning_ads_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.voice_audio_generations ADD CONSTRAINT voice_audio_generations_voice_id_fkey FOREIGN KEY (voice_id) REFERENCES public.character_voices(id) ON DELETE CASCADE;
ALTER TABLE public.voice_audio_generations ADD CONSTRAINT voice_audio_generations_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.workflows ADD CONSTRAINT workflows_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id);
ALTER TABLE public.workspace_invites ADD CONSTRAINT workspace_invites_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.workspace_members ADD CONSTRAINT workspace_members_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.workspace_operators ADD CONSTRAINT workspace_operators_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.workspace_products ADD CONSTRAINT workspace_products_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE CASCADE;
ALTER TABLE public.workspace_products ADD CONSTRAINT workspace_products_brand_kit_id_fkey FOREIGN KEY (brand_kit_id) REFERENCES public.brand_kits(id) ON DELETE SET NULL;
ALTER TABLE public.brand_kits ADD CONSTRAINT brand_kits_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE SET NULL;
ALTER TABLE public.campaign_characters ADD CONSTRAINT campaign_characters_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;
ALTER TABLE public.campaign_characters ADD CONSTRAINT campaign_characters_character_id_fkey FOREIGN KEY (character_id) REFERENCES public.influencer_characters(id) ON DELETE SET NULL;
ALTER TABLE public.campaign_characters ADD CONSTRAINT campaign_characters_voice_id_fkey FOREIGN KEY (voice_id) REFERENCES public.character_voices(id) ON DELETE SET NULL;
ALTER TABLE public.campaign_daily_stats ADD CONSTRAINT campaign_daily_stats_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;
ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_default_character_id_fkey FOREIGN KEY (default_character_id) REFERENCES public.influencer_characters(id) ON DELETE SET NULL;
ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_default_voice_id_fkey FOREIGN KEY (default_voice_id) REFERENCES public.character_voices(id) ON DELETE SET NULL;
ALTER TABLE public.influencer_productions ADD CONSTRAINT influencer_productions_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;
ALTER TABLE public.influencer_scripts ADD CONSTRAINT influencer_scripts_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;
ALTER TABLE public.influencer_scripts ADD CONSTRAINT influencer_scripts_script_batch_id_fkey FOREIGN KEY (script_batch_id) REFERENCES public.script_batches(id) ON DELETE SET NULL;
ALTER TABLE public.media ADD CONSTRAINT media_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE SET NULL;
ALTER TABLE public.script_batches ADD CONSTRAINT script_batches_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;
ALTER TABLE public.script_batches ADD CONSTRAINT script_batches_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE SET NULL;
ALTER TABLE public.workflow_collaborators ADD CONSTRAINT workflow_collaborators_workflow_id_fkey FOREIGN KEY (workflow_id) REFERENCES public.workflows(id) ON DELETE CASCADE;
ALTER TABLE public.workflow_run_nodes ADD CONSTRAINT workflow_run_nodes_run_id_fkey FOREIGN KEY (run_id) REFERENCES public.workflow_runs(id) ON DELETE CASCADE;
ALTER TABLE public.workflow_runs ADD CONSTRAINT workflow_runs_workflow_id_fkey FOREIGN KEY (workflow_id) REFERENCES public.workflows(id) ON DELETE CASCADE;
ALTER TABLE public.workflow_schedules ADD CONSTRAINT workflow_schedules_workflow_id_fkey FOREIGN KEY (workflow_id) REFERENCES public.workflows(id) ON DELETE CASCADE;
ALTER TABLE public.workflow_schedules ADD CONSTRAINT workflow_schedules_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.teams(id) ON DELETE SET NULL;
ALTER TABLE public.workflow_versions ADD CONSTRAINT workflow_versions_workflow_id_fkey FOREIGN KEY (workflow_id) REFERENCES public.workflows(id) ON DELETE CASCADE;
ALTER TABLE public.workflows ADD CONSTRAINT workflows_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;

-- ---------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_ab_test_variants_ab_test_id ON public.ab_test_variants (ab_test_id);
CREATE INDEX IF NOT EXISTS idx_ab_test_variants_generation_id ON public.ab_test_variants (generation_id);
CREATE INDEX IF NOT EXISTS idx_ab_tests_user_id ON public.ab_tests (user_id);
CREATE INDEX IF NOT EXISTS idx_ab_tests_workspace_id ON public.ab_tests (workspace_id);
CREATE INDEX IF NOT EXISTS idx_ad_iterations_user_id ON public.ad_iterations (user_id);
CREATE INDEX IF NOT EXISTS idx_ad_iterations_parent_ad_id ON public.ad_iterations (parent_ad_id);
CREATE INDEX IF NOT EXISTS idx_ad_iterations_generation_id ON public.ad_iterations (generation_id);
CREATE INDEX IF NOT EXISTS idx_ad_iterations_original_ad_id ON public.ad_iterations (original_ad_id);
CREATE INDEX IF NOT EXISTS idx_ad_iterations_production_id ON public.ad_iterations (production_id);
CREATE INDEX IF NOT EXISTS idx_ad_iterations_workspace_id ON public.ad_iterations (workspace_id);
CREATE INDEX IF NOT EXISTS idx_assets_user_id ON public.assets (user_id);
CREATE INDEX IF NOT EXISTS idx_assets_workspace_id ON public.assets (workspace_id);
CREATE INDEX IF NOT EXISTS idx_assets_collection_id ON public.assets (collection_id);
CREATE INDEX IF NOT EXISTS idx_avatar_research_influencer_id ON public.avatar_research (influencer_id);
CREATE INDEX IF NOT EXISTS idx_avatar_research_user_id ON public.avatar_research (user_id);
CREATE INDEX IF NOT EXISTS idx_avatar_research_workspace_id ON public.avatar_research (workspace_id);
CREATE INDEX IF NOT EXISTS idx_batch_productions_batch_id ON public.batch_productions (batch_id);
CREATE INDEX IF NOT EXISTS idx_batch_productions_production_id ON public.batch_productions (production_id);
CREATE INDEX IF NOT EXISTS idx_brand_kits_user_id ON public.brand_kits (user_id);
CREATE INDEX IF NOT EXISTS idx_brand_kits_workspace_id ON public.brand_kits (workspace_id);
CREATE INDEX IF NOT EXISTS idx_campaign_briefs_campaign_id ON public.campaign_briefs (campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_characters_campaign_id ON public.campaign_characters (campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_characters_character_id ON public.campaign_characters (character_id);
CREATE INDEX IF NOT EXISTS idx_campaign_characters_voice_id ON public.campaign_characters (voice_id);
CREATE INDEX IF NOT EXISTS idx_campaign_daily_stats_campaign_id ON public.campaign_daily_stats (campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_user_id ON public.campaigns (user_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_workspace_id ON public.campaigns (workspace_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_default_character_id ON public.campaigns (default_character_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_default_voice_id ON public.campaigns (default_voice_id);
CREATE INDEX IF NOT EXISTS idx_character_voices_character_id ON public.character_voices (character_id);
CREATE INDEX IF NOT EXISTS idx_character_voices_user_id ON public.character_voices (user_id);
CREATE INDEX IF NOT EXISTS idx_character_voices_workspace_id ON public.character_voices (workspace_id);
CREATE INDEX IF NOT EXISTS idx_characters_workspace_id ON public.characters (workspace_id);
CREATE INDEX IF NOT EXISTS idx_characters_user_id ON public.characters (user_id);
CREATE INDEX IF NOT EXISTS idx_collections_user_id ON public.collections (user_id);
CREATE INDEX IF NOT EXISTS idx_collections_workspace_id ON public.collections (workspace_id);
CREATE INDEX IF NOT EXISTS idx_community_likes_user_id ON public.community_likes (user_id);
CREATE INDEX IF NOT EXISTS idx_community_likes_post_id ON public.community_likes (post_id);
CREATE INDEX IF NOT EXISTS idx_community_posts_user_id ON public.community_posts (user_id);
CREATE INDEX IF NOT EXISTS idx_community_posts_workspace_id ON public.community_posts (workspace_id);
CREATE INDEX IF NOT EXISTS idx_community_posts_generation_id ON public.community_posts (generation_id);
CREATE INDEX IF NOT EXISTS idx_community_reports_post_id ON public.community_reports (post_id);
CREATE INDEX IF NOT EXISTS idx_community_saves_user_id ON public.community_saves (user_id);
CREATE INDEX IF NOT EXISTS idx_community_saves_post_id ON public.community_saves (post_id);
CREATE INDEX IF NOT EXISTS idx_daily_generation_counts_workspace_id ON public.daily_generation_counts (workspace_id);
CREATE INDEX IF NOT EXISTS idx_generations_user_id ON public.generations (user_id);
CREATE INDEX IF NOT EXISTS idx_generations_workspace_id ON public.generations (workspace_id);
CREATE INDEX IF NOT EXISTS idx_generations_collection_id ON public.generations (collection_id);
CREATE INDEX IF NOT EXISTS idx_ig_scrape_cache_user_id ON public.ig_scrape_cache (user_id);
CREATE INDEX IF NOT EXISTS idx_influencer_character_images_character_id ON public.influencer_character_images (character_id);
CREATE INDEX IF NOT EXISTS idx_influencer_character_images_user_id ON public.influencer_character_images (user_id);
CREATE INDEX IF NOT EXISTS idx_influencer_characters_influencer_id ON public.influencer_characters (influencer_id);
CREATE INDEX IF NOT EXISTS idx_influencer_characters_user_id ON public.influencer_characters (user_id);
CREATE INDEX IF NOT EXISTS idx_influencer_characters_workspace_id ON public.influencer_characters (workspace_id);
CREATE INDEX IF NOT EXISTS idx_influencer_productions_user_id ON public.influencer_productions (user_id);
CREATE INDEX IF NOT EXISTS idx_influencer_productions_influencer_id ON public.influencer_productions (influencer_id);
CREATE INDEX IF NOT EXISTS idx_influencer_productions_character_id ON public.influencer_productions (character_id);
CREATE INDEX IF NOT EXISTS idx_influencer_productions_script_id ON public.influencer_productions (script_id);
CREATE INDEX IF NOT EXISTS idx_influencer_productions_voice_id ON public.influencer_productions (voice_id);
CREATE INDEX IF NOT EXISTS idx_influencer_productions_workspace_id ON public.influencer_productions (workspace_id);
CREATE INDEX IF NOT EXISTS idx_influencer_productions_campaign_id ON public.influencer_productions (campaign_id);
CREATE INDEX IF NOT EXISTS idx_influencer_scripts_user_id ON public.influencer_scripts (user_id);
CREATE INDEX IF NOT EXISTS idx_influencer_scripts_influencer_id ON public.influencer_scripts (influencer_id);
CREATE INDEX IF NOT EXISTS idx_influencer_scripts_character_id ON public.influencer_scripts (character_id);
CREATE INDEX IF NOT EXISTS idx_influencer_scripts_workspace_id ON public.influencer_scripts (workspace_id);
CREATE INDEX IF NOT EXISTS idx_influencer_scripts_campaign_id ON public.influencer_scripts (campaign_id);
CREATE INDEX IF NOT EXISTS idx_influencer_scripts_script_batch_id ON public.influencer_scripts (script_batch_id);
CREATE INDEX IF NOT EXISTS idx_influencer_templates_user_id ON public.influencer_templates (user_id);
CREATE INDEX IF NOT EXISTS idx_influencers_user_id ON public.influencers (user_id);
CREATE INDEX IF NOT EXISTS idx_influencers_workspace_id ON public.influencers (workspace_id);
CREATE INDEX IF NOT EXISTS idx_media_user_id ON public.media (user_id);
CREATE INDEX IF NOT EXISTS idx_media_workspace_id ON public.media (workspace_id);
CREATE INDEX IF NOT EXISTS idx_media_campaign_id ON public.media (campaign_id);
CREATE INDEX IF NOT EXISTS idx_niche_validations_user_id ON public.niche_validations (user_id);
CREATE INDEX IF NOT EXISTS idx_niche_validations_influencer_id ON public.niche_validations (influencer_id);
CREATE INDEX IF NOT EXISTS idx_niche_validations_workspace_id ON public.niche_validations (workspace_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications (user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_workspace_id ON public.notifications (workspace_id);
CREATE INDEX IF NOT EXISTS idx_production_batches_user_id ON public.production_batches (user_id);
CREATE INDEX IF NOT EXISTS idx_production_batches_influencer_id ON public.production_batches (influencer_id);
CREATE INDEX IF NOT EXISTS idx_production_batches_default_voice_id ON public.production_batches (default_voice_id);
CREATE INDEX IF NOT EXISTS idx_production_batches_default_character_id ON public.production_batches (default_character_id);
CREATE INDEX IF NOT EXISTS idx_production_batches_workspace_id ON public.production_batches (workspace_id);
CREATE INDEX IF NOT EXISTS idx_production_exports_production_id ON public.production_exports (production_id);
CREATE INDEX IF NOT EXISTS idx_production_exports_user_id ON public.production_exports (user_id);
CREATE INDEX IF NOT EXISTS idx_production_exports_workspace_id ON public.production_exports (workspace_id);
CREATE INDEX IF NOT EXISTS idx_production_queue_user_id ON public.production_queue (user_id);
CREATE INDEX IF NOT EXISTS idx_production_queue_production_id ON public.production_queue (production_id);
CREATE INDEX IF NOT EXISTS idx_production_queue_workspace_id ON public.production_queue (workspace_id);
CREATE INDEX IF NOT EXISTS idx_profiles_active_workspace_id ON public.profiles (active_workspace_id);
CREATE INDEX IF NOT EXISTS idx_router_calls_workspace_id ON public.router_calls (workspace_id);
CREATE INDEX IF NOT EXISTS idx_router_calls_user_id ON public.router_calls (user_id);
CREATE INDEX IF NOT EXISTS idx_saved_avatars_user_id ON public.saved_avatars (user_id);
CREATE INDEX IF NOT EXISTS idx_script_batches_campaign_id ON public.script_batches (campaign_id);
CREATE INDEX IF NOT EXISTS idx_script_batches_user_id ON public.script_batches (user_id);
CREATE INDEX IF NOT EXISTS idx_script_batches_workspace_id ON public.script_batches (workspace_id);
CREATE INDEX IF NOT EXISTS idx_script_generation_logs_user_id ON public.script_generation_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_script_generation_logs_influencer_id ON public.script_generation_logs (influencer_id);
CREATE INDEX IF NOT EXISTS idx_script_generation_logs_workspace_id ON public.script_generation_logs (workspace_id);
CREATE INDEX IF NOT EXISTS idx_script_variations_script_id ON public.script_variations (script_id);
CREATE INDEX IF NOT EXISTS idx_script_variations_user_id ON public.script_variations (user_id);
CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_workspace_id ON public.stripe_webhook_events (workspace_id);
CREATE INDEX IF NOT EXISTS idx_templates_user_id ON public.templates (user_id);
CREATE INDEX IF NOT EXISTS idx_templates_workspace_id ON public.templates (workspace_id);
CREATE INDEX IF NOT EXISTS idx_ugc_actors_user_id ON public.ugc_actors (user_id);
CREATE INDEX IF NOT EXISTS idx_user_api_keys_user_id ON public.user_api_keys (user_id);
CREATE INDEX IF NOT EXISTS idx_user_api_keys_workspace_id ON public.user_api_keys (workspace_id);
CREATE INDEX IF NOT EXISTS idx_user_winning_ads_user_id ON public.user_winning_ads (user_id);
CREATE INDEX IF NOT EXISTS idx_user_winning_ads_generation_id ON public.user_winning_ads (generation_id);
CREATE INDEX IF NOT EXISTS idx_user_winning_ads_workspace_id ON public.user_winning_ads (workspace_id);
CREATE INDEX IF NOT EXISTS idx_voice_audio_generations_voice_id ON public.voice_audio_generations (voice_id);
CREATE INDEX IF NOT EXISTS idx_voice_audio_generations_user_id ON public.voice_audio_generations (user_id);
CREATE INDEX IF NOT EXISTS idx_voice_audio_generations_workspace_id ON public.voice_audio_generations (workspace_id);
CREATE INDEX IF NOT EXISTS idx_winning_patterns_user_id ON public.winning_patterns (user_id);
CREATE INDEX IF NOT EXISTS idx_workflow_collaborators_user_id ON public.workflow_collaborators (user_id);
CREATE INDEX IF NOT EXISTS idx_workflow_collaborators_workflow_id ON public.workflow_collaborators (workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_run_nodes_run_id ON public.workflow_run_nodes (run_id);
CREATE INDEX IF NOT EXISTS idx_workflow_runs_user_id ON public.workflow_runs (user_id);
CREATE INDEX IF NOT EXISTS idx_workflow_runs_workflow_id ON public.workflow_runs (workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_schedules_user_id ON public.workflow_schedules (user_id);
CREATE INDEX IF NOT EXISTS idx_workflow_schedules_workflow_id ON public.workflow_schedules (workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_schedules_workspace_id ON public.workflow_schedules (workspace_id);
CREATE INDEX IF NOT EXISTS idx_workflow_versions_user_id ON public.workflow_versions (user_id);
CREATE INDEX IF NOT EXISTS idx_workflow_versions_workflow_id ON public.workflow_versions (workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflows_user_id ON public.workflows (user_id);
CREATE INDEX IF NOT EXISTS idx_workflows_workspace_id ON public.workflows (workspace_id);
CREATE INDEX IF NOT EXISTS idx_workflows_campaign_id ON public.workflows (campaign_id);
CREATE INDEX IF NOT EXISTS idx_workspace_invites_team_id ON public.workspace_invites (team_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_team_id ON public.workspace_members (team_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user_id ON public.workspace_members (user_id);
CREATE INDEX IF NOT EXISTS idx_workspace_operators_workspace_id ON public.workspace_operators (workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_operators_user_id ON public.workspace_operators (user_id);
CREATE INDEX IF NOT EXISTS idx_workspace_products_workspace_id ON public.workspace_products (workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_products_brand_kit_id ON public.workspace_products (brand_kit_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_workflow_schedules_workflow_id ON public.workflow_schedules (workflow_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_winning_patterns_pattern_type ON public.winning_patterns (pattern_type);
CREATE UNIQUE INDEX IF NOT EXISTS uq_hook_templates_hook_type ON public.hook_templates (hook_type);
CREATE UNIQUE INDEX IF NOT EXISTS uq_visual_styles_style_name ON public.visual_styles (style_name);
CREATE UNIQUE INDEX IF NOT EXISTS uq_setting_presets_name ON public.setting_presets (name);
CREATE UNIQUE INDEX IF NOT EXISTS uq_lighting_presets_name ON public.lighting_presets (name);
CREATE UNIQUE INDEX IF NOT EXISTS uq_campaign_daily_stats_campaign_id_date ON public.campaign_daily_stats (campaign_id, date);
CREATE UNIQUE INDEX IF NOT EXISTS uq_ig_scrape_cache_user_id_profile_username ON public.ig_scrape_cache (user_id, profile_username);
CREATE UNIQUE INDEX IF NOT EXISTS idx_workflows_share_token ON public.workflows (share_token) WHERE share_token IS NOT NULL;

-- ---------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_workspace_member(p_workspace_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members wm
     WHERE wm.team_id = p_workspace_id AND wm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_workspace_member_with_role(p_workspace_id uuid, p_roles text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members wm
     WHERE wm.team_id = p_workspace_id AND wm.user_id = auth.uid() AND wm.role = ANY(p_roles)
  );
$$;

-- Row is visible when the caller is a member of its workspace, or when it
-- has no workspace and belongs to the caller.
CREATE OR REPLACE FUNCTION public.can_access_row(p_workspace_id uuid, p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN p_workspace_id IS NOT NULL THEN public.is_workspace_member(p_workspace_id)
    ELSE p_user_id = auth.uid()
  END;
$$;

CREATE OR REPLACE FUNCTION public.shares_workspace_with(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members a
      JOIN public.workspace_members b ON a.team_id = b.team_id
     WHERE a.user_id = auth.uid() AND b.user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_workflow(wf_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workflows w
     WHERE w.id = wf_id
       AND (public.can_access_row(w.workspace_id, w.user_id)
            OR EXISTS (SELECT 1 FROM public.workflow_collaborators c
                        WHERE c.workflow_id = w.id AND c.user_id = auth.uid()))
  );
$$;

CREATE OR REPLACE FUNCTION public.is_workflow_owner(wf_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.workflows w WHERE w.id = wf_id AND w.user_id = auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.can_access_campaign(p_campaign_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.campaigns c
     WHERE c.id = p_campaign_id AND public.can_access_row(c.workspace_id, c.user_id)
  );
$$;

-- ---------------------------------------------------------------
-- New user setup: profile + personal workspace
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.create_default_workspace()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_team_id uuid;
BEGIN
  INSERT INTO public.teams (name, owner_id, plan)
  VALUES (COALESCE(NEW.full_name, split_part(NEW.email, '@', 1), 'My') || '''s Workspace', NEW.id, 'free')
  RETURNING id INTO v_team_id;

  INSERT INTO public.workspace_members (team_id, user_id, role)
  VALUES (v_team_id, NEW.id, 'owner');

  NEW.active_workspace_id := v_team_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_created_create_workspace ON public.profiles;
CREATE TRIGGER on_profile_created_create_workspace
  BEFORE INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.create_default_workspace();

CREATE OR REPLACE FUNCTION public.validate_active_workspace()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.active_workspace_id IS NOT NULL
     AND NEW.active_workspace_id IS DISTINCT FROM OLD.active_workspace_id THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.workspace_members
       WHERE team_id = NEW.active_workspace_id AND user_id = NEW.id
    ) THEN
      RAISE EXCEPTION 'Cannot set active_workspace_id to a workspace you are not a member of';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_active_workspace_trigger ON public.profiles;
CREATE TRIGGER validate_active_workspace_trigger
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_active_workspace();

-- ---------------------------------------------------------------
-- Workspace RPCs
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_workspace(p_name text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_team_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  INSERT INTO public.teams (name, owner_id, plan)
  VALUES (p_name, v_user_id, 'free')
  RETURNING id INTO v_team_id;

  INSERT INTO public.workspace_members (team_id, user_id, role)
  VALUES (v_team_id, v_user_id, 'owner');

  UPDATE public.profiles SET active_workspace_id = v_team_id WHERE id = v_user_id;
  RETURN v_team_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_workspace_invite(p_invite_id uuid, p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_invite record;
  v_user_email text;
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not allowed');
  END IF;

  SELECT * INTO v_invite FROM public.workspace_invites WHERE id = p_invite_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invite not found');
  END IF;
  IF v_invite.expires_at < now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invite has expired');
  END IF;

  SELECT email INTO v_user_email FROM auth.users WHERE id = p_user_id;
  IF v_user_email IS NULL OR lower(v_user_email) <> lower(v_invite.email) THEN
    RETURN jsonb_build_object('success', false, 'error', 'This invite was sent to a different email address');
  END IF;

  INSERT INTO public.workspace_members (team_id, user_id, role)
  VALUES (v_invite.team_id, p_user_id, v_invite.role)
  ON CONFLICT (team_id, user_id) DO UPDATE SET role = EXCLUDED.role;

  DELETE FROM public.workspace_invites WHERE id = p_invite_id;
  RETURN jsonb_build_object('success', true, 'error', null);
END;
$$;

CREATE OR REPLACE FUNCTION public.move_to_workspace(p_table_name text, p_item_id uuid, p_target_workspace_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_allowed_tables text[] := ARRAY[
    'influencers', 'influencer_characters', 'character_voices', 'voice_audio_generations',
    'influencer_scripts', 'script_generation_logs', 'script_batches',
    'influencer_productions', 'production_batches', 'production_queue', 'production_exports',
    'campaigns', 'workflows', 'workflow_schedules', 'generations', 'media',
    'brand_kits', 'user_winning_ads', 'ad_iterations', 'avatar_research', 'niche_validations',
    'notifications', 'collections'
  ];
  v_ok boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT (p_table_name = ANY(v_allowed_tables)) THEN
    RAISE EXCEPTION 'Invalid table name: %', p_table_name;
  END IF;
  IF NOT public.is_workspace_member(p_target_workspace_id) THEN
    RAISE EXCEPTION 'Not a member of target workspace';
  END IF;

  EXECUTE format('SELECT public.can_access_row(workspace_id, user_id) FROM public.%I WHERE id = $1', p_table_name)
    INTO v_ok USING p_item_id;
  IF NOT COALESCE(v_ok, false) THEN
    RAISE EXCEPTION 'Item not found';
  END IF;

  EXECUTE format('UPDATE public.%I SET workspace_id = $1 WHERE id = $2', p_table_name)
    USING p_target_workspace_id, p_item_id;
END;
$$;

-- Credits are kept for optional billing setups. With billing off they are never checked.
CREATE OR REPLACE FUNCTION public.deduct_workspace_credits(p_workspace_id uuid, p_amount integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_credits integer;
  v_topup integer;
BEGIN
  IF p_amount <= 0 THEN
    RETURN jsonb_build_object('success', true, 'remaining', 0, 'error', null);
  END IF;
  IF auth.uid() IS NOT NULL AND NOT public.is_workspace_member(p_workspace_id) THEN
    RETURN jsonb_build_object('success', false, 'remaining', 0, 'error', 'Not a member of this workspace');
  END IF;

  SELECT credits, credits_topup INTO v_credits, v_topup FROM public.teams WHERE id = p_workspace_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'remaining', 0, 'error', 'Workspace not found');
  END IF;
  IF (v_credits + v_topup) < p_amount THEN
    RETURN jsonb_build_object('success', false, 'remaining', v_credits + v_topup, 'error', 'Insufficient credits');
  END IF;
  IF v_credits >= p_amount THEN
    UPDATE public.teams SET credits = credits - p_amount WHERE id = p_workspace_id;
  ELSE
    UPDATE public.teams SET credits = 0, credits_topup = credits_topup - (p_amount - v_credits) WHERE id = p_workspace_id;
  END IF;
  RETURN jsonb_build_object('success', true, 'remaining', (v_credits + v_topup) - p_amount, 'error', null);
END;
$$;

CREATE OR REPLACE FUNCTION public.deduct_credits(p_user_id uuid, p_amount integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_workspace_id uuid;
BEGIN
  SELECT active_workspace_id INTO v_workspace_id FROM public.profiles WHERE id = p_user_id;
  IF v_workspace_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'remaining', 0, 'error', 'No active workspace');
  END IF;
  RETURN public.deduct_workspace_credits(v_workspace_id, p_amount);
END;
$$;

-- ---------------------------------------------------------------
-- Small counters used by the app
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.increment_template_use_count(template_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.templates SET use_count = use_count + 1 WHERE id = template_id;
$$;

CREATE OR REPLACE FUNCTION public.increment_campaign_generation_count(campaign_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.can_access_campaign(campaign_id) OR auth.uid() IS NULL THEN
    UPDATE public.campaigns c SET generation_count = COALESCE(c.generation_count, 0) + 1 WHERE c.id = campaign_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_like_count(post_id_input uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.community_posts p
     SET like_count = (SELECT count(*) FROM public.community_likes l WHERE l.post_id = p.id)
   WHERE p.id = post_id_input;
$$;

CREATE OR REPLACE FUNCTION public.decrement_like_count(post_id_input uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.community_posts p
     SET like_count = (SELECT count(*) FROM public.community_likes l WHERE l.post_id = p.id)
   WHERE p.id = post_id_input;
$$;

CREATE OR REPLACE FUNCTION public.increment_flagged_count(post_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.community_reports r
              WHERE r.post_id = increment_flagged_count.post_id AND r.reporter_id = auth.uid()) THEN
    UPDATE public.community_posts p SET flagged_count = p.flagged_count + 1
     WHERE p.id = increment_flagged_count.post_id;
  END IF;
END;
$$;

-- p_user_id carries the workspace id (name kept for API compatibility)
CREATE OR REPLACE FUNCTION public.reorder_queue_after_delete(p_user_id uuid, p_deleted_position integer)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.production_queue
     SET position = position - 1
   WHERE workspace_id = p_user_id AND position > p_deleted_position
     AND (auth.uid() IS NULL OR public.is_workspace_member(p_user_id));
$$;

CREATE OR REPLACE FUNCTION public.get_template_previews()
RETURNS TABLE (
  template_id   TEXT,
  video_url     TEXT,
  workflow_id   UUID,
  run_id        UUID,
  completed_at  TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH ranked AS (
    SELECT
      w.source_template_id                                                   AS template_id,
      COALESCE(wrn.output_summary->>'videoUrl', wrn.output_summary->>'url')  AS video_url,
      w.id                                                                   AS workflow_id,
      wr.id                                                                  AS run_id,
      wr.completed_at                                                        AS completed_at,
      ROW_NUMBER() OVER (
        PARTITION BY w.source_template_id
        ORDER BY wr.completed_at DESC NULLS LAST, wrn.completed_at DESC NULLS LAST
      ) AS rn
    FROM public.workflows w
    JOIN public.workflow_runs wr       ON wr.workflow_id = w.id
    JOIN public.workflow_run_nodes wrn ON wrn.run_id = wr.id
    WHERE w.source_template_id IS NOT NULL
      AND wr.status = 'completed'
      AND wrn.node_type = 'video_generation'
      AND wrn.status = 'completed'
      AND COALESCE(wrn.output_summary->>'videoUrl', wrn.output_summary->>'url') IS NOT NULL
  )
  SELECT template_id, video_url, workflow_id, run_id, completed_at
  FROM ranked
  WHERE rn = 1;
$$;

CREATE OR REPLACE FUNCTION public.ensure_single_active_voice()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.is_active THEN
    UPDATE public.character_voices SET is_active = false
     WHERE character_id = NEW.character_id AND id <> NEW.id AND is_active = true;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ensure_single_active_voice_trigger ON public.character_voices;
CREATE TRIGGER ensure_single_active_voice_trigger
  BEFORE INSERT OR UPDATE ON public.character_voices
  FOR EACH ROW WHEN (NEW.is_active = true) EXECUTE FUNCTION public.ensure_single_active_voice();

-- updated_at triggers
DROP TRIGGER IF EXISTS set_ab_tests_updated_at ON public.ab_tests;
CREATE TRIGGER set_ab_tests_updated_at BEFORE UPDATE ON public.ab_tests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_assets_updated_at ON public.assets;
CREATE TRIGGER set_assets_updated_at BEFORE UPDATE ON public.assets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_avatar_research_updated_at ON public.avatar_research;
CREATE TRIGGER set_avatar_research_updated_at BEFORE UPDATE ON public.avatar_research FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_brand_kits_updated_at ON public.brand_kits;
CREATE TRIGGER set_brand_kits_updated_at BEFORE UPDATE ON public.brand_kits FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_campaign_briefs_updated_at ON public.campaign_briefs;
CREATE TRIGGER set_campaign_briefs_updated_at BEFORE UPDATE ON public.campaign_briefs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_campaign_daily_stats_updated_at ON public.campaign_daily_stats;
CREATE TRIGGER set_campaign_daily_stats_updated_at BEFORE UPDATE ON public.campaign_daily_stats FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_campaigns_updated_at ON public.campaigns;
CREATE TRIGGER set_campaigns_updated_at BEFORE UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_character_voices_updated_at ON public.character_voices;
CREATE TRIGGER set_character_voices_updated_at BEFORE UPDATE ON public.character_voices FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_characters_updated_at ON public.characters;
CREATE TRIGGER set_characters_updated_at BEFORE UPDATE ON public.characters FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_collections_updated_at ON public.collections;
CREATE TRIGGER set_collections_updated_at BEFORE UPDATE ON public.collections FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_community_posts_updated_at ON public.community_posts;
CREATE TRIGGER set_community_posts_updated_at BEFORE UPDATE ON public.community_posts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_generations_updated_at ON public.generations;
CREATE TRIGGER set_generations_updated_at BEFORE UPDATE ON public.generations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_influencer_characters_updated_at ON public.influencer_characters;
CREATE TRIGGER set_influencer_characters_updated_at BEFORE UPDATE ON public.influencer_characters FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_influencer_productions_updated_at ON public.influencer_productions;
CREATE TRIGGER set_influencer_productions_updated_at BEFORE UPDATE ON public.influencer_productions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_influencer_scripts_updated_at ON public.influencer_scripts;
CREATE TRIGGER set_influencer_scripts_updated_at BEFORE UPDATE ON public.influencer_scripts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_influencer_templates_updated_at ON public.influencer_templates;
CREATE TRIGGER set_influencer_templates_updated_at BEFORE UPDATE ON public.influencer_templates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_influencers_updated_at ON public.influencers;
CREATE TRIGGER set_influencers_updated_at BEFORE UPDATE ON public.influencers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_niche_validations_updated_at ON public.niche_validations;
CREATE TRIGGER set_niche_validations_updated_at BEFORE UPDATE ON public.niche_validations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_production_batches_updated_at ON public.production_batches;
CREATE TRIGGER set_production_batches_updated_at BEFORE UPDATE ON public.production_batches FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_script_batches_updated_at ON public.script_batches;
CREATE TRIGGER set_script_batches_updated_at BEFORE UPDATE ON public.script_batches FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_teams_updated_at ON public.teams;
CREATE TRIGGER set_teams_updated_at BEFORE UPDATE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_templates_updated_at ON public.templates;
CREATE TRIGGER set_templates_updated_at BEFORE UPDATE ON public.templates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_ugc_actors_updated_at ON public.ugc_actors;
CREATE TRIGGER set_ugc_actors_updated_at BEFORE UPDATE ON public.ugc_actors FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_user_api_keys_updated_at ON public.user_api_keys;
CREATE TRIGGER set_user_api_keys_updated_at BEFORE UPDATE ON public.user_api_keys FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_user_winning_ads_updated_at ON public.user_winning_ads;
CREATE TRIGGER set_user_winning_ads_updated_at BEFORE UPDATE ON public.user_winning_ads FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_winning_patterns_updated_at ON public.winning_patterns;
CREATE TRIGGER set_winning_patterns_updated_at BEFORE UPDATE ON public.winning_patterns FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_workflow_schedules_updated_at ON public.workflow_schedules;
CREATE TRIGGER set_workflow_schedules_updated_at BEFORE UPDATE ON public.workflow_schedules FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_workflows_updated_at ON public.workflows;
CREATE TRIGGER set_workflows_updated_at BEFORE UPDATE ON public.workflows FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_workspace_operators_updated_at ON public.workspace_operators;
CREATE TRIGGER set_workspace_operators_updated_at BEFORE UPDATE ON public.workspace_operators FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS set_workspace_products_updated_at ON public.workspace_products;
CREATE TRIGGER set_workspace_products_updated_at BEFORE UPDATE ON public.workspace_products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------
ALTER TABLE public.ab_test_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ab_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_iterations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avatar_research ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_productions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_kits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_research_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_briefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_daily_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_voices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_generation_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hook_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ig_scrape_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_character_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_productions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_scripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lighting_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.niche_validations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_exports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.router_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_avatars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.script_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.script_generation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.script_variations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.setting_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ugc_actors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_winning_ads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visual_styles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voice_audio_generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.winning_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_collaborators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_run_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_operators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ab_tests: workspace access" ON public.ab_tests FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "ad_iterations: workspace access" ON public.ad_iterations FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "assets: workspace access" ON public.assets FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "avatar_research: workspace access" ON public.avatar_research FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "brand_kits: workspace access" ON public.brand_kits FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "campaigns: workspace access" ON public.campaigns FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "character_voices: workspace access" ON public.character_voices FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "characters: workspace access" ON public.characters FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "collections: workspace access" ON public.collections FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "daily_generation_counts: workspace access" ON public.daily_generation_counts FOR ALL TO authenticated USING (public.is_workspace_member(workspace_id)) WITH CHECK (public.is_workspace_member(workspace_id));
CREATE POLICY "generations: workspace access" ON public.generations FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "ig_scrape_cache: workspace access" ON public.ig_scrape_cache FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "influencer_characters: workspace access" ON public.influencer_characters FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "influencer_productions: workspace access" ON public.influencer_productions FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "influencer_scripts: workspace access" ON public.influencer_scripts FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "influencers: workspace access" ON public.influencers FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "media: workspace access" ON public.media FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "niche_validations: workspace access" ON public.niche_validations FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "notifications: workspace access" ON public.notifications FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "production_batches: workspace access" ON public.production_batches FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "production_exports: workspace access" ON public.production_exports FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "production_queue: workspace access" ON public.production_queue FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "router_calls: workspace access" ON public.router_calls FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "saved_avatars: workspace access" ON public.saved_avatars FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "script_batches: workspace access" ON public.script_batches FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "script_generation_logs: workspace access" ON public.script_generation_logs FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
-- API keys: only the key owner and workspace owners/admins can read or change them.
CREATE POLICY "user_api_keys: owner or admin" ON public.user_api_keys FOR ALL TO authenticated USING (user_id = (select auth.uid()) OR public.is_workspace_member_with_role(workspace_id, ARRAY['owner','admin'])) WITH CHECK (user_id = (select auth.uid()) OR public.is_workspace_member_with_role(workspace_id, ARRAY['owner','admin']));
CREATE POLICY "user_winning_ads: workspace access" ON public.user_winning_ads FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "voice_audio_generations: workspace access" ON public.voice_audio_generations FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "workflow_schedules: workspace access" ON public.workflow_schedules FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "workspace_operators: workspace access" ON public.workspace_operators FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "workspace_products: workspace access" ON public.workspace_products FOR ALL TO authenticated USING (public.is_workspace_member(workspace_id)) WITH CHECK (public.is_workspace_member(workspace_id));
CREATE POLICY "teams: members read" ON public.teams FOR SELECT TO authenticated USING (owner_id = (select auth.uid()) OR public.is_workspace_member(id));
CREATE POLICY "teams: create own" ON public.teams FOR INSERT TO authenticated WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "teams: owner or admin update" ON public.teams FOR UPDATE TO authenticated USING (owner_id = (select auth.uid()) OR public.is_workspace_member_with_role(id, ARRAY['owner','admin']));
CREATE POLICY "teams: owner delete" ON public.teams FOR DELETE TO authenticated USING (owner_id = (select auth.uid()));
CREATE POLICY "members: read own workspaces" ON public.workspace_members FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR public.is_workspace_member(team_id));
CREATE POLICY "members: admins manage" ON public.workspace_members FOR ALL TO authenticated USING (public.is_workspace_member_with_role(team_id, ARRAY['owner','admin'])) WITH CHECK (public.is_workspace_member_with_role(team_id, ARRAY['owner','admin']));
CREATE POLICY "members: leave" ON public.workspace_members FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "invites: read" ON public.workspace_invites FOR SELECT TO authenticated USING (public.is_workspace_member(team_id) OR lower(email) = lower((select auth.jwt()) ->> 'email'));
CREATE POLICY "invites: admins manage" ON public.workspace_invites FOR ALL TO authenticated USING (public.is_workspace_member_with_role(team_id, ARRAY['owner','admin'])) WITH CHECK (public.is_workspace_member_with_role(team_id, ARRAY['owner','admin']));
CREATE POLICY "profiles: read self and teammates" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()) OR public.shares_workspace_with(id));
CREATE POLICY "profiles: update self" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));
CREATE POLICY "profiles: insert self" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "workflows: read" ON public.workflows FOR SELECT TO authenticated USING (public.can_access_row(workspace_id, user_id) OR public.can_access_workflow(id));
CREATE POLICY "workflows: insert" ON public.workflows FOR INSERT TO authenticated WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "workflows: update" ON public.workflows FOR UPDATE TO authenticated USING (public.can_access_row(workspace_id, user_id) OR public.can_access_workflow(id)) WITH CHECK (public.can_access_row(workspace_id, user_id) OR public.can_access_workflow(id));
CREATE POLICY "workflows: delete" ON public.workflows FOR DELETE TO authenticated USING (public.can_access_row(workspace_id, user_id));
CREATE POLICY "workflow_runs: via workflow" ON public.workflow_runs FOR ALL TO authenticated USING (public.can_access_workflow(workflow_id)) WITH CHECK (public.can_access_workflow(workflow_id));
CREATE POLICY "workflow_versions: via workflow" ON public.workflow_versions FOR ALL TO authenticated USING (public.can_access_workflow(workflow_id)) WITH CHECK (public.can_access_workflow(workflow_id));
CREATE POLICY "workflow_collaborators: via workflow" ON public.workflow_collaborators FOR ALL TO authenticated USING (public.can_access_workflow(workflow_id)) WITH CHECK (public.can_access_workflow(workflow_id));
CREATE POLICY "workflow_run_nodes: via run" ON public.workflow_run_nodes FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.workflow_runs r WHERE r.id = run_id AND public.can_access_workflow(r.workflow_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.workflow_runs r WHERE r.id = run_id AND public.can_access_workflow(r.workflow_id)));
CREATE POLICY "campaign_briefs: via campaign" ON public.campaign_briefs FOR ALL TO authenticated USING (public.can_access_campaign(campaign_id)) WITH CHECK (public.can_access_campaign(campaign_id));
CREATE POLICY "campaign_characters: via campaign" ON public.campaign_characters FOR ALL TO authenticated USING (public.can_access_campaign(campaign_id)) WITH CHECK (public.can_access_campaign(campaign_id));
CREATE POLICY "campaign_daily_stats: via campaign" ON public.campaign_daily_stats FOR ALL TO authenticated USING (public.can_access_campaign(campaign_id)) WITH CHECK (public.can_access_campaign(campaign_id));
CREATE POLICY "ab_test_variants: via test" ON public.ab_test_variants FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.ab_tests a WHERE a.id = ab_test_id AND public.can_access_row(a.workspace_id, a.user_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.ab_tests a WHERE a.id = ab_test_id AND public.can_access_row(a.workspace_id, a.user_id)));
CREATE POLICY "batch_productions: via batch" ON public.batch_productions FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.production_batches b WHERE b.id = batch_id AND public.can_access_row(b.workspace_id, b.user_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.production_batches b WHERE b.id = batch_id AND public.can_access_row(b.workspace_id, b.user_id)));
CREATE POLICY "influencer_character_images: owner or via character" ON public.influencer_character_images FOR ALL TO authenticated USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.influencer_characters c WHERE c.id = character_id AND public.can_access_row(c.workspace_id, c.user_id))) WITH CHECK (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.influencer_characters c WHERE c.id = character_id AND public.can_access_row(c.workspace_id, c.user_id)));
CREATE POLICY "script_variations: own" ON public.script_variations FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "community: read published" ON public.community_posts FOR SELECT TO authenticated USING (status = 'published' OR user_id = (select auth.uid()));
CREATE POLICY "community: write own" ON public.community_posts FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "community: update own" ON public.community_posts FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "community: delete own" ON public.community_posts FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "community_likes: read" ON public.community_likes FOR SELECT TO authenticated USING (true);
CREATE POLICY "community_likes: own" ON public.community_likes FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "community_saves: read" ON public.community_saves FOR SELECT TO authenticated USING (true);
CREATE POLICY "community_saves: own" ON public.community_saves FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "community_reports: own" ON public.community_reports FOR ALL TO authenticated USING (reporter_id = (select auth.uid())) WITH CHECK (reporter_id = (select auth.uid()));
CREATE POLICY "templates: read" ON public.templates FOR SELECT TO authenticated USING (is_public OR public.can_access_row(workspace_id, user_id));
CREATE POLICY "templates: write" ON public.templates FOR ALL TO authenticated USING (public.can_access_row(workspace_id, user_id)) WITH CHECK (public.can_access_row(workspace_id, user_id));
CREATE POLICY "character_presets: signed-in read" ON public.character_presets FOR SELECT TO authenticated USING (true);
CREATE POLICY "character_presets: signed-in write" ON public.character_presets FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "hook_templates: signed-in read" ON public.hook_templates FOR SELECT TO authenticated USING (true);
CREATE POLICY "hook_templates: signed-in write" ON public.hook_templates FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "lighting_presets: signed-in read" ON public.lighting_presets FOR SELECT TO authenticated USING (true);
CREATE POLICY "lighting_presets: signed-in write" ON public.lighting_presets FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "setting_presets: signed-in read" ON public.setting_presets FOR SELECT TO authenticated USING (true);
CREATE POLICY "setting_presets: signed-in write" ON public.setting_presets FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "visual_styles: signed-in read" ON public.visual_styles FOR SELECT TO authenticated USING (true);
CREATE POLICY "visual_styles: signed-in write" ON public.visual_styles FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "brand_research_cache: signed-in read" ON public.brand_research_cache FOR SELECT TO authenticated USING (true);
CREATE POLICY "brand_research_cache: signed-in write" ON public.brand_research_cache FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "winning_patterns: read system and own" ON public.winning_patterns FOR SELECT TO authenticated USING (user_id IS NULL OR user_id = (select auth.uid()));
CREATE POLICY "winning_patterns: write own or system" ON public.winning_patterns FOR ALL TO authenticated USING (user_id IS NULL OR user_id = (select auth.uid())) WITH CHECK (user_id IS NULL OR user_id = (select auth.uid()));
CREATE POLICY "influencer_templates: read system and own" ON public.influencer_templates FOR SELECT TO authenticated USING (user_id IS NULL OR user_id = (select auth.uid()));
CREATE POLICY "influencer_templates: write own or system" ON public.influencer_templates FOR ALL TO authenticated USING (user_id IS NULL OR user_id = (select auth.uid())) WITH CHECK (user_id IS NULL OR user_id = (select auth.uid()));
CREATE POLICY "ugc_actors: read system and own" ON public.ugc_actors FOR SELECT TO authenticated USING (user_id IS NULL OR user_id = (select auth.uid()));
CREATE POLICY "ugc_actors: write own or system" ON public.ugc_actors FOR ALL TO authenticated USING (user_id IS NULL OR user_id = (select auth.uid())) WITH CHECK (user_id IS NULL OR user_id = (select auth.uid()));
-- stripe_webhook_events: no policies, only the service role (server) can touch it.


-- ---------------------------------------------------------------
-- Storage buckets
-- ---------------------------------------------------------------
-- "Media" holds uploads, generated videos/images and exports. Files are
-- served by public URL, so the bucket is public. "assets" holds library assets.
INSERT INTO storage.buckets (id, name, public)
VALUES ('Media', 'Media', true), ('assets', 'assets', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "runady: public read" ON storage.objects
  FOR SELECT USING (bucket_id IN ('Media', 'assets'));
CREATE POLICY "runady: signed-in upload" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id IN ('Media', 'assets'));
CREATE POLICY "runady: owner update" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id IN ('Media', 'assets') AND owner = (select auth.uid()));
CREATE POLICY "runady: owner delete" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id IN ('Media', 'assets') AND owner = (select auth.uid()));

-- ---------------------------------------------------------------
-- Grants (Supabase sets these by default; repeated here so a plain
-- Postgres apply behaves the same)
-- ---------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;
