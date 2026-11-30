/*
# Create reports table for decision-making

## Overview
Creates a comprehensive reports table for staff to submit various types of
reports (program, financial, impact, incident, monthly, quarterly, annual,
beneficiary, donor) for review by executives/admins to support decision-making.

## New Table: reports
- id (uuid PK)
- title (text, required)
- report_type (text, required) — program|financial|impact|incident|monthly|quarterly|annual|beneficiary|donor|other
- status (text, default 'draft') — draft|submitted|under_review|approved|rejected|archived
- priority (text, default 'medium') — low|medium|high|critical
- program_id (uuid FK → programs.id, nullable)
- reporting_period_start (date, nullable)
- reporting_period_end (date, nullable)
- summary (text, nullable)
- body (text, nullable)
- key_findings (text, nullable)
- recommendations (text, nullable)
- budget_implications (text, nullable)
- attachments_url (text, nullable)
- submitted_by (uuid FK → profiles.id, required)
- reviewed_by (uuid FK → profiles.id, nullable)
- review_notes (text, nullable)
- reviewed_at (timestamptz, nullable)
- submitted_at (timestamptz, nullable)
- due_date (date, nullable)
- created_at (timestamptz, default now())
- updated_at (timestamptz, default now())

## Security
- RLS enabled
- SELECT: all authenticated users can read
- INSERT: owner only (submitted_by defaults to auth.uid())
- UPDATE: owner OR super_admin/executive
- DELETE: super_admin/executive only
*/
CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  report_type text NOT NULL DEFAULT 'other',
  status text NOT NULL DEFAULT 'draft',
  priority text NOT NULL DEFAULT 'medium',
  program_id uuid REFERENCES programs(id) ON DELETE SET NULL,
  reporting_period_start date,
  reporting_period_end date,
  summary text,
  body text,
  key_findings text,
  recommendations text,
  budget_implications text,
  attachments_url text,
  submitted_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  review_notes text,
  reviewed_at timestamptz,
  submitted_at timestamptz,
  due_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_reports" ON reports;
CREATE POLICY "select_reports"
  ON reports FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_reports" ON reports;
CREATE POLICY "insert_reports"
  ON reports FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = submitted_by);

DROP POLICY IF EXISTS "update_reports" ON reports;
CREATE POLICY "update_reports"
  ON reports FOR UPDATE TO authenticated
  USING (
    auth.uid() = submitted_by
    OR EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'executive'))
  )
  WITH CHECK (
    auth.uid() = submitted_by
    OR EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'executive'))
  );

DROP POLICY IF EXISTS "delete_reports" ON reports;
CREATE POLICY "delete_reports"
  ON reports FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'executive'))
  );

CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_type ON reports(report_type);
CREATE INDEX IF NOT EXISTS idx_reports_submitted_by ON reports(submitted_by);
CREATE INDEX IF NOT EXISTS idx_reports_program_id ON reports(program_id);
CREATE INDEX IF NOT EXISTS idx_reports_due_date ON reports(due_date);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at DESC);
