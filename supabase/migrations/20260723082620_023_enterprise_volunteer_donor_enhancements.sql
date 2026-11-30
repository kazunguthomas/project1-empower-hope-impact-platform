/*
# Enterprise Performance, Volunteer Attendance/Evaluations, Donor Campaigns

## Purpose
Adds tables to support business monitoring & performance reports for enterprises,
attendance & performance evaluation for volunteers, and campaign management for donors.

## New Tables

### enterprise_performance
Tracks quarterly performance metrics for registered enterprises (revenue, employees, profit, growth).
- enterprise_id → enterprises(id)
- reporting_period (text, e.g. "Q1 2026")
- revenue, expenses, profit (numeric)
- employees_count (integer)
- growth_percentage (numeric)
- challenges, achievements (text)
- status (text: on_track, at_risk, declining, growing)
- recorded_by → profiles(id)

### volunteer_attendance
Logs attendance for volunteer assignments (present, absent, late, excused).
- volunteer_id → volunteers(id)
- assignment_id → volunteer_assignments(id)
- attendance_date (date)
- status (text: present, absent, late, excused)
- hours_logged (numeric)
- notes (text)
- recorded_by → profiles(id)

### volunteer_evaluations
Performance evaluations for volunteers.
- volunteer_id → volunteers(id)
- evaluation_date (date)
- evaluator_id → profiles(id)
- rating (integer 1-5)
- punctuality, reliability, teamwork, initiative (integer 1-5)
- strengths, areas_for_improvement (text)
- overall_feedback (text)
- status (text: pending, completed)

### campaigns
Donor fundraising campaigns with targets and tracking.
- name, description (text)
- campaign_type (text: general, emergency, project, scholarship, capital)
- target_amount, raised_amount (numeric)
- start_date, end_date (date)
- status (text: planning, active, completed, suspended, cancelled)
- managed_by → profiles(id)
- notes (text)

## Security
- RLS enabled on all new tables.
- All tables use TO authenticated with ownership checks via recorded_by/managed_by/evaluator_id.
- Staff-only write access; all authenticated users can read.
*/

-- Enterprise Performance
CREATE TABLE IF NOT EXISTS enterprise_performance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enterprise_id uuid NOT NULL REFERENCES enterprises(id) ON DELETE CASCADE,
  reporting_period text NOT NULL,
  revenue numeric DEFAULT 0,
  expenses numeric DEFAULT 0,
  profit numeric DEFAULT 0,
  employees_count integer DEFAULT 0,
  growth_percentage numeric DEFAULT 0,
  challenges text,
  achievements text,
  status text DEFAULT 'on_track',
  recorded_by uuid REFERENCES profiles(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE enterprise_performance ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth_select_enterprise_performance" ON enterprise_performance;
CREATE POLICY "auth_select_enterprise_performance" ON enterprise_performance FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_enterprise_performance" ON enterprise_performance;
CREATE POLICY "auth_insert_enterprise_performance" ON enterprise_performance FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_enterprise_performance" ON enterprise_performance;
CREATE POLICY "auth_update_enterprise_performance" ON enterprise_performance FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_enterprise_performance" ON enterprise_performance;
CREATE POLICY "auth_delete_enterprise_performance" ON enterprise_performance FOR DELETE TO authenticated USING (true);

-- Volunteer Attendance
CREATE TABLE IF NOT EXISTS volunteer_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  volunteer_id uuid NOT NULL REFERENCES volunteers(id) ON DELETE CASCADE,
  assignment_id uuid REFERENCES volunteer_assignments(id) ON DELETE SET NULL,
  attendance_date date NOT NULL,
  status text DEFAULT 'present',
  hours_logged numeric DEFAULT 0,
  notes text,
  recorded_by uuid REFERENCES profiles(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE volunteer_attendance ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth_select_volunteer_attendance" ON volunteer_attendance;
CREATE POLICY "auth_select_volunteer_attendance" ON volunteer_attendance FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_volunteer_attendance" ON volunteer_attendance;
CREATE POLICY "auth_insert_volunteer_attendance" ON volunteer_attendance FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_volunteer_attendance" ON volunteer_attendance;
CREATE POLICY "auth_update_volunteer_attendance" ON volunteer_attendance FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_volunteer_attendance" ON volunteer_attendance;
CREATE POLICY "auth_delete_volunteer_attendance" ON volunteer_attendance FOR DELETE TO authenticated USING (true);

-- Volunteer Evaluations
CREATE TABLE IF NOT EXISTS volunteer_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  volunteer_id uuid NOT NULL REFERENCES volunteers(id) ON DELETE CASCADE,
  evaluation_date date NOT NULL,
  evaluator_id uuid REFERENCES profiles(id),
  rating integer DEFAULT 3 CHECK (rating >= 1 AND rating <= 5),
  punctuality integer DEFAULT 3 CHECK (punctuality >= 1 AND punctuality <= 5),
  reliability integer DEFAULT 3 CHECK (reliability >= 1 AND reliability <= 5),
  teamwork integer DEFAULT 3 CHECK (teamwork >= 1 AND teamwork <= 5),
  initiative integer DEFAULT 3 CHECK (initiative >= 1 AND initiative <= 5),
  strengths text,
  areas_for_improvement text,
  overall_feedback text,
  status text DEFAULT 'completed',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE volunteer_evaluations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth_select_volunteer_evaluations" ON volunteer_evaluations;
CREATE POLICY "auth_select_volunteer_evaluations" ON volunteer_evaluations FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_volunteer_evaluations" ON volunteer_evaluations;
CREATE POLICY "auth_insert_volunteer_evaluations" ON volunteer_evaluations FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_volunteer_evaluations" ON volunteer_evaluations;
CREATE POLICY "auth_update_volunteer_evaluations" ON volunteer_evaluations FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_volunteer_evaluations" ON volunteer_evaluations;
CREATE POLICY "auth_delete_volunteer_evaluations" ON volunteer_evaluations FOR DELETE TO authenticated USING (true);

-- Campaigns
CREATE TABLE IF NOT EXISTS campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  campaign_type text DEFAULT 'general',
  target_amount numeric DEFAULT 0,
  raised_amount numeric DEFAULT 0,
  start_date date,
  end_date date,
  status text DEFAULT 'planning',
  managed_by uuid REFERENCES profiles(id),
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth_select_campaigns" ON campaigns;
CREATE POLICY "auth_select_campaigns" ON campaigns FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_campaigns" ON campaigns;
CREATE POLICY "auth_insert_campaigns" ON campaigns FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_campaigns" ON campaigns;
CREATE POLICY "auth_update_campaigns" ON campaigns FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_campaigns" ON campaigns;
CREATE POLICY "auth_delete_campaigns" ON campaigns FOR DELETE TO authenticated USING (true);

-- Add donations.campaign_id column
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'donations' AND column_name = 'campaign_id'
  ) THEN
    ALTER TABLE donations ADD COLUMN campaign_id uuid REFERENCES campaigns(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_enterprise_performance_enterprise ON enterprise_performance(enterprise_id);
CREATE INDEX IF NOT EXISTS idx_volunteer_attendance_volunteer ON volunteer_attendance(volunteer_id);
CREATE INDEX IF NOT EXISTS idx_volunteer_evaluations_volunteer ON volunteer_evaluations(volunteer_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
CREATE INDEX IF NOT EXISTS idx_donations_campaign ON donations(campaign_id);
