/*
# Partners, Vocational Training, Cohorts, and Student Journey

## Overview
Adds 4 new tables to support partner management (Kuja Kenya, Stanbank Foundation, NCCK, etc.),
vocational training courses (Software Development, Hair & Beauty, Geo-Solar, Catering),
cohort registration with community vetting, and student journey milestone tracking.

## New Tables

### partners
- id (uuid PK)
- name (text, required) — partner organization name
- partner_type (text, required) — 'funder' | 'implementing' | 'government' | 'corporate' | 'foundation' | 'community' | 'faith_based' | 'ngo'
- category (text, nullable) — e.g. 'Kuja Kenya', 'Stanbank Foundation', 'NCCK', 'Jonesh', 'Mudzo', 'Kuhi Palor'
- contact_person (text, nullable)
- email (text, nullable)
- phone (text, nullable)
- address (text, nullable)
- partnership_start_date (date, nullable)
- partnership_end_date (date, nullable)
- status (text, default 'active') — 'active' | 'inactive' | 'suspended' | 'terminated'
- partnership_agreement_url (text, nullable)
- focus_areas (text, nullable) — areas of collaboration
- total_contribution (numeric, default 0) — total financial contribution
- notes (text, nullable)
- created_at, updated_at

### vocational_courses
- id (uuid PK)
- name (text, required) — e.g. 'Software Development', 'Hair & Beauty', 'Geo-Solar', 'Catering'
- course_code (text, nullable)
- description (text, nullable)
- category (text, nullable) — 'technology' | 'beauty' | 'energy' | 'hospitality' | 'construction' | 'agriculture' | 'health' | 'business' | 'other'
- duration_weeks (int, nullable)
- qualification_awarded (text, nullable) — e.g. 'Certificate', 'Diploma'
- accreditation_body (text, nullable)
- max_students (int, default 30)
- partner_id (uuid FK → partners.id, nullable) — partner supporting this course
- status (text, default 'active') — 'active' | 'inactive' | 'planning'
- created_at, updated_at

### cohorts
- id (uuid PK)
- name (text, required) — cohort name, e.g. 'Software Dev Cohort 1 - Jan 2025'
- course_id (uuid FK → vocational_courses.id, required)
- partner_id (uuid FK → partners.id, nullable) — funding/supporting partner
- start_date (date, nullable)
- end_date (date, nullable)
- registration_deadline (date, nullable)
- max_capacity (int, default 30)
- location (text, nullable)
- facilitator (text, nullable)
- status (text, default 'recruiting') — 'recruiting' | 'vetting' | 'in_progress' | 'completed' | 'cancelled'
- vetting_criteria (text, nullable) — eligibility criteria text
- notes (text, nullable)
- created_by (uuid FK → profiles.id, required)
- created_at, updated_at

### cohort_applications
- id (uuid PK)
- cohort_id (uuid FK → cohorts.id, required)
- beneficiary_id (uuid FK → beneficiaries.id, required)
- application_date (date, default current_date)
- status (text, default 'pending') — 'pending' | 'under_review' | 'eligible' | 'ineligible' | 'enrolled' | 'rejected' | 'withdrawn'
- vetting_status (text, default 'pending') — 'pending' | 'passed' | 'failed' | 'conditional'
- vetting_notes (text, nullable)
- vetted_by (uuid FK → profiles.id, nullable)
- vetted_at (timestamptz, nullable)
- eligibility_score (int, nullable) — 0-100
- education_level (text, nullable)
- age (int, nullable)
- location (text, nullable)
- motivation (text, nullable) — applicant's motivation statement
- notes (text, nullable)
- created_at, updated_at

### student_journey
- id (uuid PK)
- beneficiary_id (uuid FK → beneficiaries.id, required)
- cohort_id (uuid FK → cohorts.id, nullable)
- course_id (uuid FK → vocational_courses.id, nullable)
- stage (text, default 'registered') — 'registered' | 'enrolled' | 'in_training' | 'completed_training' | 'certified' | 'placed' | 'employed' | 'entrepreneur' | 'alumni'
- stage_date (date, default current_date)
- milestone (text, nullable) — specific milestone name
- milestone_status (text, default 'pending') — 'pending' | 'achieved' | 'missed'
- description (text, nullable)
- assigned_mentor_id (uuid FK → mentors.id, nullable)
- skills_acquired (text[], default '{}') — array of skills
- certification_received (text, nullable)
- employment_status (text, nullable)
- income_level (numeric, nullable) — monthly income if employed
- notes (text, nullable)
- recorded_by (uuid FK → profiles.id, required)
- created_at, updated_at

## Security
All tables have RLS enabled with TO authenticated policies:
- partners: all authenticated can SELECT; admin/staff can INSERT/UPDATE/DELETE
- vocational_courses: all authenticated can SELECT; admin/staff can INSERT/UPDATE/DELETE
- cohorts: all authenticated can SELECT; admin/staff can INSERT/UPDATE/DELETE
- cohort_applications: all authenticated can SELECT; staff can INSERT; staff+admin can UPDATE; admin can DELETE
- student_journey: all authenticated can SELECT; staff can INSERT; staff+admin can UPDATE; admin can DELETE

## Indexes
- partners: status, partner_type, category
- vocational_courses: category, partner_id, status
- cohorts: course_id, partner_id, status
- cohort_applications: cohort_id, beneficiary_id, status, vetting_status
- student_journey: beneficiary_id, cohort_id, stage, milestone_status
*/

CREATE TABLE IF NOT EXISTS partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  partner_type text NOT NULL DEFAULT 'ngo',
  category text,
  contact_person text,
  email text,
  phone text,
  address text,
  partnership_start_date date,
  partnership_end_date date,
  status text NOT NULL DEFAULT 'active',
  partnership_agreement_url text,
  focus_areas text,
  total_contribution numeric NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE partners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_partners" ON partners;
CREATE POLICY "select_partners" ON partners FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_partners" ON partners;
CREATE POLICY "insert_partners" ON partners FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')));

DROP POLICY IF EXISTS "update_partners" ON partners;
CREATE POLICY "update_partners" ON partners FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')));

DROP POLICY IF EXISTS "delete_partners" ON partners;
CREATE POLICY "delete_partners" ON partners FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')));

CREATE INDEX IF NOT EXISTS idx_partners_status ON partners(status);
CREATE INDEX IF NOT EXISTS idx_partners_type ON partners(partner_type);
CREATE INDEX IF NOT EXISTS idx_partners_category ON partners(category);

-- Vocational Courses
CREATE TABLE IF NOT EXISTS vocational_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  course_code text,
  description text,
  category text,
  duration_weeks int,
  qualification_awarded text,
  accreditation_body text,
  max_students int NOT NULL DEFAULT 30,
  partner_id uuid REFERENCES partners(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE vocational_courses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_vocational_courses" ON vocational_courses;
CREATE POLICY "select_vocational_courses" ON vocational_courses FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_vocational_courses" ON vocational_courses;
CREATE POLICY "insert_vocational_courses" ON vocational_courses FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')));

DROP POLICY IF EXISTS "update_vocational_courses" ON vocational_courses;
CREATE POLICY "update_vocational_courses" ON vocational_courses FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')));

DROP POLICY IF EXISTS "delete_vocational_courses" ON vocational_courses;
CREATE POLICY "delete_vocational_courses" ON vocational_courses FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')));

CREATE INDEX IF NOT EXISTS idx_vocational_courses_category ON vocational_courses(category);
CREATE INDEX IF NOT EXISTS idx_vocational_courses_partner ON vocational_courses(partner_id);
CREATE INDEX IF NOT EXISTS idx_vocational_courses_status ON vocational_courses(status);

-- Cohorts
CREATE TABLE IF NOT EXISTS cohorts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  course_id uuid NOT NULL REFERENCES vocational_courses(id) ON DELETE CASCADE,
  partner_id uuid REFERENCES partners(id) ON DELETE SET NULL,
  start_date date,
  end_date date,
  registration_deadline date,
  max_capacity int NOT NULL DEFAULT 30,
  location text,
  facilitator text,
  status text NOT NULL DEFAULT 'recruiting',
  vetting_criteria text,
  notes text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE cohorts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_cohorts" ON cohorts;
CREATE POLICY "select_cohorts" ON cohorts FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_cohorts" ON cohorts;
CREATE POLICY "insert_cohorts" ON cohorts FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')));

DROP POLICY IF EXISTS "update_cohorts" ON cohorts;
CREATE POLICY "update_cohorts" ON cohorts FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')));

DROP POLICY IF EXISTS "delete_cohorts" ON cohorts;
CREATE POLICY "delete_cohorts" ON cohorts FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')));

CREATE INDEX IF NOT EXISTS idx_cohorts_course ON cohorts(course_id);
CREATE INDEX IF NOT EXISTS idx_cohorts_partner ON cohorts(partner_id);
CREATE INDEX IF NOT EXISTS idx_cohorts_status ON cohorts(status);

-- Cohort Applications
CREATE TABLE IF NOT EXISTS cohort_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id uuid NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
  beneficiary_id uuid NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
  application_date date NOT NULL DEFAULT current_date,
  status text NOT NULL DEFAULT 'pending',
  vetting_status text NOT NULL DEFAULT 'pending',
  vetting_notes text,
  vetted_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  vetted_at timestamptz,
  eligibility_score int,
  education_level text,
  age int,
  location text,
  motivation text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE cohort_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_cohort_applications" ON cohort_applications;
CREATE POLICY "select_cohort_applications" ON cohort_applications FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_cohort_applications" ON cohort_applications;
CREATE POLICY "insert_cohort_applications" ON cohort_applications FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')));

DROP POLICY IF EXISTS "update_cohort_applications" ON cohort_applications;
CREATE POLICY "update_cohort_applications" ON cohort_applications FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer')));

DROP POLICY IF EXISTS "delete_cohort_applications" ON cohort_applications;
CREATE POLICY "delete_cohort_applications" ON cohort_applications FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')));

CREATE INDEX IF NOT EXISTS idx_cohort_apps_cohort ON cohort_applications(cohort_id);
CREATE INDEX IF NOT EXISTS idx_cohort_apps_beneficiary ON cohort_applications(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_cohort_apps_status ON cohort_applications(status);
CREATE INDEX IF NOT EXISTS idx_cohort_apps_vetting ON cohort_applications(vetting_status);

-- Student Journey
CREATE TABLE IF NOT EXISTS student_journey (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
  cohort_id uuid REFERENCES cohorts(id) ON DELETE SET NULL,
  course_id uuid REFERENCES vocational_courses(id) ON DELETE SET NULL,
  stage text NOT NULL DEFAULT 'registered',
  stage_date date NOT NULL DEFAULT current_date,
  milestone text,
  milestone_status text NOT NULL DEFAULT 'pending',
  description text,
  assigned_mentor_id uuid REFERENCES mentors(id) ON DELETE SET NULL,
  skills_acquired text[] NOT NULL DEFAULT '{}',
  certification_received text,
  employment_status text,
  income_level numeric,
  notes text,
  recorded_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE student_journey ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_student_journey" ON student_journey;
CREATE POLICY "select_student_journey" ON student_journey FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_student_journey" ON student_journey;
CREATE POLICY "insert_student_journey" ON student_journey FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer', 'mentor')));

DROP POLICY IF EXISTS "update_student_journey" ON student_journey;
CREATE POLICY "update_student_journey" ON student_journey FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer', 'mentor')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager', 'field_officer', 'mentor')));

DROP POLICY IF EXISTS "delete_student_journey" ON student_journey;
CREATE POLICY "delete_student_journey" ON student_journey FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')));

CREATE INDEX IF NOT EXISTS idx_student_journey_beneficiary ON student_journey(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_student_journey_cohort ON student_journey(cohort_id);
CREATE INDEX IF NOT EXISTS idx_student_journey_stage ON student_journey(stage);
CREATE INDEX IF NOT EXISTS idx_student_journey_milestone ON student_journey(milestone_status);
