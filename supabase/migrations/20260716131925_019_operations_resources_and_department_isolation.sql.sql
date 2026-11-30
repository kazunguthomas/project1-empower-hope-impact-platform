/*
# Operations Department: Resource Allocation + Department Isolation

## Purpose
1. Create `resource_allocations` table — each department requests/allocates resources (budget, equipment, personnel, facilities, materials).
2. Create `department_activities` table — per-department activity log.
3. Update RLS on `staff_assignments` and `staff_reports` to be department-scoped: users only see data within their own department. `super_admin` and `executive` see all.

## New Tables

### resource_allocations
- id, department, resource_name, resource_type (budget/equipment/personnel/facility/material),
  quantity, unit, unit_cost, total_cost, requested_by, approved_by, status (pending/approved/denied/allocated),
  priority, needed_by_date, notes, created_at, updated_at

### department_activities
- id, department, activity_type, description, performed_by, metadata (jsonb), created_at

## Security
- RLS on both new tables: users see only their department's rows; super_admin/executive see all.
- Updated staff_assignments/staff_reports RLS to be department-scoped.
*/

-- ============================================================
-- resource_allocations
-- ============================================================
CREATE TABLE IF NOT EXISTS resource_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department text NOT NULL,
  resource_name text NOT NULL,
  resource_type text NOT NULL DEFAULT 'material' CHECK (resource_type IN ('budget', 'equipment', 'personnel', 'facility', 'material')),
  quantity numeric NOT NULL DEFAULT 1,
  unit text DEFAULT 'units',
  unit_cost numeric DEFAULT 0,
  total_cost numeric DEFAULT 0,
  requested_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL,
  approved_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'denied', 'allocated')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  needed_by_date date,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE resource_allocations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_dept_resources" ON resource_allocations;
CREATE POLICY "select_dept_resources" ON resource_allocations FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND (p.role IN ('super_admin', 'executive') OR p.department = resource_allocations.department))
  );

DROP POLICY IF EXISTS "insert_dept_resources" ON resource_allocations;
CREATE POLICY "insert_dept_resources" ON resource_allocations FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.department = resource_allocations.department)
  );

DROP POLICY IF EXISTS "update_dept_resources" ON resource_allocations;
CREATE POLICY "update_dept_resources" ON resource_allocations FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND (p.role IN ('super_admin', 'executive') OR p.department = resource_allocations.department))
  ) WITH CHECK (true);

DROP POLICY IF EXISTS "delete_dept_resources" ON resource_allocations;
CREATE POLICY "delete_dept_resources" ON resource_allocations FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'executive'))
  );

-- ============================================================
-- department_activities
-- ============================================================
CREATE TABLE IF NOT EXISTS department_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department text NOT NULL,
  activity_type text NOT NULL DEFAULT 'general',
  description text NOT NULL,
  performed_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE department_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_dept_activities" ON department_activities;
CREATE POLICY "select_dept_activities" ON department_activities FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND (p.role IN ('super_admin', 'executive') OR p.department = department_activities.department))
  );

DROP POLICY IF EXISTS "insert_dept_activities" ON department_activities;
CREATE POLICY "insert_dept_activities" ON department_activities FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.department = department_activities.department)
  );

DROP POLICY IF EXISTS "delete_dept_activities" ON department_activities;
CREATE POLICY "delete_dept_activities" ON department_activities FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'executive'))
  );

-- ============================================================
-- Update staff_assignments RLS to be department-scoped
-- ============================================================
DROP POLICY IF EXISTS "select_own_assignments" ON staff_assignments;
CREATE POLICY "select_own_assignments" ON staff_assignments FOR SELECT
  TO authenticated USING (
    auth.uid() = assigned_to OR
    auth.uid() = assigned_by OR
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND (p.role IN ('super_admin', 'executive') OR p.department = staff_assignments.department))
  );

DROP POLICY IF EXISTS "insert_assignments" ON staff_assignments;
CREATE POLICY "insert_assignments" ON staff_assignments FOR INSERT
  TO authenticated WITH CHECK (
    auth.uid() = assigned_by OR
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'executive', 'program_manager', 'community_manager', 'finance_manager', 'admin_manager', 'operations_manager'))
  );

DROP POLICY IF EXISTS "update_assignments" ON staff_assignments;
CREATE POLICY "update_assignments" ON staff_assignments FOR UPDATE
  TO authenticated USING (
    auth.uid() = assigned_to OR
    auth.uid() = assigned_by OR
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND (p.role IN ('super_admin', 'executive') OR p.department = staff_assignments.department))
  ) WITH CHECK (true);

DROP POLICY IF EXISTS "delete_assignments" ON staff_assignments;
CREATE POLICY "delete_assignments" ON staff_assignments FOR DELETE
  TO authenticated USING (
    auth.uid() = assigned_by OR
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'executive'))
  );

-- ============================================================
-- Update staff_reports RLS to be department-scoped
-- ============================================================
DROP POLICY IF EXISTS "select_staff_reports" ON staff_reports;
CREATE POLICY "select_staff_reports" ON staff_reports FOR SELECT
  TO authenticated USING (
    auth.uid() = submitted_by OR
    EXISTS (
      SELECT 1 FROM staff_assignments sa
      JOIN profiles p ON p.id = sa.assigned_by
      WHERE sa.id = staff_reports.assignment_id AND p.id = auth.uid()
    ) OR
    EXISTS (
      SELECT 1 FROM staff_assignments sa
      JOIN profiles p ON p.id = auth.uid()
      WHERE sa.id = staff_reports.assignment_id AND (p.role IN ('super_admin', 'executive') OR p.department = sa.department)
    )
  );

DROP POLICY IF EXISTS "update_staff_reports" ON staff_reports;
CREATE POLICY "update_staff_reports" ON staff_reports FOR UPDATE
  TO authenticated USING (
    auth.uid() = submitted_by OR
    EXISTS (SELECT 1 FROM staff_assignments sa JOIN profiles p ON p.id = sa.assigned_by WHERE sa.id = staff_reports.assignment_id AND p.id = auth.uid()) OR
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'executive'))
  ) WITH CHECK (true);

-- ============================================================
-- Triggers + Indexes
-- ============================================================
CREATE OR REPLACE FUNCTION update_resource_allocations_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS resource_allocations_updated_at ON resource_allocations;
CREATE TRIGGER resource_allocations_updated_at BEFORE UPDATE ON resource_allocations
  FOR EACH ROW EXECUTE FUNCTION update_resource_allocations_updated_at();

CREATE INDEX IF NOT EXISTS idx_resource_allocations_department ON resource_allocations(department);
CREATE INDEX IF NOT EXISTS idx_resource_allocations_status ON resource_allocations(status);
CREATE INDEX IF NOT EXISTS idx_department_activities_department ON department_activities(department);
CREATE INDEX IF NOT EXISTS idx_department_activities_created ON department_activities(created_at);
