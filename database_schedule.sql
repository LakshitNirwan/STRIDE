-- STRIDE My Schedule persistence
-- server.js also creates this table automatically on startup.
CREATE TABLE IF NOT EXISTS public.schedule_entries (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_schedule_entries_user_id ON public.schedule_entries(user_id);
