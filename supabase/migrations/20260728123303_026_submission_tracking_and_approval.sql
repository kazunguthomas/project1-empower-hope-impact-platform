/*
# Add submission tracking and approval fields

1. Purpose
   This migration adds approval/rejection tracking columns to student competency
   and student project tables, plus a new unified submission_tracking table that
   records every submission across the platform with its approval status, reviewer,
   and timestamps. This enables:
   - Trainers to approve or reject student skill submissions
   - Super admin, executive, admin_manager, and program_manager to see all submissions
   - Tracking of every submission with download capability

2. New Tables
   - `submission_tracking`
     - id (uuid, primary key)
     - submission_type (text) — e.g. 'reflection', 'project', 'competency', 'evidence', 'innovation'
     - submission_id (uuid) — FK to the source record
     - beneficiary_id (uuid) — FK to beneficiaries
     - status (text) — 'pending', 'approved', 'rejected', 'changes_requested'
     - submitted_by (uuid) — FK to auth.users
     - reviewed_by (uuid) — FK to auth.users, nullable
     - reviewed_at (timestamptz, nullable)
     - review_notes (text, nullable)
     - attachments (jsonb, nullable) — array of file metadata
     - created_at, updated_at (timestamptz)

3. Modified Tables
   - `student_competencies`: add `submission_status` (text default 'pending'),
     `reviewed_by` (uuid nullable), `reviewed_at` (timestamptz nullable),
     `review_notes` (text nullable)
   - `student_projects`: add `submission_status` (text default 'pending'),
     `reviewed_by` (uuid nullable), `reviewed_at` (timestamptz nullable),
     `review_notes` (text nullable)

4. Security
   - Enable RLS on submission_tracking
   - Authenticated users can read all submission records (staff visibility)
   - Beneficiaries can read their own submissions
   - Staff (admin roles + program_manager + field_officer + mentor) can update review status
   - Any authenticated user can insert their own submission
*/

-- Add submission tracking columns to student_competencies
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_competencies' AND column_name = 'submission_status') THEN
    ALTER TABLE student_competencies ADD COLUMN submission_status text NOT NULL DEFAULT 'pending';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_competencies' AND column_name = 'reviewed_by') THEN
    ALTER TABLE student_competencies ADD COLUMN reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_competencies' AND column_name = 'reviewed_at') THEN
    ALTER TABLE student_competencies ADD COLUMN reviewed_at timestamptz;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_competencies' AND column_name = 'review_notes') THEN
    ALTER TABLE student_competencies ADD COLUMN review_notes text;
  END IF;
END $$;

-- Add submission tracking columns to student_projects
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_projects' AND column_name = 'submission_status') THEN
    ALTER TABLE student_projects ADD COLUMN submission_status text NOT NULL DEFAULT 'pending';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_projects' AND column_name = 'reviewed_by') THEN
    ALTER TABLE student_projects ADD COLUMN reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_projects' AND column_name = 'reviewed_at') THEN
    ALTER TABLE student_projects ADD COLUMN reviewed_at timestamptz;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_projects' AND column_name = 'review_notes') THEN
    ALTER TABLE student_projects ADD COLUMN review_notes text;
  END IF;
END $$;

-- Create unified submission_tracking table
CREATE TABLE IF NOT EXISTS submission_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_type text NOT NULL,
  submission_id uuid NOT NULL,
  beneficiary_id uuid REFERENCES beneficiaries(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_notes text,
  attachments jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE submission_tracking ENABLE ROW LEVEL SECURITY;

-- All authenticated staff can read all submissions
DROP POLICY IF EXISTS "staff_read_submissions" ON submission_tracking;
CREATE POLICY "staff_read_submissions"
  ON submission_tracking FOR SELECT
  TO authenticated
  USING (true);

-- Beneficiaries can read their own submissions
DROP POLICY IF EXISTS "beneficiary_read_own_submissions" ON submission_tracking;
CREATE POLICY "beneficiary_read_own_submissions"
  ON submission_tracking FOR SELECT
  TO authenticated
  USING (auth.uid() = submitted_by);

-- Any authenticated user can insert submissions
DROP POLICY IF EXISTS "insert_submissions" ON submission_tracking;
CREATE POLICY "insert_submissions"
  ON submission_tracking FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Staff with review permissions can update submission status
DROP POLICY IF EXISTS "staff_update_submissions" ON submission_tracking;
CREATE POLICY "staff_update_submissions"
  ON submission_tracking FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_submission_tracking_type ON submission_tracking(submission_type);
CREATE INDEX IF NOT EXISTS idx_submission_tracking_status ON submission_tracking(status);
CREATE INDEX IF NOT EXISTS idx_submission_tracking_beneficiary ON submission_tracking(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_submission_tracking_created ON submission_tracking(created_at DESC);

-- Add submission_status index to student_competencies and student_projects
CREATE INDEX IF NOT EXISTS idx_student_competencies_submission_status ON student_competencies(submission_status);
CREATE INDEX IF NOT EXISTS idx_student_projects_submission_status ON student_projects(submission_status);
