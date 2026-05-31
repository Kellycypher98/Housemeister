-- Create the cleaning_settings table for your HouseMeister app
-- Run this in your Supabase dashboard: SQL Editor

CREATE TABLE IF NOT EXISTS cleaning_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  names TEXT NOT NULL,
  start_date DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE cleaning_settings ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations on the table
CREATE POLICY "Allow all operations on cleaning_settings" ON cleaning_settings
  FOR ALL USING (true) WITH CHECK (true);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_cleaning_settings_updated_at ON cleaning_settings(updated_at DESC);

-- Optional: Insert default settings if table is empty
INSERT INTO cleaning_settings (names, start_date)
SELECT
  '["Alex", "Jordan", "Sam", "Riley", "Morgan"]'::jsonb::text,
  CURRENT_DATE
WHERE NOT EXISTS (SELECT 1 FROM cleaning_settings LIMIT 1);

-- ============================================================
-- WhatsApp Notifications — run these AFTER the table exists
-- ============================================================

-- 1. Add phones column (stores a JSON object: { "Name": "+44..." })
ALTER TABLE cleaning_settings
  ADD COLUMN IF NOT EXISTS phones TEXT NOT NULL DEFAULT '{}';

-- ============================================================
-- 2. Weekly WhatsApp cron (runs every Monday at 08:00 UTC)
--    Requires: pg_cron + pg_net extensions (enable in Supabase
--    Dashboard → Database → Extensions)
--
--    Replace <YOUR_PROJECT_REF> and <YOUR_SERVICE_ROLE_KEY>
--    before running.
-- ============================================================

-- Enable required extensions (run once, needs superuser)
-- CREATE EXTENSION IF NOT EXISTS pg_cron;
-- CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule the edge function every Monday at 08:00 UTC
-- SELECT cron.schedule(
--   'weekly-whatsapp-roster',
--   '0 8 * * 1',
--   $$
--     SELECT net.http_post(
--       url := 'https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/notify-roster',
--       headers := jsonb_build_object(
--         'Content-Type', 'application/json',
--         'Authorization', 'Bearer <YOUR_SERVICE_ROLE_KEY>'
--       ),
--       body := '{}'::jsonb
--     );
--   $$
-- );

-- To check scheduled jobs:
-- SELECT * FROM cron.job;

-- To remove the job later:
-- SELECT cron.unschedule('weekly-whatsapp-roster');
