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
