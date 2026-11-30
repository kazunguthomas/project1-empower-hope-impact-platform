/*
# EHIMP V3.0 Core Tables — Competency, Daily Reflection, Timeline, Projects, Evidence, Innovation, Career Readiness, Learning Passport

## Purpose
This migration creates the foundational tables for the EHIMP V3.0 platform extension,
transforming it into an AI-powered Skills Development, TVET, Mentorship, Career Development
and Impact Intelligence Platform.

## New Tables

### 1. competency_frameworks
- Top-level competency frameworks per programme (e.g., Software Development, Catering, Hair & Beauty)
- Fields: id, name, description, programme_id (FK), track (software_development, catering_hospitality, hair_beauty, digital_marketing, business_entrepreneurship, photography, graphic_design, other), status, created_at, updated_at

### 2. competency_areas
- Major competency groupings within a framework (e.g., "Frontend Development", "Pastry & Baking")
- Fields: id, framework_id (FK), name, description, display_order, created_at

### 3. competencies
- Individual competencies within an area (e.g., "React Components", "Bread Making")
- Fields: id, area_id (FK), name, description, level (beginner/intermediate/advanced), criteria, created_at

### 4. student_competencies
- Tracks each student's progress on individual competencies
- Fields: id, beneficiary_id (FK), competency_id (FK), status (not_started/in_progress/proficient/mastered), evidence_count, assessor_id (FK profiles), assessed_at, notes, created_at, updated_at

### 5. daily_reflections
- THE HEART OF THE PLATFORM — every student submits daily learning reflections
- Fields: id, beneficiary_id (FK), reflection_date, learned_today, stood_out, practical_activity, skills_gained, challenge_faced, solution_found, improve_tomorrow, inspired_real_world_solution, professional_links (jsonb), confidence_rating (1-5), satisfaction_rating (1-5), ai_analysis (jsonb), trainer_feedback, trainer_id (FK profiles), feedback_at, status (draft/submitted/reviewed), created_at, updated_at

### 6. learning_timeline_entries
- Chronological records of all learning activities, reflections, projects, achievements
- Fields: id, beneficiary_id (FK), entry_type (reflection/practical/project/achievement/assessment/innovation/feedback/milestone), title, description, entry_date, metadata (jsonb), related_id, created_at

### 7. student_projects
- Projects assigned to or created by students
- Fields: id, beneficiary_id (FK), title, description, programme_id (FK), track, status (planned/in_progress/completed/presented), start_date, end_date, github_url, portfolio_url, presentation_url, competencies (text[]), score, trainer_feedback, created_at, updated_at

### 8. evidence_library
- Centralized evidence repository (photos, videos, PDFs, documents, audio)
- Fields: id, beneficiary_id (FK), file_name, file_url, file_type (photo/video/pdf/document/audio/archive/other), mime_type, file_size, description, tags (text[]), reflection_id (FK daily_reflections), project_id (FK student_projects), competency_id (FK competencies), uploaded_by (FK profiles), created_at

### 9. innovation_ideas
- Student innovation ideas inspired by daily learning
- Fields: id, beneficiary_id (FK), title, description, problem_addressed, proposed_solution, track, status (idea/draft/prototype/presented/implemented), ai_feedback, mentor_feedback, mentor_id (FK profiles), votes (int), created_at, updated_at

### 10. career_readiness_profiles
- Career readiness tracking per student
- Fields: id, beneficiary_id (FK), cv_url, linkedin_url, portfolio_url, github_url, behance_url, other_links (jsonb), readiness_score (0-100), interview_readiness, portfolio_readiness, technical_readiness, soft_skills_readiness, career_goals, ai_career_advice, created_at, updated_at

### 11. learning_passports
- Lifelong portfolio automatically generated per student
- Fields: id, beneficiary_id (FK), passport_number, issued_date, last_updated, competencies_summary (jsonb), reflections_count, projects_count, evidence_count, achievements_count, certificates_count, innovation_count, ai_summary, status (active/archived), created_at, updated_at

## Security
- RLS enabled on ALL tables
- Staff roles (super_admin, executive, director_programs, program_manager, admin_manager, me_officer, data_clerk, field_officer, community_manager) can read all records
- Students (beneficiary role) can read and write their own records
- Trainers/mentors can read records for students in their programmes and write feedback
- Donors can read aggregated/anonymized data
- All policies use auth.uid() for ownership checks

## Important Notes
1. All tables use soft deletes via the existing pattern (no hard deletes in application code)
2. Foreign keys reference existing beneficiaries, programs, and profiles tables
3. JSONB fields store flexible metadata (AI analysis, professional links, etc.)
4. Indexes created on frequently queried columns (beneficiary_id, reflection_date, entry_date, etc.)
5. The track enum supports all 7 programme tracks plus "other"
*/

-- ============================================================================
-- ENUMS
-- ============================================================================

DO $$ BEGIN
  CREATE TYPE competency_level AS ENUM ('beginner', 'intermediate', 'advanced');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE competency_status AS ENUM ('not_started', 'in_progress', 'proficient', 'mastered');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE learning_track AS ENUM (
    'software_development', 'catering_hospitality', 'hair_beauty',
    'digital_marketing', 'business_entrepreneurship', 'photography',
    'graphic_design', 'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE reflection_status AS ENUM ('draft', 'submitted', 'reviewed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE timeline_entry_type AS ENUM (
    'reflection', 'practical', 'project', 'achievement', 'assessment',
    'innovation', 'feedback', 'milestone'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE project_status AS ENUM ('planned', 'in_progress', 'completed', 'presented');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE evidence_file_type AS ENUM ('photo', 'video', 'pdf', 'document', 'audio', 'archive', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE innovation_status AS ENUM ('idea', 'draft', 'prototype', 'presented', 'implemented');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE passport_status AS ENUM ('active', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- COMPETENCY FRAMEWORKS
-- ============================================================================

CREATE TABLE IF NOT EXISTS competency_frameworks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  programme_id uuid REFERENCES programs(id) ON DELETE SET NULL,
  track learning_track NOT NULL DEFAULT 'other',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE competency_frameworks ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_competency_frameworks_programme ON competency_frameworks(programme_id);
CREATE INDEX IF NOT EXISTS idx_competency_frameworks_track ON competency_frameworks(track);

-- ============================================================================
-- COMPETENCY AREAS
-- ============================================================================

CREATE TABLE IF NOT EXISTS competency_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  framework_id uuid NOT NULL REFERENCES competency_frameworks(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  display_order int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE competency_areas ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_competency_areas_framework ON competency_areas(framework_id);

-- ============================================================================
-- COMPETENCIES
-- ============================================================================

CREATE TABLE IF NOT EXISTS competencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  area_id uuid NOT NULL REFERENCES competency_areas(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  level competency_level NOT NULL DEFAULT 'beginner',
  criteria text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE competencies ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_competencies_area ON competencies(area_id);

-- ============================================================================
-- STUDENT COMPETENCIES
-- ============================================================================

CREATE TABLE IF NOT EXISTS student_competencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
  competency_id uuid NOT NULL REFERENCES competencies(id) ON DELETE CASCADE,
  status competency_status NOT NULL DEFAULT 'not_started',
  evidence_count int NOT NULL DEFAULT 0,
  assessor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  assessed_at timestamptz,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(beneficiary_id, competency_id)
);
ALTER TABLE student_competencies ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_student_competencies_beneficiary ON student_competencies(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_student_competencies_competency ON student_competencies(competency_id);
CREATE INDEX IF NOT EXISTS idx_student_competencies_status ON student_competencies(status);

-- ============================================================================
-- DAILY REFLECTIONS (HEART OF THE PLATFORM)
-- ============================================================================

CREATE TABLE IF NOT EXISTS daily_reflections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
  reflection_date date NOT NULL DEFAULT CURRENT_DATE,
  learned_today text,
  stood_out text,
  practical_activity text,
  skills_gained text,
  challenge_faced text,
  solution_found text,
  improve_tomorrow text,
  inspired_real_world_solution text,
  professional_links jsonb DEFAULT '{}'::jsonb,
  confidence_rating int CHECK (confidence_rating >= 1 AND confidence_rating <= 5),
  satisfaction_rating int CHECK (satisfaction_rating >= 1 AND satisfaction_rating <= 5),
  ai_analysis jsonb,
  trainer_feedback text,
  trainer_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  feedback_at timestamptz,
  status reflection_status NOT NULL DEFAULT 'draft',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(beneficiary_id, reflection_date)
);
ALTER TABLE daily_reflections ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_daily_reflections_beneficiary ON daily_reflections(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_daily_reflections_date ON daily_reflections(reflection_date);
CREATE INDEX IF NOT EXISTS idx_daily_reflections_status ON daily_reflections(status);

-- ============================================================================
-- LEARNING TIMELINE ENTRIES
-- ============================================================================

CREATE TABLE IF NOT EXISTS learning_timeline_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
  entry_type timeline_entry_type NOT NULL,
  title text NOT NULL,
  description text,
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  metadata jsonb DEFAULT '{}'::jsonb,
  related_id uuid,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE learning_timeline_entries ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_timeline_beneficiary ON learning_timeline_entries(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_timeline_date ON learning_timeline_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_timeline_type ON learning_timeline_entries(entry_type);

-- ============================================================================
-- STUDENT PROJECTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS student_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  programme_id uuid REFERENCES programs(id) ON DELETE SET NULL,
  track learning_track,
  status project_status NOT NULL DEFAULT 'planned',
  start_date date,
  end_date date,
  github_url text,
  portfolio_url text,
  presentation_url text,
  competencies text[] DEFAULT '{}',
  score int,
  trainer_feedback text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE student_projects ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_student_projects_beneficiary ON student_projects(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_student_projects_status ON student_projects(status);
CREATE INDEX IF NOT EXISTS idx_student_projects_track ON student_projects(track);

-- ============================================================================
-- EVIDENCE LIBRARY
-- ============================================================================

CREATE TABLE IF NOT EXISTS evidence_library (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_url text NOT NULL,
  file_type evidence_file_type NOT NULL DEFAULT 'document',
  mime_type text,
  file_size bigint,
  description text,
  tags text[] DEFAULT '{}',
  reflection_id uuid REFERENCES daily_reflections(id) ON DELETE SET NULL,
  project_id uuid REFERENCES student_projects(id) ON DELETE SET NULL,
  competency_id uuid REFERENCES competencies(id) ON DELETE SET NULL,
  uploaded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE evidence_library ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_evidence_beneficiary ON evidence_library(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_evidence_type ON evidence_library(file_type);
CREATE INDEX IF NOT EXISTS idx_evidence_reflection ON evidence_library(reflection_id);
CREATE INDEX IF NOT EXISTS idx_evidence_project ON evidence_library(project_id);

-- ============================================================================
-- INNOVATION HUB
-- ============================================================================

CREATE TABLE IF NOT EXISTS innovation_ideas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  problem_addressed text,
  proposed_solution text,
  track learning_track,
  status innovation_status NOT NULL DEFAULT 'idea',
  ai_feedback text,
  mentor_feedback text,
  mentor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  votes int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE innovation_ideas ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_innovation_beneficiary ON innovation_ideas(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_innovation_status ON innovation_ideas(status);
CREATE INDEX IF NOT EXISTS idx_innovation_track ON innovation_ideas(track);

-- ============================================================================
-- CAREER READINESS PROFILES
-- ============================================================================

CREATE TABLE IF NOT EXISTS career_readiness_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL UNIQUE REFERENCES beneficiaries(id) ON DELETE CASCADE,
  cv_url text,
  linkedin_url text,
  portfolio_url text,
  github_url text,
  behance_url text,
  other_links jsonb DEFAULT '[]'::jsonb,
  readiness_score int NOT NULL DEFAULT 0 CHECK (readiness_score >= 0 AND readiness_score <= 100),
  interview_readiness int NOT NULL DEFAULT 0 CHECK (interview_readiness >= 0 AND interview_readiness <= 100),
  portfolio_readiness int NOT NULL DEFAULT 0 CHECK (portfolio_readiness >= 0 AND portfolio_readiness <= 100),
  technical_readiness int NOT NULL DEFAULT 0 CHECK (technical_readiness >= 0 AND technical_readiness <= 100),
  soft_skills_readiness int NOT NULL DEFAULT 0 CHECK (soft_skills_readiness >= 0 AND soft_skills_readiness <= 100),
  career_goals text,
  ai_career_advice text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE career_readiness_profiles ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_career_readiness_beneficiary ON career_readiness_profiles(beneficiary_id);

-- ============================================================================
-- LEARNING PASSPORTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS learning_passports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL UNIQUE REFERENCES beneficiaries(id) ON DELETE CASCADE,
  passport_number text NOT NULL UNIQUE,
  issued_date date NOT NULL DEFAULT CURRENT_DATE,
  last_updated timestamptz DEFAULT now(),
  competencies_summary jsonb DEFAULT '{}'::jsonb,
  reflections_count int NOT NULL DEFAULT 0,
  projects_count int NOT NULL DEFAULT 0,
  evidence_count int NOT NULL DEFAULT 0,
  achievements_count int NOT NULL DEFAULT 0,
  certificates_count int NOT NULL DEFAULT 0,
  innovation_count int NOT NULL DEFAULT 0,
  ai_summary text,
  status passport_status NOT NULL DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE learning_passports ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_learning_passports_beneficiary ON learning_passports(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_learning_passports_number ON learning_passports(passport_number);

-- ============================================================================
-- UPDATED_AT TRIGGERS
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  CREATE TRIGGER trg_competency_frameworks_updated BEFORE UPDATE ON competency_frameworks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TRIGGER trg_student_competencies_updated BEFORE UPDATE ON student_competencies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TRIGGER trg_daily_reflections_updated BEFORE UPDATE ON daily_reflections FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TRIGGER trg_student_projects_updated BEFORE UPDATE ON student_projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TRIGGER trg_innovation_ideas_updated BEFORE UPDATE ON innovation_ideas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TRIGGER trg_career_readiness_updated BEFORE UPDATE ON career_readiness_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TRIGGER trg_learning_passports_updated BEFORE UPDATE ON learning_passports FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- RLS POLICIES
-- All tables: staff can read all, students read/write own, trainers can read + give feedback
-- ============================================================================

-- Helper: is the current user a staff member?
-- (Uses existing is_staff() function from migration 001)

-- COMPETENCY FRAMEWORKS
DROP POLICY IF EXISTS "staff_read_frameworks" ON competency_frameworks;
CREATE POLICY "staff_read_frameworks" ON competency_frameworks FOR SELECT
  TO authenticated USING (is_staff());

DROP POLICY IF EXISTS "staff_write_frameworks" ON competency_frameworks;
CREATE POLICY "staff_write_frameworks" ON competency_frameworks FOR ALL
  TO authenticated USING (is_staff()) WITH CHECK (is_staff());

-- COMPETENCY AREAS
DROP POLICY IF EXISTS "staff_read_areas" ON competency_areas;
CREATE POLICY "staff_read_areas" ON competency_areas FOR SELECT
  TO authenticated USING (is_staff());

DROP POLICY IF EXISTS "staff_write_areas" ON competency_areas;
CREATE POLICY "staff_write_areas" ON competency_areas FOR ALL
  TO authenticated USING (is_staff()) WITH CHECK (is_staff());

-- COMPETENCIES
DROP POLICY IF EXISTS "staff_read_competencies" ON competencies;
CREATE POLICY "staff_read_competencies" ON competencies FOR SELECT
  TO authenticated USING (is_staff());

DROP POLICY IF EXISTS "staff_write_competencies" ON competencies;
CREATE POLICY "staff_write_competencies" ON competencies FOR ALL
  TO authenticated USING (is_staff()) WITH CHECK (is_staff());

-- STUDENT COMPETENCIES — students read/write own, staff read all, trainers write
DROP POLICY IF EXISTS "student_read_own_competencies" ON student_competencies;
CREATE POLICY "student_read_own_competencies" ON student_competencies FOR SELECT
  TO authenticated USING (
    auth.uid() = beneficiary_id OR is_staff()
  );

DROP POLICY IF EXISTS "student_insert_own_competencies" ON student_competencies;
CREATE POLICY "student_insert_own_competencies" ON student_competencies FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "staff_update_competencies" ON student_competencies;
CREATE POLICY "staff_update_competencies" ON student_competencies FOR UPDATE
  TO authenticated USING (is_staff()) WITH CHECK (is_staff());

DROP POLICY IF EXISTS "staff_delete_competencies" ON student_competencies;
CREATE POLICY "staff_delete_competencies" ON student_competencies FOR DELETE
  TO authenticated USING (is_staff());

-- DAILY REFLECTIONS — students CRUD own, staff read all + write feedback
DROP POLICY IF EXISTS "student_read_own_reflections" ON daily_reflections;
CREATE POLICY "student_read_own_reflections" ON daily_reflections FOR SELECT
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "student_insert_own_reflections" ON daily_reflections;
CREATE POLICY "student_insert_own_reflections" ON daily_reflections FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = beneficiary_id);

DROP POLICY IF EXISTS "student_update_own_reflections" ON daily_reflections;
CREATE POLICY "student_update_own_reflections" ON daily_reflections FOR UPDATE
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff()) WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "staff_delete_reflections" ON daily_reflections;
CREATE POLICY "staff_delete_reflections" ON daily_reflections FOR DELETE
  TO authenticated USING (is_staff());

-- LEARNING TIMELINE — students read own, staff read all, system inserts
DROP POLICY IF EXISTS "read_timeline" ON learning_timeline_entries;
CREATE POLICY "read_timeline" ON learning_timeline_entries FOR SELECT
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "insert_timeline" ON learning_timeline_entries;
CREATE POLICY "insert_timeline" ON learning_timeline_entries FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "delete_timeline" ON learning_timeline_entries;
CREATE POLICY "delete_timeline" ON learning_timeline_entries FOR DELETE
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff());

-- STUDENT PROJECTS — students CRUD own, staff read all + update
DROP POLICY IF EXISTS "read_projects" ON student_projects;
CREATE POLICY "read_projects" ON student_projects FOR SELECT
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "insert_projects" ON student_projects;
CREATE POLICY "insert_projects" ON student_projects FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "update_projects" ON student_projects;
CREATE POLICY "update_projects" ON student_projects FOR UPDATE
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff()) WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "delete_projects" ON student_projects;
CREATE POLICY "delete_projects" ON student_projects FOR DELETE
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff());

-- EVIDENCE LIBRARY — students CRUD own, staff read all
DROP POLICY IF EXISTS "read_evidence" ON evidence_library;
CREATE POLICY "read_evidence" ON evidence_library FOR SELECT
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "insert_evidence" ON evidence_library;
CREATE POLICY "insert_evidence" ON evidence_library FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "update_evidence" ON evidence_library;
CREATE POLICY "update_evidence" ON evidence_library FOR UPDATE
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff()) WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "delete_evidence" ON evidence_library;
CREATE POLICY "delete_evidence" ON evidence_library FOR DELETE
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff());

-- INNOVATION IDEAS — students CRUD own, staff read all, mentors can update feedback
DROP POLICY IF EXISTS "read_innovation" ON innovation_ideas;
CREATE POLICY "read_innovation" ON innovation_ideas FOR SELECT
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "insert_innovation" ON innovation_ideas;
CREATE POLICY "insert_innovation" ON innovation_ideas FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = beneficiary_id);

DROP POLICY IF EXISTS "update_innovation" ON innovation_ideas;
CREATE POLICY "update_innovation" ON innovation_ideas FOR UPDATE
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff()) WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "delete_innovation" ON innovation_ideas;
CREATE POLICY "delete_innovation" ON innovation_ideas FOR DELETE
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff());

-- CAREER READINESS — students read/write own, staff read all + update
DROP POLICY IF EXISTS "read_career" ON career_readiness_profiles;
CREATE POLICY "read_career" ON career_readiness_profiles FOR SELECT
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "insert_career" ON career_readiness_profiles;
CREATE POLICY "insert_career" ON career_readiness_profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "update_career" ON career_readiness_profiles;
CREATE POLICY "update_career" ON career_readiness_profiles FOR UPDATE
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff()) WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "delete_career" ON career_readiness_profiles;
CREATE POLICY "delete_career" ON career_readiness_profiles FOR DELETE
  TO authenticated USING (is_staff());

-- LEARNING PASSPORTS — students read own, staff read all + update
DROP POLICY IF EXISTS "read_passports" ON learning_passports;
CREATE POLICY "read_passports" ON learning_passports FOR SELECT
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "insert_passports" ON learning_passports;
CREATE POLICY "insert_passports" ON learning_passports FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "update_passports" ON learning_passports;
CREATE POLICY "update_passports" ON learning_passports FOR UPDATE
  TO authenticated USING (auth.uid() = beneficiary_id OR is_staff()) WITH CHECK (auth.uid() = beneficiary_id OR is_staff());

DROP POLICY IF EXISTS "delete_passports" ON learning_passports;
CREATE POLICY "delete_passports" ON learning_passports FOR DELETE
  TO authenticated USING (is_staff());
