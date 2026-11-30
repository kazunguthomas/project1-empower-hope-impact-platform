/*
# Scholarship, Mentorship, Enterprise, Volunteer Schema

## Overview
Creates schema for four growth modules:
1. Scholarships — applications, sponsors, payments, tracking
2. Mentorship — mentor profiles, matching, sessions, goals, notes
3. Enterprise Development — entrepreneur profiles, businesses, training, funding
4. Volunteer Management — registration, skills, assignments, activity tracking

## New Tables
### scholarships
- `id`, `name`, `description`, `sponsor_id` (FK to donors), `amount` (numeric)
- `eligibility_criteria`, `application_deadline`, `status`, `created_at`, `updated_at`

### scholarship_applications
- `id`, `scholarship_id` (FK), `beneficiary_id` (FK), `status` (application_status)
- `application_date`, `review_notes`, `reviewed_by` (FK to profiles)
- `awarded_amount`, `award_date`, `created_at`, `updated_at`

### scholarship_payments
- `id`, `application_id` (FK), `amount`, `payment_date`, `payment_method`
- `reference_number`, `status`, `recorded_by` (FK to profiles), `created_at`, `updated_at`

### mentors
- `id`, `profile_id` (FK to profiles), `specialization`, `max_mentees` (int)
- `current_mentee_count`, `availability_status`, `bio`, `created_at`, `updated_at`

### mentorship_matches
- `id`, `mentor_id` (FK to mentors), `beneficiary_id` (FK), `status`, `match_date`, `end_date`
- `notes`, `created_at`, `updated_at`

### mentorship_sessions
- `id`, `match_id` (FK), `session_date`, `duration_minutes`, `topics_covered`
- `notes`, `goals_set`, `next_session_date`, `conducted_by` (FK to profiles), `created_at`, `updated_at`

### mentorship_goals
- `id`, `match_id` (FK), `title`, `description`, `target_date`, `status`
- `completion_percentage`, `notes`, `created_at`, `updated_at`

### enterprises
- `id`, `beneficiary_id` (FK), `business_name`, `business_type`, `registration_number`
- `sector`, `location`, `start_date`, `status`, `description`, `created_at`, `updated_at`

### enterprise_training
- `id`, `enterprise_id` (FK), `training_name`, `training_date`, `completion_date`
- `status`, `facilitator`, `notes`, `created_at`, `updated_at`

### enterprise_funding
- `id`, `enterprise_id` (FK), `amount`, `funding_date`, `source`, `funding_type`
- `purpose`, `status`, `recorded_by` (FK to profiles), `created_at`, `updated_at`

### volunteers
- `id`, `profile_id` (FK to profiles), `skills` (text[]), `availability`, `status`
- `joined_date`, `total_hours`, `notes`, `created_at`, `updated_at`

### volunteer_assignments
- `id`, `volunteer_id` (FK), `program_id` (FK), `role`, `start_date`, `end_date`
- `status`, `hours_logged`, `notes`, `created_at`, `updated_at`

## Security
- RLS on all tables
- Staff: full CRUD on all tables
- Mentors: read/update their own mentor records, sessions, goals
- Beneficiaries: read their own scholarship applications, mentorship matches/sessions/goals
- Donors: read scholarships and enterprise data (for transparency)
*/

-- ============================================================
-- SCHOLARSHIPS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.scholarships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  sponsor_id uuid,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  eligibility_criteria text,
  application_deadline date,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.scholarships ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER scholarships_updated_at BEFORE UPDATE ON public.scholarships
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_scholarships_status ON public.scholarships(status);

-- ============================================================
-- SCHOLARSHIP APPLICATIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.scholarship_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scholarship_id uuid NOT NULL REFERENCES public.scholarships(id) ON DELETE CASCADE,
  beneficiary_id uuid NOT NULL REFERENCES public.beneficiaries(id) ON DELETE CASCADE,
  status application_status NOT NULL DEFAULT 'pending',
  application_date date NOT NULL DEFAULT CURRENT_DATE,
  review_notes text,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  awarded_amount numeric(12,2),
  award_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.scholarship_applications ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER scholarship_applications_updated_at BEFORE UPDATE ON public.scholarship_applications
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_scholarship_apps_scholarship ON public.scholarship_applications(scholarship_id);
CREATE INDEX IF NOT EXISTS idx_scholarship_apps_beneficiary ON public.scholarship_applications(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_scholarship_apps_status ON public.scholarship_applications(status);

-- ============================================================
-- SCHOLARSHIP PAYMENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.scholarship_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.scholarship_applications(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL,
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_method text,
  reference_number text,
  status text NOT NULL DEFAULT 'pending',
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.scholarship_payments ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER scholarship_payments_updated_at BEFORE UPDATE ON public.scholarship_payments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_scholarship_payments_app ON public.scholarship_payments(application_id);

-- ============================================================
-- MENTORS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.mentors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  specialization text,
  max_mentees int DEFAULT 5,
  current_mentee_count int DEFAULT 0,
  availability_status text NOT NULL DEFAULT 'available',
  bio text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.mentors ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER mentors_updated_at BEFORE UPDATE ON public.mentors
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_mentors_profile ON public.mentors(profile_id);

-- ============================================================
-- MENTORSHIP MATCHES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.mentorship_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id uuid NOT NULL REFERENCES public.mentors(id) ON DELETE CASCADE,
  beneficiary_id uuid NOT NULL REFERENCES public.beneficiaries(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active',
  match_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.mentorship_matches ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER mentorship_matches_updated_at BEFORE UPDATE ON public.mentorship_matches
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_matches_mentor ON public.mentorship_matches(mentor_id);
CREATE INDEX IF NOT EXISTS idx_matches_beneficiary ON public.mentorship_matches(beneficiary_id);

-- ============================================================
-- MENTORSHIP SESSIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.mentorship_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.mentorship_matches(id) ON DELETE CASCADE,
  session_date date NOT NULL DEFAULT CURRENT_DATE,
  duration_minutes int DEFAULT 60,
  topics_covered text,
  notes text,
  goals_set text,
  next_session_date date,
  conducted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.mentorship_sessions ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER mentorship_sessions_updated_at BEFORE UPDATE ON public.mentorship_sessions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_sessions_match ON public.mentorship_sessions(match_id);

-- ============================================================
-- MENTORSHIP GOALS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.mentorship_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.mentorship_matches(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  target_date date,
  status text NOT NULL DEFAULT 'in_progress',
  completion_percentage int DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.mentorship_goals ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER mentorship_goals_updated_at BEFORE UPDATE ON public.mentorship_goals
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_goals_match ON public.mentorship_goals(match_id);

-- ============================================================
-- ENTERPRISES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.enterprises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES public.beneficiaries(id) ON DELETE CASCADE,
  business_name text NOT NULL,
  business_type text,
  registration_number text,
  sector text,
  location text,
  start_date date,
  status text NOT NULL DEFAULT 'active',
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.enterprises ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER enterprises_updated_at BEFORE UPDATE ON public.enterprises
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_enterprises_beneficiary ON public.enterprises(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_enterprises_status ON public.enterprises(status);

-- ============================================================
-- ENTERPRISE TRAINING TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.enterprise_training (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enterprise_id uuid NOT NULL REFERENCES public.enterprises(id) ON DELETE CASCADE,
  training_name text NOT NULL,
  training_date date NOT NULL DEFAULT CURRENT_DATE,
  completion_date date,
  status text NOT NULL DEFAULT 'in_progress',
  facilitator text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.enterprise_training ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER enterprise_training_updated_at BEFORE UPDATE ON public.enterprise_training
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_enterprise_training_ent ON public.enterprise_training(enterprise_id);

-- ============================================================
-- ENTERPRISE FUNDING TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.enterprise_funding (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enterprise_id uuid NOT NULL REFERENCES public.enterprises(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL,
  funding_date date NOT NULL DEFAULT CURRENT_DATE,
  source text,
  funding_type text,
  purpose text,
  status text NOT NULL DEFAULT 'approved',
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.enterprise_funding ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER enterprise_funding_updated_at BEFORE UPDATE ON public.enterprise_funding
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_enterprise_funding_ent ON public.enterprise_funding(enterprise_id);

-- ============================================================
-- VOLUNTEERS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.volunteers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  skills text[] DEFAULT '{}',
  availability text,
  status text NOT NULL DEFAULT 'active',
  joined_date date NOT NULL DEFAULT CURRENT_DATE,
  total_hours numeric(8,2) DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER volunteers_updated_at BEFORE UPDATE ON public.volunteers
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_volunteers_profile ON public.volunteers(profile_id);
CREATE INDEX IF NOT EXISTS idx_volunteers_status ON public.volunteers(status);

-- ============================================================
-- VOLUNTEER ASSIGNMENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.volunteer_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  volunteer_id uuid NOT NULL REFERENCES public.volunteers(id) ON DELETE CASCADE,
  program_id uuid REFERENCES public.programs(id) ON DELETE SET NULL,
  role text,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  status text NOT NULL DEFAULT 'active',
  hours_logged numeric(8,2) DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.volunteer_assignments ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER volunteer_assignments_updated_at BEFORE UPDATE ON public.volunteer_assignments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_volunteer_assignments_volunteer ON public.volunteer_assignments(volunteer_id);
CREATE INDEX IF NOT EXISTS idx_volunteer_assignments_program ON public.volunteer_assignments(program_id);

-- ============================================================
-- POLICIES: SCHOLARSHIPS
-- ============================================================
DROP POLICY IF EXISTS "scholarships_select_staff" ON public.scholarships;
CREATE POLICY "scholarships_select_staff" ON public.scholarships FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "scholarships_select_donor" ON public.scholarships;
CREATE POLICY "scholarships_select_donor" ON public.scholarships FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "scholarships_select_self" ON public.scholarships;
CREATE POLICY "scholarships_select_self" ON public.scholarships FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.scholarship_applications sa WHERE sa.scholarship_id = scholarships.id AND
    EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = sa.beneficiary_id AND b.profile_id = auth.uid()))
  );

DROP POLICY IF EXISTS "scholarships_insert_staff" ON public.scholarships;
CREATE POLICY "scholarships_insert_staff" ON public.scholarships FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "scholarships_update_staff" ON public.scholarships;
CREATE POLICY "scholarships_update_staff" ON public.scholarships FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "scholarships_delete_staff" ON public.scholarships;
CREATE POLICY "scholarships_delete_staff" ON public.scholarships FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: SCHOLARSHIP APPLICATIONS
-- ============================================================
DROP POLICY IF EXISTS "scholarship_apps_select_staff" ON public.scholarship_applications;
CREATE POLICY "scholarship_apps_select_staff" ON public.scholarship_applications FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "scholarship_apps_select_self" ON public.scholarship_applications;
CREATE POLICY "scholarship_apps_select_self" ON public.scholarship_applications FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = scholarship_applications.beneficiary_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "scholarship_apps_insert_staff" ON public.scholarship_applications;
CREATE POLICY "scholarship_apps_insert_staff" ON public.scholarship_applications FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "scholarship_apps_update_staff" ON public.scholarship_applications;
CREATE POLICY "scholarship_apps_update_staff" ON public.scholarship_applications FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "scholarship_apps_delete_staff" ON public.scholarship_applications;
CREATE POLICY "scholarship_apps_delete_staff" ON public.scholarship_applications FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: SCHOLARSHIP PAYMENTS
-- ============================================================
DROP POLICY IF EXISTS "scholarship_payments_select_staff" ON public.scholarship_payments;
CREATE POLICY "scholarship_payments_select_staff" ON public.scholarship_payments FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "scholarship_payments_insert_staff" ON public.scholarship_payments;
CREATE POLICY "scholarship_payments_insert_staff" ON public.scholarship_payments FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "scholarship_payments_update_staff" ON public.scholarship_payments;
CREATE POLICY "scholarship_payments_update_staff" ON public.scholarship_payments FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "scholarship_payments_delete_staff" ON public.scholarship_payments;
CREATE POLICY "scholarship_payments_delete_staff" ON public.scholarship_payments FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: MENTORS
-- ============================================================
DROP POLICY IF EXISTS "mentors_select_staff" ON public.mentors;
CREATE POLICY "mentors_select_staff" ON public.mentors FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "mentors_select_self" ON public.mentors;
CREATE POLICY "mentors_select_self" ON public.mentors FOR SELECT
  TO authenticated USING (auth.uid() = profile_id);

DROP POLICY IF EXISTS "mentors_insert_staff" ON public.mentors;
CREATE POLICY "mentors_insert_staff" ON public.mentors FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "mentors_update_staff" ON public.mentors;
CREATE POLICY "mentors_update_staff" ON public.mentors FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "mentors_update_self" ON public.mentors;
CREATE POLICY "mentors_update_self" ON public.mentors FOR UPDATE
  TO authenticated USING (auth.uid() = profile_id) WITH CHECK (auth.uid() = profile_id);

DROP POLICY IF EXISTS "mentors_delete_staff" ON public.mentors;
CREATE POLICY "mentors_delete_staff" ON public.mentors FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: MENTORSHIP MATCHES
-- ============================================================
DROP POLICY IF EXISTS "matches_select_staff" ON public.mentorship_matches;
CREATE POLICY "matches_select_staff" ON public.mentorship_matches FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "matches_select_mentor" ON public.mentorship_matches;
CREATE POLICY "matches_select_mentor" ON public.mentorship_matches FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.mentors m WHERE m.id = mentorship_matches.mentor_id AND m.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "matches_select_beneficiary" ON public.mentorship_matches;
CREATE POLICY "matches_select_beneficiary" ON public.mentorship_matches FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = mentorship_matches.beneficiary_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "matches_insert_staff" ON public.mentorship_matches;
CREATE POLICY "matches_insert_staff" ON public.mentorship_matches FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "matches_update_staff" ON public.mentorship_matches;
CREATE POLICY "matches_update_staff" ON public.mentorship_matches FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "matches_delete_staff" ON public.mentorship_matches;
CREATE POLICY "matches_delete_staff" ON public.mentorship_matches FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: MENTORSHIP SESSIONS
-- ============================================================
DROP POLICY IF EXISTS "sessions_select_staff" ON public.mentorship_sessions;
CREATE POLICY "sessions_select_staff" ON public.mentorship_sessions FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "sessions_select_mentor" ON public.mentorship_sessions;
CREATE POLICY "sessions_select_mentor" ON public.mentorship_sessions FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.mentorship_matches mm
    JOIN public.mentors m ON m.id = mm.mentor_id
    WHERE mm.id = mentorship_sessions.match_id AND m.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "sessions_select_beneficiary" ON public.mentorship_sessions;
CREATE POLICY "sessions_select_beneficiary" ON public.mentorship_sessions FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.mentorship_matches mm
    JOIN public.beneficiaries b ON b.id = mm.beneficiary_id
    WHERE mm.id = mentorship_sessions.match_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "sessions_insert_staff" ON public.mentorship_sessions;
CREATE POLICY "sessions_insert_staff" ON public.mentorship_sessions FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "sessions_update_staff" ON public.mentorship_sessions;
CREATE POLICY "sessions_update_staff" ON public.mentorship_sessions FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "sessions_delete_staff" ON public.mentorship_sessions;
CREATE POLICY "sessions_delete_staff" ON public.mentorship_sessions FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: MENTORSHIP GOALS
-- ============================================================
DROP POLICY IF EXISTS "goals_select_staff" ON public.mentorship_goals;
CREATE POLICY "goals_select_staff" ON public.mentorship_goals FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "goals_select_mentor" ON public.mentorship_goals;
CREATE POLICY "goals_select_mentor" ON public.mentorship_goals FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.mentorship_matches mm
    JOIN public.mentors m ON m.id = mm.mentor_id
    WHERE mm.id = mentorship_goals.match_id AND m.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "goals_select_beneficiary" ON public.mentorship_goals;
CREATE POLICY "goals_select_beneficiary" ON public.mentorship_goals FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.mentorship_matches mm
    JOIN public.beneficiaries b ON b.id = mm.beneficiary_id
    WHERE mm.id = mentorship_goals.match_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "goals_insert_staff" ON public.mentorship_goals;
CREATE POLICY "goals_insert_staff" ON public.mentorship_goals FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "goals_update_staff" ON public.mentorship_goals;
CREATE POLICY "goals_update_staff" ON public.mentorship_goals FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "goals_delete_staff" ON public.mentorship_goals;
CREATE POLICY "goals_delete_staff" ON public.mentorship_goals FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: ENTERPRISES
-- ============================================================
DROP POLICY IF EXISTS "enterprises_select_staff" ON public.enterprises;
CREATE POLICY "enterprises_select_staff" ON public.enterprises FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "enterprises_select_self" ON public.enterprises;
CREATE POLICY "enterprises_select_self" ON public.enterprises FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.beneficiaries b WHERE b.id = enterprises.beneficiary_id AND b.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "enterprises_select_donor" ON public.enterprises;
CREATE POLICY "enterprises_select_donor" ON public.enterprises FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "enterprises_insert_staff" ON public.enterprises;
CREATE POLICY "enterprises_insert_staff" ON public.enterprises FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "enterprises_update_staff" ON public.enterprises;
CREATE POLICY "enterprises_update_staff" ON public.enterprises FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "enterprises_delete_staff" ON public.enterprises;
CREATE POLICY "enterprises_delete_staff" ON public.enterprises FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: ENTERPRISE TRAINING
-- ============================================================
DROP POLICY IF EXISTS "ent_training_select_staff" ON public.enterprise_training;
CREATE POLICY "ent_training_select_staff" ON public.enterprise_training FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "ent_training_insert_staff" ON public.enterprise_training;
CREATE POLICY "ent_training_insert_staff" ON public.enterprise_training FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "ent_training_update_staff" ON public.enterprise_training;
CREATE POLICY "ent_training_update_staff" ON public.enterprise_training FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "ent_training_delete_staff" ON public.enterprise_training;
CREATE POLICY "ent_training_delete_staff" ON public.enterprise_training FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: ENTERPRISE FUNDING
-- ============================================================
DROP POLICY IF EXISTS "ent_funding_select_staff" ON public.enterprise_funding;
CREATE POLICY "ent_funding_select_staff" ON public.enterprise_funding FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "ent_funding_select_donor" ON public.enterprise_funding;
CREATE POLICY "ent_funding_select_donor" ON public.enterprise_funding FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "ent_funding_insert_staff" ON public.enterprise_funding;
CREATE POLICY "ent_funding_insert_staff" ON public.enterprise_funding FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "ent_funding_update_staff" ON public.enterprise_funding;
CREATE POLICY "ent_funding_update_staff" ON public.enterprise_funding FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "ent_funding_delete_staff" ON public.enterprise_funding;
CREATE POLICY "ent_funding_delete_staff" ON public.enterprise_funding FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: VOLUNTEERS
-- ============================================================
DROP POLICY IF EXISTS "volunteers_select_staff" ON public.volunteers;
CREATE POLICY "volunteers_select_staff" ON public.volunteers FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "volunteers_select_self" ON public.volunteers;
CREATE POLICY "volunteers_select_self" ON public.volunteers FOR SELECT
  TO authenticated USING (auth.uid() = profile_id);

DROP POLICY IF EXISTS "volunteers_insert_staff" ON public.volunteers;
CREATE POLICY "volunteers_insert_staff" ON public.volunteers FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "volunteers_update_staff" ON public.volunteers;
CREATE POLICY "volunteers_update_staff" ON public.volunteers FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "volunteers_delete_staff" ON public.volunteers;
CREATE POLICY "volunteers_delete_staff" ON public.volunteers FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: VOLUNTEER ASSIGNMENTS
-- ============================================================
DROP POLICY IF EXISTS "vol_assign_select_staff" ON public.volunteer_assignments;
CREATE POLICY "vol_assign_select_staff" ON public.volunteer_assignments FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "vol_assign_select_self" ON public.volunteer_assignments;
CREATE POLICY "vol_assign_select_self" ON public.volunteer_assignments FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.volunteers v WHERE v.id = volunteer_assignments.volunteer_id AND v.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "vol_assign_insert_staff" ON public.volunteer_assignments;
CREATE POLICY "vol_assign_insert_staff" ON public.volunteer_assignments FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "vol_assign_update_staff" ON public.volunteer_assignments;
CREATE POLICY "vol_assign_update_staff" ON public.volunteer_assignments FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "vol_assign_delete_staff" ON public.volunteer_assignments;
CREATE POLICY "vol_assign_delete_staff" ON public.volunteer_assignments FOR DELETE
  TO authenticated USING (public.is_staff());
