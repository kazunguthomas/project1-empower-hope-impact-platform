/*
# Add Missing RLS Policies for Data Reliability

## Purpose
Several tables have RLS enabled but are missing UPDATE or DELETE policies,
causing write operations to fail silently or throw errors for authenticated users.
This migration adds the missing policies so all CRUD operations work reliably.

## Tables Modified
1. `file_attachments` — add UPDATE policy (owner or admin can update)
2. `documents` — add UPDATE policy (staff can update)
3. `reflection_messages` — add UPDATE policy (owner can update own messages)
4. `learning_timeline_entries` — add UPDATE policy (owner or staff can update)
5. `department_activities` — add UPDATE policy (department members can update)
6. `submission_tracking` — add DELETE policy (staff can delete submissions)

## Security
All policies follow the existing ownership/role patterns already used
in this database (is_staff(), auth.uid() checks, role-based access).
No data is lost or modified — only policies are added.
*/

-- 1. file_attachments: UPDATE policy (owner or admin)
DROP POLICY IF EXISTS "update_file_attachments" ON file_attachments;
CREATE POLICY "update_file_attachments" ON file_attachments FOR UPDATE
  TO authenticated
  USING ((auth.uid() = uploaded_by) OR (EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = ANY (ARRAY['super_admin'::user_role, 'executive'::user_role, 'admin_manager'::user_role])
  )))
  WITH CHECK ((auth.uid() = uploaded_by) OR (EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = ANY (ARRAY['super_admin'::user_role, 'executive'::user_role, 'admin_manager'::user_role])
  )));

-- 2. documents: UPDATE policy (staff can update)
DROP POLICY IF EXISTS "documents_update_staff" ON documents;
CREATE POLICY "documents_update_staff" ON documents FOR UPDATE
  TO authenticated
  USING (is_staff())
  WITH CHECK (is_staff());

-- 3. reflection_messages: UPDATE policy (owner can update own)
DROP POLICY IF EXISTS "update_reflection_messages" ON reflection_messages;
CREATE POLICY "update_reflection_messages" ON reflection_messages FOR UPDATE
  TO authenticated
  USING (auth.uid() = profile_id)
  WITH CHECK (auth.uid() = profile_id);

-- 4. learning_timeline_entries: UPDATE policy (owner or staff)
DROP POLICY IF EXISTS "update_timeline" ON learning_timeline_entries;
CREATE POLICY "update_timeline" ON learning_timeline_entries FOR UPDATE
  TO authenticated
  USING ((auth.uid() = beneficiary_id) OR is_staff())
  WITH CHECK ((auth.uid() = beneficiary_id) OR is_staff());

-- 5. department_activities: UPDATE policy (department members)
DROP POLICY IF EXISTS "update_dept_activities" ON department_activities;
CREATE POLICY "update_dept_activities" ON department_activities FOR UPDATE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
    AND (p.role = ANY (ARRAY['super_admin'::user_role, 'executive'::user_role])
         OR p.department = department_activities.department)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
    AND (p.role = ANY (ARRAY['super_admin'::user_role, 'executive'::user_role])
         OR p.department = department_activities.department)
  ));

-- 6. submission_tracking: DELETE policy (staff can delete)
DROP POLICY IF EXISTS "delete_submissions" ON submission_tracking;
CREATE POLICY "delete_submissions" ON submission_tracking FOR DELETE
  TO authenticated
  USING (is_staff());
