/*
# Trainee Admissions and Journey Testimonies

## Purpose
This migration adds two new capabilities to the platform:
1. A comprehensive trainee registration and admission form that captures all required information from enrollment through official approval, with a downloadable/printable form.
2. A testimony and recommendation system that lets beneficiaries share their experiences at different stages of their journey through the program.

## New Tables

### 1. trainee_admissions
Stores the full admission form data for trainees enrolling in vocational courses/programs.
- `id` (uuid PK)
- `beneficiary_id` (FK to beneficiaries) — the trainee being admitted
- `cohort_id` (FK to cohorts, nullable) — the cohort they're applying to
- `course_id` (FK to vocational_courses, nullable) — the course they're applying for
- **Personal Information**: first_name, last_name, date_of_birth, gender, national_id, marital_status
- **Education Background**: education_level, school_attended, year_completed, grade_score, other_qualifications
- **Course Admission Details**: course_name, course_code, admission_date, intake_term, study_mode (full_time/part_time/evening/weekend), expected_completion
- **Contact Details**: phone, email, postal_address, county, sub_county, ward
- **Guardian/Next of Kin**: guardian_name, guardian_relationship, guardian_phone, guardian_email, guardian_address
- **Emergency Contact**: emergency_contact_name, emergency_contact_relationship, emergency_contact_phone, emergency_contact_address
- **Reason for Enrolling**: reason_for_enrolling
- **Documents Checklist**: has_admission_letter, has_birth_certificate, has_recommendation_letter, has_id_copy, has_transcripts, has_medical_report, other_documents (text)
- **Declarations**: trainee_declaration (boolean), trainee_signature_date, guardian_declaration (boolean), guardian_signature_date
- **Official Section**: approval_status (pending/approved/rejected), approved_by (FK to profiles), approval_date, approval_notes, reviewed_by (FK to profiles), reviewed_at
- `created_by` (FK to profiles) — who created the admission record
- `created_at`, `updated_at`

### 2. journey_testimonies
Stores beneficiary testimonies and recommendations linked to their journey stages.
- `id` (uuid PK)
- `beneficiary_id` (FK to beneficiaries) — the beneficiary giving testimony
- `journey_id` (FK to student_journey, nullable) — linked journey entry
- `testimony_type` (experience / recommendation / challenge / achievement / gratitude)
- `stage` — the journey stage this testimony relates to
- `title` — short title for the testimony
- `content` — the full testimony text
- `rating` (1-5, nullable) — optional rating of the program experience
- `recommendations` — specific recommendations from the beneficiary
- `is_published` (boolean, default false) — whether this testimony is publicly visible
- `recorded_by` (FK to profiles) — who recorded the testimony
- `created_at`, `updated_at`

## Security
- RLS enabled on both tables.
- Policies: authenticated users can CRUD trainee_admissions (staff-only data).
- Policies: authenticated users can CRUD journey_testimonies.
- All scoped TO authenticated since this is a signed-in app.

## Important Notes
1. Both tables reference existing beneficiaries, cohorts, vocational_courses, and profiles tables.
2. The trainee_admissions table is designed to mirror a physical admission form that can be printed with the organization logo.
3. Journey testimonies link to the student_journey table to connect testimonies with specific milestones.
*/

-- ============================================================
-- 1. trainee_admissions table
-- ============================================================
CREATE TABLE IF NOT EXISTS trainee_admissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Links
  beneficiary_id uuid REFERENCES beneficiaries(id) ON DELETE CASCADE,
  cohort_id uuid REFERENCES cohorts(id) ON DELETE SET NULL,
  course_id uuid REFERENCES vocational_courses(id) ON DELETE SET NULL,

  -- Personal Information
  first_name text NOT NULL,
  last_name text NOT NULL,
  date_of_birth date,
  gender text,
  national_id text,
  marital_status text,

  -- Education Background
  education_level text,
  school_attended text,
  year_completed text,
  grade_score text,
  other_qualifications text,

  -- Course Admission Details
  course_name text,
  course_code text,
  admission_date date,
  intake_term text,
  study_mode text DEFAULT 'full_time',
  expected_completion date,

  -- Trainee Contact Details
  phone text,
  email text,
  postal_address text,
  county text,
  sub_county text,
  ward text,

  -- Guardian / Next of Kin
  guardian_name text,
  guardian_relationship text,
  guardian_phone text,
  guardian_email text,
  guardian_address text,

  -- Emergency Contact
  emergency_contact_name text,
  emergency_contact_relationship text,
  emergency_contact_phone text,
  emergency_contact_address text,

  -- Reason for Enrolling
  reason_for_enrolling text,

  -- Documents Checklist
  has_admission_letter boolean DEFAULT false,
  has_birth_certificate boolean DEFAULT false,
  has_recommendation_letter boolean DEFAULT false,
  has_id_copy boolean DEFAULT false,
  has_transcripts boolean DEFAULT false,
  has_medical_report boolean DEFAULT false,
  other_documents text,

  -- Declarations
  trainee_declaration boolean DEFAULT false,
  trainee_signature_date date,
  guardian_declaration boolean DEFAULT false,
  guardian_signature_date date,

  -- Official Section
  approval_status text DEFAULT 'pending',
  approved_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  approval_date date,
  approval_notes text,
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,

  -- Metadata
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE trainee_admissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_trainee_admissions" ON trainee_admissions;
CREATE POLICY "select_trainee_admissions" ON trainee_admissions FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_trainee_admissions" ON trainee_admissions;
CREATE POLICY "insert_trainee_admissions" ON trainee_admissions FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "update_trainee_admissions" ON trainee_admissions;
CREATE POLICY "update_trainee_admissions" ON trainee_admissions FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "delete_trainee_admissions" ON trainee_admissions;
CREATE POLICY "delete_trainee_admissions" ON trainee_admissions FOR DELETE
  TO authenticated USING (true);

-- ============================================================
-- 2. journey_testimonies table
-- ============================================================
CREATE TABLE IF NOT EXISTS journey_testimonies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
  journey_id uuid REFERENCES student_journey(id) ON DELETE SET NULL,

  testimony_type text NOT NULL DEFAULT 'experience',
  stage text,
  title text,
  content text NOT NULL,
  rating integer CHECK (rating >= 1 AND rating <= 5),
  recommendations text,
  is_published boolean DEFAULT false,

  recorded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE journey_testimonies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_journey_testimonies" ON journey_testimonies;
CREATE POLICY "select_journey_testimonies" ON journey_testimonies FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_journey_testimonies" ON journey_testimonies;
CREATE POLICY "insert_journey_testimonies" ON journey_testimonies FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "update_journey_testimonies" ON journey_testimonies;
CREATE POLICY "update_journey_testimonies" ON journey_testimonies FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "delete_journey_testimonies" ON journey_testimonies;
CREATE POLICY "delete_journey_testimonies" ON journey_testimonies FOR DELETE
  TO authenticated USING (true);

-- ============================================================
-- Indexes
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_trainee_admissions_beneficiary ON trainee_admissions(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_trainee_admissions_cohort ON trainee_admissions(cohort_id);
CREATE INDEX IF NOT EXISTS idx_trainee_admissions_course ON trainee_admissions(course_id);
CREATE INDEX IF NOT EXISTS idx_trainee_admissions_status ON trainee_admissions(approval_status);
CREATE INDEX IF NOT EXISTS idx_journey_testimonies_beneficiary ON journey_testimonies(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_journey_testimonies_journey ON journey_testimonies(journey_id);
