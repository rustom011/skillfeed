-- =============================================================================
-- SkillFeed — Complete Idempotent Supabase Schema & Security Policies
-- Paste this entire script into the Supabase SQL Editor and click "Run".
-- Safe to re-run multiple times (uses IF NOT EXISTS / DROP POLICY IF EXISTS).
-- =============================================================================

-- Required extension for UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- 1. TABLES
-- =============================================================================

-- Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  avatar_url TEXT,
  bio TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
  github_url TEXT DEFAULT '',
  leetcode_url TEXT DEFAULT '',
  linkedin_url TEXT DEFAULT '',
  reward_points INTEGER NOT NULL DEFAULT 0 CHECK (reward_points >= 0),
  total_questions_solved INTEGER NOT NULL DEFAULT 0 CHECK (total_questions_solved >= 0),
  total_active_days INTEGER NOT NULL DEFAULT 0 CHECK (total_active_days >= 0),
  current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_active_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Program of the Day (Admin creates/edits; created before posts for FK)
CREATE TABLE IF NOT EXISTS public.potds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  problem_url TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  topic_tags TEXT[] NOT NULL DEFAULT '{}',
  potd_date DATE NOT NULL UNIQUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Daily status posts
CREATE TABLE IF NOT EXISTS public.posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  image_url TEXT,
  image_path TEXT,
  code_snippet TEXT,
  code_language TEXT,
  hashtags TEXT[] NOT NULL DEFAULT '{}',
  questions_count INTEGER NOT NULL DEFAULT 0 CHECK (questions_count >= 0 AND questions_count <= 500),
  potd_id UUID REFERENCES public.potds(id) ON DELETE SET NULL,
  activity_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Post Likes
CREATE TABLE IF NOT EXISTS public.post_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, user_id)
);

-- Post Comments
CREATE TABLE IF NOT EXISTS public.post_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(trim(content)) > 0 AND char_length(content) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Follows
CREATE TABLE IF NOT EXISTS public.follows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (follower_id <> following_id),
  UNIQUE (follower_id, following_id)
);

-- Shared PDFs (created before bookmarks so FK references cleanly)
CREATE TABLE IF NOT EXISTS public.pdfs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  file_url TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size > 0 AND file_size <= 10485760),
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bookmarks (supports both posts and pdfs)
CREATE TABLE IF NOT EXISTS public.bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE,
  pdf_id UUID REFERENCES public.pdfs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (post_id IS NOT NULL AND pdf_id IS NULL)
    OR (post_id IS NULL AND pdf_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS bookmarks_user_post_uniq
  ON public.bookmarks (user_id, post_id) WHERE post_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS bookmarks_user_pdf_uniq
  ON public.bookmarks (user_id, pdf_id) WHERE pdf_id IS NOT NULL;

-- Daily Activities (powers GitHub-style heatmap, active days, and streaks)
CREATE TABLE IF NOT EXISTS public.daily_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_date DATE NOT NULL,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, activity_date)
);

-- POTD Solves (prevents duplicate solves per user per POTD)
CREATE TABLE IF NOT EXISTS public.potd_solves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  potd_id UUID NOT NULL REFERENCES public.potds(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  solved_date DATE NOT NULL DEFAULT CURRENT_DATE,
  solved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (potd_id, user_id)
);

-- Admin Challenges (time-bound group challenges with reward points)
CREATE TABLE IF NOT EXISTS public.challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  reward_note TEXT NOT NULL DEFAULT '',
  target_questions INTEGER NOT NULL CHECK (target_questions > 0 AND target_questions <= 10000),
  reward_points INTEGER NOT NULL CHECK (reward_points > 0 AND reward_points <= 100000),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date >= start_date)
);

-- Challenge Participants (tracks progress & strictly prevents double-crediting)
CREATE TABLE IF NOT EXISTS public.challenge_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  questions_completed INTEGER NOT NULL DEFAULT 0 CHECK (questions_completed >= 0),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  points_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (challenge_id, user_id)
);

-- Unified Question Logs (sources: post, potd, or manual quick log)
CREATE TABLE IF NOT EXISTS public.question_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  count INTEGER NOT NULL DEFAULT 1 CHECK (count > 0 AND count <= 500),
  source TEXT NOT NULL CHECK (source IN ('post', 'potd', 'manual')),
  source_id UUID,
  problem_title TEXT DEFAULT '',
  problem_url TEXT DEFAULT '',
  logged_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Personal Goals (each member sets their own target)
CREATE TABLE IF NOT EXISTS public.personal_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  period_type TEXT NOT NULL DEFAULT 'daily' CHECK (period_type IN ('daily', 'weekly', 'monthly', 'custom')),
  target_count INTEGER NOT NULL CHECK (target_count > 0 AND target_count <= 10000),
  current_count INTEGER NOT NULL DEFAULT 0 CHECK (current_count >= 0),
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id)
);

-- User Badges / Achievements
CREATE TABLE IF NOT EXISTS public.user_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge_key TEXT NOT NULL CHECK (
    badge_key IN (
      'first_step',
      'streak_7',
      'streak_30',
      'potd_solver',
      'challenge_winner',
      'questions_100',
      'resource_sharer'
    )
  ),
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, badge_key)
);

-- In-App Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (
    type IN (
      'like',
      'comment',
      'follow',
      'potd',
      'challenge',
      'pdf',
      'reward',
      'badge'
    )
  ),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT DEFAULT '/',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 2. INDEXES
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles (username);
CREATE INDEX IF NOT EXISTS idx_profiles_reward_points ON public.profiles (reward_points DESC);
CREATE INDEX IF NOT EXISTS idx_profiles_streak ON public.profiles (current_streak DESC);
CREATE INDEX IF NOT EXISTS idx_profiles_active_days ON public.profiles (total_active_days DESC);
CREATE INDEX IF NOT EXISTS idx_profiles_questions ON public.profiles (total_questions_solved DESC);

CREATE INDEX IF NOT EXISTS idx_posts_user_created ON public.posts (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_created ON public.posts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_hashtags ON public.posts USING GIN (hashtags);
CREATE INDEX IF NOT EXISTS idx_posts_activity_date ON public.posts (activity_date DESC);

CREATE INDEX IF NOT EXISTS idx_post_likes_post ON public.post_likes (post_id);
CREATE INDEX IF NOT EXISTS idx_post_comments_post ON public.post_comments (post_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_follows_follower ON public.follows (follower_id);
CREATE INDEX IF NOT EXISTS idx_follows_following ON public.follows (following_id);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON public.bookmarks (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_daily_activities_user_date ON public.daily_activities (user_id, activity_date DESC);
CREATE INDEX IF NOT EXISTS idx_potds_date ON public.potds (potd_date DESC);
CREATE INDEX IF NOT EXISTS idx_potd_solves_potd ON public.potd_solves (potd_id);
CREATE INDEX IF NOT EXISTS idx_potd_solves_user ON public.potd_solves (user_id);

CREATE INDEX IF NOT EXISTS idx_challenges_dates ON public.challenges (start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_challenge_participants_challenge ON public.challenge_participants (challenge_id);
CREATE INDEX IF NOT EXISTS idx_challenge_participants_user ON public.challenge_participants (user_id);

CREATE INDEX IF NOT EXISTS idx_question_logs_user_date ON public.question_logs (user_id, logged_date DESC);
CREATE INDEX IF NOT EXISTS idx_pdfs_tags ON public.pdfs USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_pdfs_created ON public.pdfs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_badges_user ON public.user_badges (user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications (recipient_id, is_read, created_at DESC);

-- =============================================================================
-- 3. HELPER FUNCTIONS & TRIGGERS
-- =============================================================================

-- Check if the current authenticated user is an admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Updated-at timestamp trigger
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_posts_updated_at ON public.posts;
CREATE TRIGGER trg_posts_updated_at
  BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_potds_updated_at ON public.potds;
CREATE TRIGGER trg_potds_updated_at
  BEFORE UPDATE ON public.potds
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_challenges_updated_at ON public.challenges;
CREATE TRIGGER trg_challenges_updated_at
  BEFORE UPDATE ON public.challenges
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_personal_goals_updated_at ON public.personal_goals;
CREATE TRIGGER trg_personal_goals_updated_at
  BEFORE UPDATE ON public.personal_goals
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Auto-create profile row with a unique username when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_username TEXT;
  candidate TEXT;
  suffix INTEGER := 0;
  display_name TEXT;
BEGIN
  display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Coder'
  );

  base_username := lower(
    regexp_replace(
      COALESCE(
        NULLIF(trim(NEW.raw_user_meta_data ->> 'username'), ''),
        NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
        'coder'
      ),
      '[^a-z0-9_]',
      '',
      'g'
    )
  );

  IF length(base_username) < 3 THEN
    base_username := base_username || 'dev';
  END IF;

  base_username := left(base_username, 24);
  candidate := base_username;

  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = candidate) LOOP
    suffix := suffix + 1;
    candidate := left(base_username, 20) || suffix::TEXT;
  END LOOP;

  INSERT INTO public.profiles (id, username, full_name, email, avatar_url, role)
  VALUES (
    NEW.id,
    candidate,
    display_name,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', ''),
    'member'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Protect sensitive profile columns (role, reward_points, streaks, counters)
-- from direct modification by non-service-role clients.
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    NEW.role := OLD.role;
    NEW.email := OLD.email;
    NEW.reward_points := OLD.reward_points;
    NEW.total_questions_solved := OLD.total_questions_solved;
    NEW.total_active_days := OLD.total_active_days;
    NEW.current_streak := OLD.current_streak;
    NEW.longest_streak := OLD.longest_streak;
    NEW.last_active_date := OLD.last_active_date;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_columns();

-- Atomic Challenge Reward Credit RPC (called strictly by service_role server actions)
CREATE OR REPLACE FUNCTION public.award_challenge_points(
  p_challenge_id UUID,
  p_user_id UUID,
  p_questions_completed INTEGER
)
RETURNS TABLE (
  newly_awarded BOOLEAN,
  reward_points_awarded INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reward INTEGER;
  v_target INTEGER;
  v_awarded_row_id UUID;
BEGIN
  SELECT target_questions, reward_points
    INTO v_target, v_reward
  FROM public.challenges
  WHERE id = p_challenge_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 0;
    RETURN;
  END IF;

  INSERT INTO public.challenge_participants (
    challenge_id, user_id, questions_completed, is_completed, points_awarded
  )
  VALUES (
    p_challenge_id, p_user_id, p_questions_completed, FALSE, FALSE
  )
  ON CONFLICT (challenge_id, user_id)
  DO UPDATE SET
    questions_completed = EXCLUDED.questions_completed,
    updated_at = NOW();

  IF p_questions_completed < v_target THEN
    RETURN QUERY SELECT FALSE, 0;
    RETURN;
  END IF;

  -- Atomically flip points_awarded from FALSE -> TRUE exactly once
  UPDATE public.challenge_participants
  SET
    is_completed = TRUE,
    points_awarded = TRUE,
    completed_at = COALESCE(completed_at, NOW()),
    updated_at = NOW()
  WHERE challenge_id = p_challenge_id
    AND user_id = p_user_id
    AND points_awarded = FALSE
  RETURNING id INTO v_awarded_row_id;

  IF v_awarded_row_id IS NOT NULL THEN
    UPDATE public.profiles
    SET reward_points = reward_points + v_reward
    WHERE id = p_user_id;

    RETURN QUERY SELECT TRUE, v_reward;
  ELSE
    RETURN QUERY SELECT FALSE, 0;
  END IF;
END;
$$;

-- Restrict direct browser execution of award_challenge_points
REVOKE ALL ON FUNCTION public.award_challenge_points(UUID, UUID, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.award_challenge_points(UUID, UUID, INTEGER) FROM anon;
REVOKE ALL ON FUNCTION public.award_challenge_points(UUID, UUID, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.award_challenge_points(UUID, UUID, INTEGER) TO service_role;

-- Atomic Daily Activity Increment RPC (service_role only)
CREATE OR REPLACE FUNCTION public.increment_daily_activity(
  p_user_id UUID,
  p_activity_date DATE,
  p_delta INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_delta = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.daily_activities (user_id, activity_date, count)
  VALUES (p_user_id, p_activity_date, GREATEST(p_delta, 0))
  ON CONFLICT (user_id, activity_date)
  DO UPDATE SET
    count = GREATEST(0, public.daily_activities.count + p_delta),
    updated_at = NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.increment_daily_activity(UUID, DATE, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.increment_daily_activity(UUID, DATE, INTEGER) FROM anon;
REVOKE ALL ON FUNCTION public.increment_daily_activity(UUID, DATE, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.increment_daily_activity(UUID, DATE, INTEGER) TO service_role;

-- =============================================================================
-- 4. ROW LEVEL SECURITY (RLS)
-- =============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.potds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.potd_solves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pdfs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "Profiles readable by authenticated" ON public.profiles;
CREATE POLICY "Profiles readable by authenticated"
  ON public.profiles FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Posts
DROP POLICY IF EXISTS "Posts readable by authenticated" ON public.posts;
CREATE POLICY "Posts readable by authenticated"
  ON public.posts FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users insert own posts" ON public.posts;
CREATE POLICY "Users insert own posts"
  ON public.posts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own posts" ON public.posts;
CREATE POLICY "Users update own posts"
  ON public.posts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users or admins delete posts" ON public.posts;
CREATE POLICY "Users or admins delete posts"
  ON public.posts FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

-- Post Likes
DROP POLICY IF EXISTS "Likes readable by authenticated" ON public.post_likes;
CREATE POLICY "Likes readable by authenticated"
  ON public.post_likes FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users insert own likes" ON public.post_likes;
CREATE POLICY "Users insert own likes"
  ON public.post_likes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own likes" ON public.post_likes;
CREATE POLICY "Users delete own likes"
  ON public.post_likes FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Post Comments
DROP POLICY IF EXISTS "Comments readable by authenticated" ON public.post_comments;
CREATE POLICY "Comments readable by authenticated"
  ON public.post_comments FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users insert own comments" ON public.post_comments;
CREATE POLICY "Users insert own comments"
  ON public.post_comments FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users or admins delete comments" ON public.post_comments;
CREATE POLICY "Users or admins delete comments"
  ON public.post_comments FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

-- Follows
DROP POLICY IF EXISTS "Follows readable by authenticated" ON public.follows;
CREATE POLICY "Follows readable by authenticated"
  ON public.follows FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users insert own follows" ON public.follows;
CREATE POLICY "Users insert own follows"
  ON public.follows FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = follower_id);

DROP POLICY IF EXISTS "Users delete own follows" ON public.follows;
CREATE POLICY "Users delete own follows"
  ON public.follows FOR DELETE TO authenticated
  USING (auth.uid() = follower_id);

-- Bookmarks (private to owner)
DROP POLICY IF EXISTS "Users read own bookmarks" ON public.bookmarks;
CREATE POLICY "Users read own bookmarks"
  ON public.bookmarks FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own bookmarks" ON public.bookmarks;
CREATE POLICY "Users insert own bookmarks"
  ON public.bookmarks FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own bookmarks" ON public.bookmarks;
CREATE POLICY "Users delete own bookmarks"
  ON public.bookmarks FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Daily Activities (read by all authenticated for heatmaps; written only by service_role)
DROP POLICY IF EXISTS "Daily activities readable by authenticated" ON public.daily_activities;
CREATE POLICY "Daily activities readable by authenticated"
  ON public.daily_activities FOR SELECT TO authenticated USING (true);

-- POTDs (read by all; admin only insert/update/delete)
DROP POLICY IF EXISTS "POTDs readable by authenticated" ON public.potds;
CREATE POLICY "POTDs readable by authenticated"
  ON public.potds FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admins insert POTDs" ON public.potds;
CREATE POLICY "Admins insert POTDs"
  ON public.potds FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins update POTDs" ON public.potds;
CREATE POLICY "Admins update POTDs"
  ON public.potds FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins delete POTDs" ON public.potds;
CREATE POLICY "Admins delete POTDs"
  ON public.potds FOR DELETE TO authenticated
  USING (public.is_admin());

-- POTD Solves (read by all; written via service_role server actions to enforce atomic stats)
DROP POLICY IF EXISTS "POTD solves readable by authenticated" ON public.potd_solves;
CREATE POLICY "POTD solves readable by authenticated"
  ON public.potd_solves FOR SELECT TO authenticated USING (true);

-- Challenges (read by all; admin only insert/update/delete)
DROP POLICY IF EXISTS "Challenges readable by authenticated" ON public.challenges;
CREATE POLICY "Challenges readable by authenticated"
  ON public.challenges FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admins insert challenges" ON public.challenges;
CREATE POLICY "Admins insert challenges"
  ON public.challenges FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins update challenges" ON public.challenges;
CREATE POLICY "Admins update challenges"
  ON public.challenges FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins delete challenges" ON public.challenges;
CREATE POLICY "Admins delete challenges"
  ON public.challenges FOR DELETE TO authenticated
  USING (public.is_admin());

-- Challenge Participants (read by all; written only by service_role)
DROP POLICY IF EXISTS "Challenge participants readable by authenticated" ON public.challenge_participants;
CREATE POLICY "Challenge participants readable by authenticated"
  ON public.challenge_participants FOR SELECT TO authenticated USING (true);

-- Question Logs (read by all authenticated for transparency; written only by service_role)
DROP POLICY IF EXISTS "Question logs readable by authenticated" ON public.question_logs;
CREATE POLICY "Question logs readable by authenticated"
  ON public.question_logs FOR SELECT TO authenticated USING (true);

-- Personal Goals (users manage own; readable by owner and admins)
DROP POLICY IF EXISTS "Users read own personal goals" ON public.personal_goals;
CREATE POLICY "Users read own personal goals"
  ON public.personal_goals FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users insert own personal goals" ON public.personal_goals;
CREATE POLICY "Users insert own personal goals"
  ON public.personal_goals FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own personal goals" ON public.personal_goals;
CREATE POLICY "Users update own personal goals"
  ON public.personal_goals FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own personal goals" ON public.personal_goals;
CREATE POLICY "Users delete own personal goals"
  ON public.personal_goals FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- PDFs (all authenticated read & upload; owner or admin delete)
DROP POLICY IF EXISTS "PDFs readable by authenticated" ON public.pdfs;
CREATE POLICY "PDFs readable by authenticated"
  ON public.pdfs FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users insert own PDFs" ON public.pdfs;
CREATE POLICY "Users insert own PDFs"
  ON public.pdfs FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users or admins delete PDFs" ON public.pdfs;
CREATE POLICY "Users or admins delete PDFs"
  ON public.pdfs FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

-- User Badges (readable by all; written only by service_role)
DROP POLICY IF EXISTS "Badges readable by authenticated" ON public.user_badges;
CREATE POLICY "Badges readable by authenticated"
  ON public.user_badges FOR SELECT TO authenticated USING (true);

-- Notifications (private to recipient; written via service_role)
DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications"
  ON public.notifications FOR SELECT TO authenticated
  USING (auth.uid() = recipient_id);

DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications"
  ON public.notifications FOR UPDATE TO authenticated
  USING (auth.uid() = recipient_id) WITH CHECK (auth.uid() = recipient_id);

DROP POLICY IF EXISTS "Users delete own notifications" ON public.notifications;
CREATE POLICY "Users delete own notifications"
  ON public.notifications FOR DELETE TO authenticated
  USING (auth.uid() = recipient_id);

-- =============================================================================
-- 5. STORAGE BUCKETS & POLICIES
-- =============================================================================
-- post-images: public read, authenticated upload, max 3MB (3145728 bytes)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'post-images',
  'post-images',
  true,
  3145728,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 3145728,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- shared-pdfs: public read, authenticated upload, max 10MB (10485760 bytes)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'shared-pdfs',
  'shared-pdfs',
  true,
  10485760,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['application/pdf'];

-- Storage RLS for post-images (files stored under <user_id>/<filename>)
DROP POLICY IF EXISTS "Public read post images" ON storage.objects;
CREATE POLICY "Public read post images"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'post-images');

DROP POLICY IF EXISTS "Authenticated upload own post images" ON storage.objects;
CREATE POLICY "Authenticated upload own post images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'post-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Owner or admin delete post images" ON storage.objects;
CREATE POLICY "Owner or admin delete post images"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'post-images'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

-- Storage RLS for shared-pdfs (files stored under <user_id>/<filename>)
DROP POLICY IF EXISTS "Public read shared pdfs" ON storage.objects;
CREATE POLICY "Public read shared pdfs"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'shared-pdfs');

DROP POLICY IF EXISTS "Authenticated upload own shared pdfs" ON storage.objects;
CREATE POLICY "Authenticated upload own shared pdfs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'shared-pdfs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Owner or admin delete shared pdfs" ON storage.objects;
CREATE POLICY "Owner or admin delete shared pdfs"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'shared-pdfs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );
