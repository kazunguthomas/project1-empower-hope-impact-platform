/*
# Staff Assignments and Reports

## Purpose
Every department (program, community, finance, administration) needs staff members 
who can be assigned duties and submit reports. This creates:
1. `staff_assignments` - duties/tasks assigned to staff by department managers
2. `staff_reports` - reports submitted by staff about their assigned duties

## Security
- RLS enabled on both tables
- Staff can read assignments assigned to them
- Department managers + executives can create/review assignments and reports
- Staff can submit reports for their own assignments
*/

CREATE TABLE IF NOT EXISTS staff_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  department text NOT NULL DEFAULT 'program',
  assigned_to uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  due_date date,
  completed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE staff_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_assignments" ON staff_assignments;
CREATE POLICY "select_own_assignments" ON staff_assignments FOR SELECT
  TO authenticated USING (
    auth.uid() = assigned_to OR 
    auth.uid() = assigned_by OR
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'executive'))
  );

DROP POLICY IF EXISTS "insert_assignments" ON staff_assignments;
CREATE POLICY "insert_assignments" ON staff_assignments FOR INSERT
  TO authenticated WITH CHECK (
    auth.uid() = assigned_by OR
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'executive', 'program_manager', 'community_manager', 'finance_manager', 'admin_manager'))
  );

DROP POLICY IF EXISTS "update_assignments" ON staff_assignments;
CREATE POLICY "update_assignments" ON staff_assignments FOR UPDATE
  TO authenticated USING (
    auth.uid() = assigned_to OR 
    auth.uid() = assigned_by OR
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'executive'))
  ) WITH CHECK (
    auth.uid() = assigned_to OR 
    auth.uid() = assigned_by OR
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'executive'))
  );

DROP POLICY IF EXISTS "delete_assignments" ON staff_assignments;
CREATE POLICY "delete_assignments" ON staff_assignments FOR DELETE
  TO authenticated USING (
    auth.uid() = assigned_by OR
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'executive'))
  );

CREATE TABLE IF NOT EXISTS staff_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES staff_assignments(id) ON DELETE CASCADE,
  submitted_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  report_content text NOT NULL,
  report_type text NOT NULL DEFAULT 'daily' CHECK (report_type IN ('daily', 'weekly', 'monthly', 'completion', 'incident')),
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('draft', 'submitted', 'reviewed', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  manager_feedback text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE staff_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_staff_reports" ON staff_reports;
CREATE POLICY "select_staff_reports" ON staff_reports FOR SELECT
  TO authenticated USING (
    auth.uid() = submitted_by OR
    EXISTS (
      SELECT 1 FROM staff_assignments sa
      WHERE sa.id = staff_reports.assignment_id AND sa.assigned_by = auth.uid()
    ) OR
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'executive'))
  );

DROP POLICY IF EXISTS "insert_staff_reports" ON staff_reports;
CREATE POLICY "insert_staff_reports" ON staff_reports FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = submitted_by);

DROP POLICY IF EXISTS "update_staff_reports" ON staff_reports;
CREATE POLICY "update_staff_reports" ON staff_reports FOR UPDATE
  TO authenticated USING (
    auth.uid() = submitted_by OR
    EXISTS (
      SELECT 1 FROM staff_assignments sa
      WHERE sa.id = staff_reports.assignment_id AND sa.assigned_by = auth.uid()
    ) OR
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'executive'))
  ) WITH CHECK (true);

DROP POLICY IF EXISTS "delete_staff_reports" ON staff_reports;
CREATE POLICY "delete_staff_reports" ON staff_reports FOR DELETE
  TO authenticated USING (
    auth.uid() = submitted_by OR
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'executive'))
  );

-- Triggers for updated_at
CREATE OR REPLACE FUNCTION update_staff_assignments_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS staff_assignments_updated_at ON staff_assignments;
CREATE TRIGGER staff_assignments_updated_at BEFORE UPDATE ON staff_assignments
  FOR EACH ROW EXECUTE FUNCTION update_staff_assignments_updated_at();

CREATE OR REPLACE FUNCTION update_staff_reports_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS staff_reports_updated_at ON staff_reports;
CREATE TRIGGER staff_reports_updated_at BEFORE UPDATE ON staff_reports
  FOR EACH ROW EXECUTE FUNCTION update_staff_reports_updated_at();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_staff_assignments_assigned_to ON staff_assignments(assigned_to);
CREATE INDEX IF NOT EXISTS idx_staff_assignments_department ON staff_assignments(department);
CREATE INDEX IF NOT EXISTS idx_staff_assignments_status ON staff_assignments(status);
CREATE INDEX IF NOT EXISTS idx_staff_reports_assignment_id ON staff_reports(assignment_id);
CREATE INDEX IF NOT EXISTS idx_staff_reports_submitted_by ON staff_reports(submitted_by);
CREATE INDEX IF NOT EXISTS idx_staff_reports_status ON staff_reports(status);
