-- GYM Todo — Supabase schema (v1)
--
-- HOW TO RUN:
--   1. Open your Supabase project dashboard
--   2. Go to "SQL Editor" → "New query"
--   3. Paste this entire file
--   4. Click "Run"
--
-- Re-runnable: uses CREATE TABLE IF NOT EXISTS + DROP POLICY IF EXISTS so you
-- can paste this again if you tweak it. Won't drop existing data.
--
-- Security model: every table has a `user_id` column, and RLS policies restrict
-- rows to the authenticated user's own data. The anon key alone cannot read or
-- write anyone's data; it must be paired with an authenticated session.

------------------------------------------------------------------------------
-- profiles
------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id              uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  height_cm       integer,
  weight_kg       numeric(5,2),
  experience      text NOT NULL DEFAULT 'intermediate'
                       CHECK (experience IN ('beginner', 'intermediate', 'advanced')),
  days_per_week   integer NOT NULL DEFAULT 4
                       CHECK (days_per_week BETWEEN 1 AND 7),
  session_minutes integer NOT NULL DEFAULT 45
                       CHECK (session_minutes BETWEEN 10 AND 240),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

------------------------------------------------------------------------------
-- plans
-- weekly_template + rationale stored as jsonb so we can evolve the workout
-- schema without migrating the table on every change.
------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plans (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  weekly_template  jsonb NOT NULL,
  rationale        text,
  active           boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS plans_user_active_idx
  ON public.plans (user_id, active, created_at DESC);

ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "plans_all_own" ON public.plans;
CREATE POLICY "plans_all_own" ON public.plans
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

------------------------------------------------------------------------------
-- workout_logs
-- workout_id is a free-text string (the client-generated id from the plan's
-- weekly_template), NOT a foreign key — plans regenerate, but logs persist as
-- history.
------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workout_logs (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workout_id            text NOT NULL,
  workout_title         text,
  started_at            timestamptz NOT NULL DEFAULT now(),
  completed_at          timestamptz,
  showed_up             boolean NOT NULL DEFAULT false,
  perceived_difficulty  smallint CHECK (perceived_difficulty BETWEEN 1 AND 5),
  notes                 text
);

CREATE INDEX IF NOT EXISTS workout_logs_user_idx
  ON public.workout_logs (user_id, completed_at DESC);

ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "workout_logs_all_own" ON public.workout_logs;
CREATE POLICY "workout_logs_all_own" ON public.workout_logs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

------------------------------------------------------------------------------
-- set_logs
-- exercise_name is denormalized so progressions survive replans (which
-- regenerate exercise_ids).
------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.set_logs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workout_id    text NOT NULL,
  exercise_id   text NOT NULL,
  exercise_name text,
  set_number    smallint NOT NULL,
  reps          smallint NOT NULL DEFAULT 0,
  weight_kg     numeric(6,2),
  logged_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS set_logs_user_idx
  ON public.set_logs (user_id, logged_at DESC);

CREATE INDEX IF NOT EXISTS set_logs_user_exercise_idx
  ON public.set_logs (user_id, exercise_name, logged_at DESC);

ALTER TABLE public.set_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "set_logs_all_own" ON public.set_logs;
CREATE POLICY "set_logs_all_own" ON public.set_logs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

------------------------------------------------------------------------------
-- Auto-create a profiles row when a new user signs up
------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id) VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
