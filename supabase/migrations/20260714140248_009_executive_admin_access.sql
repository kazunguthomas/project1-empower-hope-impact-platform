/*
# Allow executives to manage users (role assignment)

## Overview
Currently only super_admin can update/delete profiles via RLS.
This migration allows both super_admin and executive to manage users,
so executives can assign roles to junior staff.

## Changes
1. Create is_admin() helper function that returns true for super_admin and executive
2. Drop and recreate profiles update/delete policies to use is_admin()
3. Update profiles select_staff policy to use is_staff() for consistency
*/
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('super_admin', 'executive')
  );
$$;

DROP POLICY IF EXISTS "profiles_update_admin" ON profiles;
CREATE POLICY "profiles_update_admin"
  ON profiles FOR UPDATE TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

DROP POLICY IF EXISTS "profiles_delete_admin" ON profiles;
CREATE POLICY "profiles_delete_admin"
  ON profiles FOR DELETE TO authenticated
  USING (is_admin());

DROP POLICY IF EXISTS "profiles_select_staff" ON profiles;
CREATE POLICY "profiles_select_staff"
  ON profiles FOR SELECT TO authenticated
  USING (is_staff() OR auth.uid() = id);
