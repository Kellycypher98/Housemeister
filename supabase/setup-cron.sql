-- Run this once in the Supabase dashboard → SQL Editor
-- It sets up two cron jobs:
--   1. Send the weekly WhatsApp roster every Monday at 08:00 UTC
--   2. Ping the DB every 4 days so it never hits the 7-day sleep limit

-- Enable required extensions
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ─── Job 1: Weekly WhatsApp notification (Monday 08:00 UTC) ───────────────────
select cron.schedule(
  'housemeister-weekly-whatsapp',
  '0 8 * * 1',  -- every Monday at 08:00 UTC
  $$
    select net.http_post(
      url     := 'https://rplllpxebmerdkeloqqd.supabase.co/functions/v1/notify-roster',
      headers := '{"Content-Type":"application/json","Authorization":"Bearer sb_publishable_v0hG1mUIjG8BB3bUoigA9w_qO2uEk3E"}'::jsonb,
      body    := '{}'::jsonb
    );
  $$
);

-- ─── Job 2: Keepalive ping every 4 days (prevents free-tier DB sleep) ─────────
select cron.schedule(
  'housemeister-keepalive',
  '0 6 */4 * *',  -- every 4 days at 06:00 UTC
  $$
    select net.http_post(
      url     := 'https://rplllpxebmerdkeloqqd.supabase.co/functions/v1/keepalive',
      headers := '{"Content-Type":"application/json","Authorization":"Bearer sb_publishable_v0hG1mUIjG8BB3bUoigA9w_qO2uEk3E"}'::jsonb,
      body    := '{}'::jsonb
    );
  $$
);

-- ─── Verify jobs were created ─────────────────────────────────────────────────
select jobname, schedule, active from cron.job order by jobname;
