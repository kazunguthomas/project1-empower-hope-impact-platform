/*
# Program, Education, and Enrollment Schema

## Overview
Manages organizational programs (education, mentorship, enterprise, community),
beneficiary enrollments, program activities, progress records, and education-specific
tracking (attendance, academic records, certifications).

## New Tables
### programs
- `id`, `name`, `description`, `program_type` (education/mentorship/enterprise/community)
- `start_date`, `end_date`, `status` (program_status), `budget` (numeric), `location`
- `manager_id` (FK to profiles), `objectives` (text), `created_at`, `updated_at`

### enrollments
- Links beneficiaries to programs
- `id`, `beneficiary_id` (FK), `program_id` (FK), `status` (enrollment_status)
- `enrollment_date`, `completion_date`, `notes`, `created_at`, `updated_at`

### activities
- Program activities and events
- `id`, `program_id` (FK), `title`, `description`, `activity_date`, `location`
- `conducted_by` (FK to profiles), `attendance_count`, `created_at`, `updated_at`

### progress_records
- Tracks individual beneficiary progress in programs
- `id`, `beneficiary_id` (FK), `program_id` (FK), `record_date`, `metric_name`
- `metric_value` (text), `notes`, `recorded_by` (FK to profiles), `created_at`, `updated_at`

### attendance
- Daily/session attendance tracking for education programs
- `id`, `beneficiary_id` (FK), `program_id` (FK), `attendance_date`, `status` (present/absent/late/excused)
- `notes`, `recorded_by` (FK to profiles), `created_at`

### academic_records
- Academic performance tracking
- `id`, `beneficiary_id` (FK), `program_id` (FK), `term`, `subject`, `score` (numeric)
- `grade`, `teacher_comments`, `recorded_by` (FK to profiles), `created_at`, `updated_at`

### certifications
- Training completion certificates
- `id`, `beneficiary_id` (FK), `program_id` (FK), `certificate_name`, `issuer`
- `issue_date`, `expiry_date`, `file_url`, `created_at`, `updated_at`

## Security
- RLS on all tables
- Staff can CRUD all program-related data
- Beneficiaries can read their own enrollments, progress, attendance, academic records, certifications
- Donors can read program data and aggregate progress (for transparency)
*/

-- ============================================================
-- PROGRAMS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  program_type text NOT NULL DEFAULT 'education',
  start_date date,
  end_date date,
  status program_status NOT NULL DEFAULT 'planning',
  budget numeric(12,2) DEFAULT 0,
  location text,
  manager_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  objectives text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER programs_updated_at BEFORE UPDATE ON public.programs
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_programs_type ON public.programs(program_type);
CREATE INDEX IF NOT EXISTS idx_programs_status ON public.programs(status);
CREATE INDEX IF NOT EXISTS idx_programs_manager ON public.programs(manager_id);

-- ============================================================
-- ENROLLMENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES public.beneficiaries(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  status enrollment_status NOT NULL DEFAULT 'pending',
  enrollment_date date NOT NULL DEFAULT CURRENT_DATE,
  completion_date date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER enrollments_updated_at BEFORE UPDATE ON public.enrollments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_enrollments_beneficiary ON public.enrollments(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_program ON public.enrollments(program_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_status ON public.enrollments(status);

-- ============================================================
-- ACTIVITIES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  activity_date date NOT NULL DEFAULT CURRENT_DATE,
  location text,
  conducted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  attendance_count int DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER activities_updated_at BEFORE UPDATE ON public.activities
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_activities_program ON public.activities(program_id);
CREATE INDEX IF NOT EXISTS idx_activities_date ON public.activities(activity_date DESC);

-- ============================================================
-- PROGRESS RECORDS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.progress_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES public.beneficiaries(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  record_date date NOT NULL DEFAULT CURRENT_DATE,
  metric_name text NOT NULL,
  metric_value text,
  notes text,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.progress_records ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER progress_records_updated_at BEFORE UPDATE ON public.progress_records
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_progress_beneficiary ON public.progress_records(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_progress_program ON public.progress_records(program_id);

-- ============================================================
-- ATTENDANCE TABLE
-- ============================================================
DO $$ BEGIN
  CREATE TYPE attendance_status AS ENUM ('present', 'absent', 'late', 'excused');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES public.beneficiaries(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  attendance_date date NOT NULL DEFAULT CURRENT_DATE,
  status attendance_status NOT NULL DEFAULT 'present',
  notes text,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_attendance_beneficiary ON public.attendance(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_attendance_program ON public.attendance(program_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance(attendance_date DESC);

-- ============================================================
-- ACADEMIC RECORDS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.academic_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES public.beneficiaries(id) ON DELETE CASCADE,
  program_id uuid REFERENCES public.programs(id) ON DELETE SET NULL,
  term text,
  subject text NOT NULL,
  score numeric(5,2),
  grade text,
  teacher_comments text,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.academic_records ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER academic_records_updated_at BEFORE UPDATE ON public.academic_records
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_academic_beneficiary ON public.academic_records(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_academic_program ON public.academic_records(program_id);

-- ============================================================
-- CERTIFICATIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES public.beneficiaries(id) ON DELETE CASCADE,
  program_id uuid REFERENCES public.programs(id) ON DELETE SET NULL,
  certificate_name text NOT NULL,
  issuer text,
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  expiry_date date,
  file_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.certifications ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER certifications_updated_at BEFORE UPDATE ON public.certifications
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_certifications_beneficiary ON public.certifications(beneficiary_id);

-- ============================================================
-- POLICIES: PROGRAMS
-- ============================================================
DROP POLICY IF EXISTS "programs_select_staff" ON public.programs;
CREATE POLICY "programs_select_staff" ON public.programs FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "programs_select_beneficiary" ON public.programs;
CREATE POLICY "programs_select_beneficiary" ON public.programs FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM public.enrollments e WHERE e.program_id = programs.id AND
      EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = e.beneficiary_id AND b.profile_id = auth.uid()))
  );

DROP POLICY IF EXISTS "programs_select_donor" ON public.programs;
CREATE POLICY "programs_select_donor" ON public.programs FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "programs_insert_staff" ON public.programs;
CREATE POLICY "programs_insert_staff" ON public.programs FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "programs_update_staff" ON public.programs;
CREATE POLICY "programs_update_staff" ON public.programs FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "programs_delete_staff" ON public.programs;
CREATE POLICY "programs_delete_staff" ON public.programs FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: ENROLLMENTS
-- ============================================================
DROP POLICY IF EXISTS "enrollments_select_staff" ON public.enrollments;
CREATE POLICY "enrollments_select_staff" ON public.enrollments FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "enrollments_select_self" ON public.enrollments;
CREATE POLICY "enrollments_select_self" ON public.enrollments FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = enrollments.beneficiary_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "enrollments_select_donor" ON public.enrollments;
CREATE POLICY "enrollments_select_donor" ON public.enrollments FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "enrollments_insert_staff" ON public.enrollments;
CREATE POLICY "enrollments_insert_staff" ON public.enrollments FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "enrollments_update_staff" ON public.enrollments;
CREATE POLICY "enrollments_update_staff" ON public.enrollments FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "enrollments_delete_staff" ON public.enrollments;
CREATE POLICY "enrollments_delete_staff" ON public.enrollments FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: ACTIVITIES
-- ============================================================
DROP POLICY IF EXISTS "activities_select_staff" ON public.activities;
CREATE POLICY "activities_select_staff" ON public.activities FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "activities_select_donor" ON public.activities;
CREATE POLICY "activities_select_donor" ON public.activities FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "activities_insert_staff" ON public.activities;
CREATE POLICY "activities_insert_staff" ON public.activities FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "activities_update_staff" ON public.activities;
CREATE POLICY "activities_update_staff" ON public.activities FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "activities_delete_staff" ON public.activities;
CREATE POLICY "activities_delete_staff" ON public.activities FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: PROGRESS RECORDS
-- ============================================================
DROP POLICY IF EXISTS "progress_select_staff" ON public.progress_records;
CREATE POLICY "progress_select_staff" ON public.progress_records FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "progress_select_self" ON public.progress_records;
CREATE POLICY "progress_select_self" ON public.progress_records FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = progress_records.beneficiary_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "progress_insert_staff" ON public.progress_records;
CREATE POLICY "progress_insert_staff" ON public.progress_records FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "progress_update_staff" ON public.progress_records;
CREATE POLICY "progress_update_staff" ON public.progress_records FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "progress_delete_staff" ON public.progress_records;
CREATE POLICY "progress_delete_staff" ON public.progress_records FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: ATTENDANCE
-- ============================================================
DROP POLICY IF EXISTS "attendance_select_staff" ON public.attendance;
CREATE POLICY "attendance_select_staff" ON public.attendance FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "attendance_select_self" ON public.attendance;
CREATE POLICY "attendance_select_self" ON public.attendance FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = attendance.beneficiary_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "attendance_insert_staff" ON public.attendance;
CREATE POLICY "attendance_insert_staff" ON public.attendance FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "attendance_update_staff" ON public.attendance;
CREATE POLICY "attendance_update_staff" ON public.attendance FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "attendance_delete_staff" ON public.attendance;
CREATE POLICY "attendance_delete_staff" ON public.attendance FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: ACADEMIC RECORDS
-- ============================================================
DROP POLICY IF EXISTS "academic_select_staff" ON public.academic_records;
CREATE POLICY "academic_select_staff" ON public.academic_records FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "academic_select_self" ON public.academic_records;
CREATE POLICY "academic_select_self" ON public.academic_records FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = academic_records.beneficiary_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "academic_insert_staff" ON public.academic_records;
CREATE POLICY "academic_insert_staff" ON public.academic_records FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "academic_update_staff" ON public.academic_records;
CREATE POLICY "academic_update_staff" ON public.academic_records FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "academic_delete_staff" ON public.academic_records;
CREATE POLICY "academic_delete_staff" ON public.academic_records FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: CERTIFICATIONS
-- ============================================================
DROP POLICY IF EXISTS "cert_select_staff" ON public.certifications;
CREATE POLICY "cert_select_staff" ON public.certifications FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "cert_select_self" ON public.certifications;
CREATE POLICY "cert_select_self" ON public.certifications FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = certifications.beneficiary_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "cert_insert_staff" ON public.certifications;
CREATE POLICY "cert_insert_staff" ON public.certifications FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "cert_update_staff" ON public.certifications;
CREATE POLICY "cert_update_staff" ON public.certifications FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "cert_delete_staff" ON public.certifications;
CREATE POLICY "cert_delete_staff" ON public.certifications FOR DELETE
  TO authenticated USING (public.is_staff());
