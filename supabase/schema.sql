-- ============================================================================
-- MASTER ENGLISH — UNIFIED SUPABASE PRODUCTION SCHEMA & RLS (12 TABLES)
-- ============================================================================
-- Verified against live Supabase Postgres 17 production database.
-- Idempotent: safe to re-run without dropping user data.
-- Security:
--   - All 12 tables in `public` have RLS enabled and strictly scoped to
--     `TO authenticated` using `(SELECT auth.uid()) = user_id` (initplan-safe).
--   - Trigger functions revoke EXECUTE from PUBLIC/anon/authenticated.
--   - Extensions live in the dedicated `extensions` schema.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;

-- ----------------------------------------------------------------------------
-- 1. Trigger & Authorization Helpers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_updated_at() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT COALESCE(
    ((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    OR lower((SELECT auth.jwt()) ->> 'email') = 'trongthai17072006@gmail.com',
    false
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. public.press_card_profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.press_card_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  press_title TEXT DEFAULT 'Junior Correspondent',
  bio TEXT DEFAULT '',
  avatar_url TEXT,
  target_band TEXT DEFAULT '7.0',
  badges JSONB DEFAULT '[]'::jsonb,
  custom_data JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT now()
);

DROP TRIGGER IF EXISTS set_press_card_profiles_updated_at ON public.press_card_profiles;
CREATE TRIGGER set_press_card_profiles_updated_at
  BEFORE UPDATE ON public.press_card_profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.press_card_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own press_card_profiles" ON public.press_card_profiles;
CREATE POLICY "Users manage own press_card_profiles" ON public.press_card_profiles
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Auto-provision press_card_profiles on new auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name TEXT;
BEGIN
  v_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(COALESCE(NEW.email, 'Học viên MASTER'), '@', 1)
  );

  INSERT INTO public.press_card_profiles (user_id, display_name, press_title, bio, target_band)
  VALUES (NEW.id, v_name, 'Junior Correspondent', '', '7.0')
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 3. public.study_sessions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.study_sessions (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  start_time BIGINT NOT NULL DEFAULT 0,
  end_time BIGINT NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  target_minutes INTEGER NOT NULL DEFAULT 45,
  date_string TEXT NOT NULL DEFAULT '',
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  words_mastered JSONB NOT NULL DEFAULT '[]'::jsonb,
  words_reviewed JSONB NOT NULL DEFAULT '[]'::jsonb,
  quiz_questions_answered INTEGER NOT NULL DEFAULT 0,
  quiz_questions_correct INTEGER NOT NULL DEFAULT 0,
  flashcards_flipped INTEGER NOT NULL DEFAULT 0,
  mistakes_resolved INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed',
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_study_sessions_user_date
  ON public.study_sessions (user_id, date_string DESC);

CREATE INDEX IF NOT EXISTS idx_study_sessions_user_start_time
  ON public.study_sessions (user_id, start_time DESC);

DROP TRIGGER IF EXISTS set_study_sessions_updated_at ON public.study_sessions;
CREATE TRIGGER set_study_sessions_updated_at
  BEFORE UPDATE ON public.study_sessions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "study_sessions_select_own" ON public.study_sessions;
CREATE POLICY "study_sessions_select_own" ON public.study_sessions
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "study_sessions_insert_own" ON public.study_sessions;
CREATE POLICY "study_sessions_insert_own" ON public.study_sessions
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "study_sessions_update_own" ON public.study_sessions;
CREATE POLICY "study_sessions_update_own" ON public.study_sessions
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "study_sessions_delete_own" ON public.study_sessions;
CREATE POLICY "study_sessions_delete_own" ON public.study_sessions
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 4. public.active_sessions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.active_sessions (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id TEXT,
  is_active BOOLEAN NOT NULL DEFAULT false,
  payload JSONB,
  last_active_timestamp BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

DROP TRIGGER IF EXISTS set_active_sessions_updated_at ON public.active_sessions;
CREATE TRIGGER set_active_sessions_updated_at
  BEFORE UPDATE ON public.active_sessions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.active_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "active_sessions_select_own" ON public.active_sessions;
CREATE POLICY "active_sessions_select_own" ON public.active_sessions
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "active_sessions_insert_own" ON public.active_sessions;
CREATE POLICY "active_sessions_insert_own" ON public.active_sessions
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "active_sessions_update_own" ON public.active_sessions;
CREATE POLICY "active_sessions_update_own" ON public.active_sessions
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "active_sessions_delete_own" ON public.active_sessions;
CREATE POLICY "active_sessions_delete_own" ON public.active_sessions
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 5. public.challenge_60_progress
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.challenge_60_progress (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  active_day INTEGER NOT NULL DEFAULT 1,
  streak INTEGER NOT NULL DEFAULT 0,
  last_active_date TEXT,
  day_statuses JSONB NOT NULL DEFAULT '{}'::jsonb,
  writing_drafts JSONB NOT NULL DEFAULT '{}'::jsonb,
  writing_history JSONB NOT NULL DEFAULT '{}'::jsonb,
  speaking_drafts JSONB NOT NULL DEFAULT '{}'::jsonb,
  speaking_history JSONB NOT NULL DEFAULT '{}'::jsonb,
  mastered_vocab_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  client_updated_at BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

DROP TRIGGER IF EXISTS set_challenge_60_progress_updated_at ON public.challenge_60_progress;
CREATE TRIGGER set_challenge_60_progress_updated_at
  BEFORE UPDATE ON public.challenge_60_progress
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.challenge_60_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "challenge_60_progress_select_own" ON public.challenge_60_progress;
CREATE POLICY "challenge_60_progress_select_own" ON public.challenge_60_progress
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "challenge_60_progress_insert_own" ON public.challenge_60_progress;
CREATE POLICY "challenge_60_progress_insert_own" ON public.challenge_60_progress
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "challenge_60_progress_update_own" ON public.challenge_60_progress;
CREATE POLICY "challenge_60_progress_update_own" ON public.challenge_60_progress
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "challenge_60_progress_delete_own" ON public.challenge_60_progress;
CREATE POLICY "challenge_60_progress_delete_own" ON public.challenge_60_progress
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 6. public.workspace_todos
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workspace_todos (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  todo_id BIGINT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  done BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (user_id, todo_id)
);

DROP TRIGGER IF EXISTS set_workspace_todos_updated_at ON public.workspace_todos;
CREATE TRIGGER set_workspace_todos_updated_at
  BEFORE UPDATE ON public.workspace_todos
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.workspace_todos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "workspace_todos_select_own" ON public.workspace_todos;
CREATE POLICY "workspace_todos_select_own" ON public.workspace_todos
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "workspace_todos_insert_own" ON public.workspace_todos;
CREATE POLICY "workspace_todos_insert_own" ON public.workspace_todos
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "workspace_todos_update_own" ON public.workspace_todos;
CREATE POLICY "workspace_todos_update_own" ON public.workspace_todos
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "workspace_todos_delete_own" ON public.workspace_todos;
CREATE POLICY "workspace_todos_delete_own" ON public.workspace_todos
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 7. public.translation_progress
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.translation_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  article_id TEXT NOT NULL,
  category TEXT,
  level TEXT,
  status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (status IN ('not_started', 'in_progress', 'completed')),
  is_bookmarked BOOLEAN NOT NULL DEFAULT false,
  user_draft TEXT DEFAULT '',
  ai_feedback JSONB DEFAULT '{}'::jsonb,
  saved_chunks JSONB DEFAULT '[]'::jsonb,
  score NUMERIC,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, article_id)
);

DROP TRIGGER IF EXISTS set_translation_progress_updated_at ON public.translation_progress;
CREATE TRIGGER set_translation_progress_updated_at
  BEFORE UPDATE ON public.translation_progress
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.translation_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own translation_progress" ON public.translation_progress;
CREATE POLICY "Users manage own translation_progress" ON public.translation_progress
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 8. public.user_documents
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  doc_key TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT,
  content TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  is_bookmarked BOOLEAN NOT NULL DEFAULT false,
  is_read BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, doc_key)
);

DROP TRIGGER IF EXISTS set_user_documents_updated_at ON public.user_documents;
CREATE TRIGGER set_user_documents_updated_at
  BEFORE UPDATE ON public.user_documents
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.user_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own user_documents" ON public.user_documents;
CREATE POLICY "Users manage own user_documents" ON public.user_documents
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 9. public.workshop_submissions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workshop_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workshop_type TEXT NOT NULL,
  item_id TEXT NOT NULL,
  title TEXT,
  user_content TEXT DEFAULT '',
  payload JSONB DEFAULT '{}'::jsonb,
  ai_feedback JSONB DEFAULT '{}'::jsonb,
  score NUMERIC,
  is_bookmarked BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'in_progress',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workshop_submissions_user
  ON public.workshop_submissions (user_id, workshop_type);

DROP TRIGGER IF EXISTS set_workshop_submissions_updated_at ON public.workshop_submissions;
CREATE TRIGGER set_workshop_submissions_updated_at
  BEFORE UPDATE ON public.workshop_submissions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.workshop_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own workshop_submissions" ON public.workshop_submissions;
CREATE POLICY "Users manage own workshop_submissions" ON public.workshop_submissions
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 10. public.study_activity_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.study_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_date DATE NOT NULL DEFAULT CURRENT_DATE,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  reference_id TEXT,
  duration_seconds INTEGER DEFAULT 0,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_study_activity_logs_user_date
  ON public.study_activity_logs (user_id, activity_date);

ALTER TABLE public.study_activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own study_activity_logs" ON public.study_activity_logs;
CREATE POLICY "Users manage own study_activity_logs" ON public.study_activity_logs
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 11. public.correction_items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.correction_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_module TEXT,
  source_ref_id TEXT,
  error_type TEXT,
  original_text TEXT NOT NULL,
  corrected_text TEXT DEFAULT '',
  explanation TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'reviewed', 'resolved')),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_correction_items_user_status
  ON public.correction_items (user_id, status);

DROP TRIGGER IF EXISTS set_correction_items_updated_at ON public.correction_items;
CREATE TRIGGER set_correction_items_updated_at
  BEFORE UPDATE ON public.correction_items
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.correction_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own correction_items" ON public.correction_items;
CREATE POLICY "Users manage own correction_items" ON public.correction_items
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 12. public.archive_record_cards
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.archive_record_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_key TEXT NOT NULL,
  front_text TEXT NOT NULL,
  back_text TEXT NOT NULL,
  source_module TEXT,
  tags JSONB DEFAULT '[]'::jsonb,
  srs_level INTEGER NOT NULL DEFAULT 0,
  ease_factor NUMERIC NOT NULL DEFAULT 2.5,
  interval_days INTEGER NOT NULL DEFAULT 0,
  next_review_at TIMESTAMPTZ DEFAULT now(),
  review_count INTEGER NOT NULL DEFAULT 0,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, card_key)
);

CREATE INDEX IF NOT EXISTS idx_archive_record_cards_user_review
  ON public.archive_record_cards (user_id, next_review_at);

DROP TRIGGER IF EXISTS set_archive_record_cards_updated_at ON public.archive_record_cards;
CREATE TRIGGER set_archive_record_cards_updated_at
  BEFORE UPDATE ON public.archive_record_cards
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.archive_record_cards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own archive_record_cards" ON public.archive_record_cards;
CREATE POLICY "Users manage own archive_record_cards" ON public.archive_record_cards
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 13. public.editorial_ai_messages
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.editorial_ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL DEFAULT 'default',
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  context_module TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_editorial_ai_messages_user_session
  ON public.editorial_ai_messages (user_id, session_id, created_at);

ALTER TABLE public.editorial_ai_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own editorial_ai_messages" ON public.editorial_ai_messages;
CREATE POLICY "Users manage own editorial_ai_messages" ON public.editorial_ai_messages
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 14. Storage Buckets & Policies
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('public-editorial-assets', 'public-editorial-assets', true, 10485760, ARRAY['image/jpeg','image/png','image/webp','image/avif','image/svg+xml']),
  ('course-pdfs', 'course-pdfs', true, 52428800, ARRAY['application/pdf']),
  ('user-uploads', 'user-uploads', false, 10485760, ARRAY['image/jpeg','image/png','image/webp','audio/mpeg','audio/wav','audio/webm'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "storage_public_editorial_read" ON storage.objects;
CREATE POLICY "storage_public_editorial_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = ANY (ARRAY['public-editorial-assets'::text, 'course-pdfs'::text]));

DROP POLICY IF EXISTS "storage_admin_editorial_write" ON storage.objects;
CREATE POLICY "storage_admin_editorial_write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = ANY (ARRAY['public-editorial-assets'::text, 'course-pdfs'::text]) AND (SELECT public.is_admin()));

DROP POLICY IF EXISTS "storage_admin_editorial_update" ON storage.objects;
CREATE POLICY "storage_admin_editorial_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = ANY (ARRAY['public-editorial-assets'::text, 'course-pdfs'::text]) AND (SELECT public.is_admin()))
  WITH CHECK (bucket_id = ANY (ARRAY['public-editorial-assets'::text, 'course-pdfs'::text]) AND (SELECT public.is_admin()));

DROP POLICY IF EXISTS "storage_admin_editorial_delete" ON storage.objects;
CREATE POLICY "storage_admin_editorial_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = ANY (ARRAY['public-editorial-assets'::text, 'course-pdfs'::text]) AND (SELECT public.is_admin()));

DROP POLICY IF EXISTS "storage_user_uploads_own" ON storage.objects;
CREATE POLICY "storage_user_uploads_own" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'user-uploads' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
  WITH CHECK (bucket_id = 'user-uploads' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

-- ----------------------------------------------------------------------------
-- 15. public.gmail_connections (Google OAuth 2.0 encrypted refresh token store)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gmail_connections (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  google_email TEXT NOT NULL,
  encrypted_refresh_token TEXT NOT NULL,
  granted_scopes TEXT[] NOT NULL DEFAULT '{}'::text[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.gmail_connections IS 'Gmail OAuth connection per user. encrypted_refresh_token is AES-256-GCM ciphertext; the key exists only in server env GMAIL_TOKEN_ENCRYPTION_KEY.';

ALTER TABLE public.gmail_connections ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.gmail_connections FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gmail_connections TO authenticated;

DROP POLICY IF EXISTS "gmail_connections_select_own" ON public.gmail_connections;
CREATE POLICY "gmail_connections_select_own" ON public.gmail_connections
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "gmail_connections_insert_own" ON public.gmail_connections;
CREATE POLICY "gmail_connections_insert_own" ON public.gmail_connections
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "gmail_connections_update_own" ON public.gmail_connections;
CREATE POLICY "gmail_connections_update_own" ON public.gmail_connections
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "gmail_connections_delete_own" ON public.gmail_connections;
CREATE POLICY "gmail_connections_delete_own" ON public.gmail_connections
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);
