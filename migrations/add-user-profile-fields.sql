-- Migration: Add user profile fields to users table
-- Run this in Supabase SQL Editor

-- Add user profile columns to users table
ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS age INTEGER,
ADD COLUMN IF NOT EXISTS availability INTEGER CHECK (availability >= 1 AND availability <= 7),
ADD COLUMN IF NOT EXISTS level TEXT CHECK (level IN ('beginner', 'intermediate', 'advanced')),
ADD COLUMN IF NOT EXISTS preferences JSONB DEFAULT '{}'::jsonb;

-- Add comments for documentation
COMMENT ON COLUMN public.users.age IS 'User age in years';
COMMENT ON COLUMN public.users.availability IS 'Days per week user can dedicate to goals (1-7)';
COMMENT ON COLUMN public.users.level IS 'User experience level: beginner, intermediate, or advanced';
COMMENT ON COLUMN public.users.preferences IS 'User preferences stored as JSON (e.g., preferred times, notification settings, etc.)';

-- Create index on level for faster queries
CREATE INDEX IF NOT EXISTS idx_users_level ON public.users(level);

-- Update RLS policies to allow users to update their own profile fields
-- (These should already exist, but ensuring they're in place)
DROP POLICY IF EXISTS "Users can update own profile" ON public.users;
CREATE POLICY "Users can update own profile"
  ON public.users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

