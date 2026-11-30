/*
# Beneficiary Management Schema

## Overview
Central beneficiary information system for Empower Hope Kenya. Tracks beneficiaries,
their households, vulnerability assessments, documents, and location data.

## New Tables
### beneficiaries
- Central registry of all persons served by the organization
- `id`, `profile_id` (optional link to auth user), `first_name`, `last_name`, `date_of_birth`
- `gender`, `national_id`, `phone`, `email`, `location`, `county`, `sub_county`, `ward`
- `vulnerability_level` (priority_level enum), `status` (beneficiary_status enum)
- `education_level`, `occupation`, `household_id` (FK), `photo_url`
- `registered_by` (FK to profiles), `created_at`, `updated_at`

### households
- Groups beneficiaries into family units
- `id`, `household_name`, `head_of_household_id` (FK to beneficiaries)
- `address`, `county`, `sub_county`, `ward`, `gps_latitude`, `gps_longitude`
- `income_level`, `family_size`, `created_at`, `updated_at`

### assessments
- Vulnerability and needs assessments for beneficiaries
- `id`, `beneficiary_id` (FK), `assessment_type`, `conducted_by` (FK to profiles)
- `score` (int), `vulnerability_level` (priority_level), `findings` (text)
- `recommendations` (text), `assessment_date`, `created_at`, `updated_at`

### documents
- File uploads for beneficiaries (IDs, certificates, photos)
- `id`, `beneficiary_id` (FK), `document_type`, `file_name`, `file_url`
- `uploaded_by` (FK to profiles), `created_at`

## Security
- RLS on all tables
- Staff can CRUD beneficiaries, households, assessments, documents
- Beneficiaries can read their own data
- Donors can read beneficiary data (for transparency dashboards)
*/

-- ============================================================
-- HOUSEHOLDS TABLE (created first for FK reference)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_name text NOT NULL,
  head_of_household_id uuid,
  address text,
  county text,
  sub_county text,
  ward text,
  gps_latitude double precision,
  gps_longitude double precision,
  income_level text,
  family_size int DEFAULT 1,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER households_updated_at BEFORE UPDATE ON public.households
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================
-- BENEFICIARIES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.beneficiaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  date_of_birth date,
  gender text,
  national_id text,
  phone text,
  email text,
  location text,
  county text,
  sub_county text,
  ward text,
  vulnerability_level priority_level DEFAULT 'medium',
  status beneficiary_status NOT NULL DEFAULT 'active',
  education_level text,
  occupation text,
  household_id uuid REFERENCES public.households(id) ON DELETE SET NULL,
  photo_url text,
  registered_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.beneficiaries ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER beneficiaries_updated_at BEFORE UPDATE ON public.beneficiaries
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Link household head
DO $$ BEGIN
  ALTER TABLE public.households
    ADD CONSTRAINT households_head_fk FOREIGN KEY (head_of_household_id)
    REFERENCES public.beneficiaries(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_beneficiaries_status ON public.beneficiaries(status);
CREATE INDEX IF NOT EXISTS idx_beneficiaries_county ON public.beneficiaries(county);
CREATE INDEX IF NOT EXISTS idx_beneficiaries_household ON public.beneficiaries(household_id);
CREATE INDEX IF NOT EXISTS idx_beneficiaries_registered_by ON public.beneficiaries(registered_by);
CREATE INDEX IF NOT EXISTS idx_beneficiaries_name ON public.beneficiaries(first_name, last_name);

-- ============================================================
-- ASSESSMENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES public.beneficiaries(id) ON DELETE CASCADE,
  assessment_type text NOT NULL,
  conducted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  score int,
  vulnerability_level priority_level,
  findings text,
  recommendations text,
  assessment_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER assessments_updated_at BEFORE UPDATE ON public.assessments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_assessments_beneficiary ON public.assessments(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_assessments_type ON public.assessments(assessment_type);

-- ============================================================
-- DOCUMENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES public.beneficiaries(id) ON DELETE CASCADE,
  document_type text NOT NULL,
  file_name text NOT NULL,
  file_url text NOT NULL,
  file_size bigint,
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_documents_beneficiary ON public.documents(beneficiary_id);

-- ============================================================
-- POLICIES: HOUSEHOLDS
-- ============================================================
DROP POLICY IF EXISTS "households_select_staff" ON public.households;
CREATE POLICY "households_select_staff" ON public.households FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "households_select_beneficiary" ON public.households;
CREATE POLICY "households_select_beneficiary" ON public.households FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.household_id = households.id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "households_select_donor" ON public.households;
CREATE POLICY "households_select_donor" ON public.households FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "households_insert_staff" ON public.households;
CREATE POLICY "households_insert_staff" ON public.households FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "households_update_staff" ON public.households;
CREATE POLICY "households_update_staff" ON public.households FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "households_delete_staff" ON public.households;
CREATE POLICY "households_delete_staff" ON public.households FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: BENEFICIARIES
-- ============================================================
DROP POLICY IF EXISTS "beneficiaries_select_staff" ON public.beneficiaries;
CREATE POLICY "beneficiaries_select_staff" ON public.beneficiaries FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "beneficiaries_select_self" ON public.beneficiaries;
CREATE POLICY "beneficiaries_select_self" ON public.beneficiaries FOR SELECT
  TO authenticated USING (auth.uid() = profile_id);

DROP POLICY IF EXISTS "beneficiaries_select_donor" ON public.beneficiaries;
CREATE POLICY "beneficiaries_select_donor" ON public.beneficiaries FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "beneficiaries_insert_staff" ON public.beneficiaries;
CREATE POLICY "beneficiaries_insert_staff" ON public.beneficiaries FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "beneficiaries_update_staff" ON public.beneficiaries;
CREATE POLICY "beneficiaries_update_staff" ON public.beneficiaries FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "beneficiaries_delete_staff" ON public.beneficiaries;
CREATE POLICY "beneficiaries_delete_staff" ON public.beneficiaries FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: ASSESSMENTS
-- ============================================================
DROP POLICY IF EXISTS "assessments_select_staff" ON public.assessments;
CREATE POLICY "assessments_select_staff" ON public.assessments FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "assessments_select_self" ON public.assessments;
CREATE POLICY "assessments_select_self" ON public.assessments FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = assessments.beneficiary_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "assessments_insert_staff" ON public.assessments;
CREATE POLICY "assessments_insert_staff" ON public.assessments FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "assessments_update_staff" ON public.assessments;
CREATE POLICY "assessments_update_staff" ON public.assessments FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "assessments_delete_staff" ON public.assessments;
CREATE POLICY "assessments_delete_staff" ON public.assessments FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: DOCUMENTS
-- ============================================================
DROP POLICY IF EXISTS "documents_select_staff" ON public.documents;
CREATE POLICY "documents_select_staff" ON public.documents FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "documents_select_self" ON public.documents;
CREATE POLICY "documents_select_self" ON public.documents FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = documents.beneficiary_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "documents_insert_staff" ON public.documents;
CREATE POLICY "documents_insert_staff" ON public.documents FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "documents_delete_staff" ON public.documents;
CREATE POLICY "documents_delete_staff" ON public.documents FOR DELETE
  TO authenticated USING (public.is_staff());
