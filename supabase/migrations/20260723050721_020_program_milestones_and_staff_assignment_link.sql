/*
# Program Milestones & Staff Assignment Link

## Purpose
Adds program milestone management and links staff assignments to programs,
completing the Program Management module (planning → completion).

## New Tables
- `program_milestones`
  - `id` (uuid PK)
  - `program_id` (uuid FK → programs, NOT NULL)
  - `title` (text, NOT NULL)
  - `description` (text, nullable)
  - `target_date` (date, nullable)
  - `achieved_date` (date, nullable)
  - `status` (text, NOT NULL, default 'pending') — pending | in_progress | achieved | missed
  - `progress_percentage` (numeric, default 0)
  - `created_by` (uuid, nullable, references auth.users)
  - `created_at` / `updated_at` (timestamptz)

## Modified Tables
- `staff_assignments` — adds nullable `program_id` column (uuid FK → programs)
  so assignments can be linked to a specific program.

## Security
- RLS enabled on `program_milestones`.
- CRUD policies for `authenticated` users (app has sign-in).
- No data loss: only additive changes (new table + new nullable column).
*/

-- 1. program_milestones table
CREATE TABLE IF NOT EXISTS program_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  target_date date,
  achieved_date date,
  status text NOT NULL DEFAULT 'pending',
  progress_percentage numeric NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE program_milestones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_program_milestones" ON program_milestones;
CREATE POLICY "select_program_milestones" ON program_milestones FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_program_milestones" ON program_milestones;
CREATE POLICY "insert_program_milestones" ON program_milestones FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "update_program_milestones" ON program_milestones;
CREATE POLICY "update_program_milestones" ON program_milestones FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "delete_program_milestones" ON program_milestones;
CREATE POLICY "delete_program_milestones" ON program_milestones FOR DELETE
  TO authenticated USING (true);

-- 2. Add program_id to staff_assignments (nullable, additive)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'staff_assignments' AND column_name = 'program_id'
  ) THEN
    ALTER TABLE staff_assignments
      ADD COLUMN program_id uuid REFERENCES programs(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_program_milestones_program_id ON program_milestones(program_id);
CREATE INDEX IF NOT EXISTS idx_staff_assignments_program_id ON staff_assignments(program_id);
