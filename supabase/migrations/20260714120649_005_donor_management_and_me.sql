/*
# Donor Management and Monitoring & Evaluation Schema

## Overview
1. Donor Management — donor profiles, donations, funded projects, transparency
2. Monitoring & Evaluation — KPIs, indicators, outcomes, impact measurement

## New Tables
### donors
- `id`, `profile_id` (FK), `organization_name`, `contact_person`, `email`, `phone`
- `address`, `donor_type` (individual/organization/corporate/foundation)
- `total_donated` (numeric), `notes`, `created_at`, `updated_at`

### donations
- `id`, `donor_id` (FK), `program_id` (FK, nullable), `amount`, `donation_type` (enum)
- `donation_date`, `payment_method`, `reference_number`, `purpose`, `status`
- `recorded_by` (FK to profiles), `created_at`, `updated_at`

### donor_reports
- Generated impact reports for donors
- `id`, `donor_id` (FK), `report_period`, `report_type`, `content` (jsonb)
- `generated_by` (FK to profiles), `created_at`, `updated_at`

### kpis
- Key Performance Indicators
- `id`, `name`, `description`, `program_id` (FK, nullable), `target_value` (numeric)
- `unit`, `frequency`, `category`, `created_at`, `updated_at`

### indicators
- Measurable indicators tracked over time
- `id`, `kpi_id` (FK), `name`, `description`, `baseline_value` (numeric)
- `target_value` (numeric), `unit`, `created_at`, `updated_at`

### indicator_measurements
- Periodic measurements of indicators
- `id`, `indicator_id` (FK), `measurement_date`, `value` (numeric), `notes`
- `recorded_by` (FK to profiles), `created_at`, `updated_at`

### outcomes
- Program outcomes and impact results
- `id`, `program_id` (FK), `title`, `description`, `outcome_type`
- `target_date`, `achievement_percentage`, `status`, `evidence` (text)
- `recorded_by` (FK to profiles), `created_at`, `updated_at`

## Security
- RLS on all tables
- Staff: full CRUD on all M&E and donor tables
- Donors: read their own donor profile, donations, reports; read program/outcome data
- Beneficiaries: no access to donor financial data
*/

-- ============================================================
-- DONORS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.donors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  organization_name text,
  contact_person text,
  email text,
  phone text,
  address text,
  donor_type text NOT NULL DEFAULT 'individual',
  total_donated numeric(14,2) DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.donors ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER donors_updated_at BEFORE UPDATE ON public.donors
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_donors_email ON public.donors(email);
CREATE INDEX IF NOT EXISTS idx_donors_type ON public.donors(donor_type);

-- ============================================================
-- DONATIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.donations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id uuid NOT NULL REFERENCES public.donors(id) ON DELETE CASCADE,
  program_id uuid REFERENCES public.programs(id) ON DELETE SET NULL,
  amount numeric(14,2) NOT NULL,
  donation_type donation_type NOT NULL DEFAULT 'one_time',
  donation_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_method text,
  reference_number text,
  purpose text,
  status text NOT NULL DEFAULT 'completed',
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER donations_updated_at BEFORE UPDATE ON public.donations
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_donations_donor ON public.donations(donor_id);
CREATE INDEX IF NOT EXISTS idx_donations_program ON public.donations(program_id);
CREATE INDEX IF NOT EXISTS idx_donations_date ON public.donations(donation_date DESC);

-- ============================================================
-- DONOR REPORTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.donor_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id uuid NOT NULL REFERENCES public.donors(id) ON DELETE CASCADE,
  report_period text NOT NULL,
  report_type text NOT NULL DEFAULT 'impact_summary',
  content jsonb,
  generated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.donor_reports ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER donor_reports_updated_at BEFORE UPDATE ON public.donor_reports
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_donor_reports_donor ON public.donor_reports(donor_id);

-- ============================================================
-- KPIS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.kpis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  program_id uuid REFERENCES public.programs(id) ON DELETE CASCADE,
  target_value numeric(12,2),
  unit text,
  frequency text NOT NULL DEFAULT 'monthly',
  category text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.kpis ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER kpis_updated_at BEFORE UPDATE ON public.kpis
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_kpis_program ON public.kpis(program_id);

-- ============================================================
-- INDICATORS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.indicators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kpi_id uuid NOT NULL REFERENCES public.kpis(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  baseline_value numeric(12,2) DEFAULT 0,
  target_value numeric(12,2) DEFAULT 0,
  unit text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.indicators ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER indicators_updated_at BEFORE UPDATE ON public.indicators
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_indicators_kpi ON public.indicators(kpi_id);

-- ============================================================
-- INDICATOR MEASUREMENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.indicator_measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  indicator_id uuid NOT NULL REFERENCES public.indicators(id) ON DELETE CASCADE,
  measurement_date date NOT NULL DEFAULT CURRENT_DATE,
  value numeric(12,2) NOT NULL,
  notes text,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.indicator_measurements ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER indicator_measurements_updated_at BEFORE UPDATE ON public.indicator_measurements
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_measurements_indicator ON public.indicator_measurements(indicator_id);
CREATE INDEX IF NOT EXISTS idx_measurements_date ON public.indicator_measurements(measurement_date DESC);

-- ============================================================
-- OUTCOMES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  outcome_type text NOT NULL DEFAULT 'output',
  target_date date,
  achievement_percentage numeric(5,2) DEFAULT 0,
  status text NOT NULL DEFAULT 'in_progress',
  evidence text,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.outcomes ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER outcomes_updated_at BEFORE UPDATE ON public.outcomes
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_outcomes_program ON public.outcomes(program_id);
CREATE INDEX IF NOT EXISTS idx_outcomes_status ON public.outcomes(status);

-- ============================================================
-- POLICIES: DONORS
-- ============================================================
DROP POLICY IF EXISTS "donors_select_staff" ON public.donors;
CREATE POLICY "donors_select_staff" ON public.donors FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "donors_select_self" ON public.donors;
CREATE POLICY "donors_select_self" ON public.donors FOR SELECT
  TO authenticated USING (auth.uid() = profile_id);

DROP POLICY IF EXISTS "donors_insert_staff" ON public.donors;
CREATE POLICY "donors_insert_staff" ON public.donors FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "donors_update_staff" ON public.donors;
CREATE POLICY "donors_update_staff" ON public.donors FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "donors_update_self" ON public.donors;
CREATE POLICY "donors_update_self" ON public.donors FOR UPDATE
  TO authenticated USING (auth.uid() = profile_id) WITH CHECK (auth.uid() = profile_id);

DROP POLICY IF EXISTS "donors_delete_staff" ON public.donors;
CREATE POLICY "donors_delete_staff" ON public.donors FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: DONATIONS
-- ============================================================
DROP POLICY IF EXISTS "donations_select_staff" ON public.donations;
CREATE POLICY "donations_select_staff" ON public.donations FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "donations_select_donor" ON public.donations;
CREATE POLICY "donations_select_donor" ON public.donations FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.donors d WHERE d.id = donations.donor_id AND d.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "donations_insert_staff" ON public.donations;
CREATE POLICY "donations_insert_staff" ON public.donations FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "donations_update_staff" ON public.donations;
CREATE POLICY "donations_update_staff" ON public.donations FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "donations_delete_staff" ON public.donations;
CREATE POLICY "donations_delete_staff" ON public.donations FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: DONOR REPORTS
-- ============================================================
DROP POLICY IF EXISTS "donor_reports_select_staff" ON public.donor_reports;
CREATE POLICY "donor_reports_select_staff" ON public.donor_reports FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "donor_reports_select_donor" ON public.donor_reports;
CREATE POLICY "donor_reports_select_donor" ON public.donor_reports FOR SELECT
  TO authenticated USING (
  EXISTS (SELECT 1 FROM public.donors d WHERE d.id = donor_reports.donor_id AND d.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "donor_reports_insert_staff" ON public.donor_reports;
CREATE POLICY "donor_reports_insert_staff" ON public.donor_reports FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "donor_reports_update_staff" ON public.donor_reports;
CREATE POLICY "donor_reports_update_staff" ON public.donor_reports FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "donor_reports_delete_staff" ON public.donor_reports;
CREATE POLICY "donor_reports_delete_staff" ON public.donor_reports FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: KPIS
-- ============================================================
DROP POLICY IF EXISTS "kpis_select_staff" ON public.kpis;
CREATE POLICY "kpis_select_staff" ON public.kpis FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "kpis_select_donor" ON public.kpis;
CREATE POLICY "kpis_select_donor" ON public.kpis FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "kpis_insert_staff" ON public.kpis;
CREATE POLICY "kpis_insert_staff" ON public.kpis FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "kpis_update_staff" ON public.kpis;
CREATE POLICY "kpis_update_staff" ON public.kpis FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "kpis_delete_staff" ON public.kpis;
CREATE POLICY "kpis_delete_staff" ON public.kpis FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: INDICATORS
-- ============================================================
DROP POLICY IF EXISTS "indicators_select_staff" ON public.indicators;
CREATE POLICY "indicators_select_staff" ON public.indicators FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "indicators_select_donor" ON public.indicators;
CREATE POLICY "indicators_select_donor" ON public.indicators FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "indicators_insert_staff" ON public.indicators;
CREATE POLICY "indicators_insert_staff" ON public.indicators FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "indicators_update_staff" ON public.indicators;
CREATE POLICY "indicators_update_staff" ON public.indicators FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "indicators_delete_staff" ON public.indicators;
CREATE POLICY "indicators_delete_staff" ON public.indicators FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: INDICATOR MEASUREMENTS
-- ============================================================
DROP POLICY IF EXISTS "measurements_select_staff" ON public.indicator_measurements;
CREATE POLICY "measurements_select_staff" ON public.indicator_measurements FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "measurements_select_donor" ON public.indicator_measurements;
CREATE POLICY "measurements_select_donor" ON public.indicator_measurements FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "measurements_insert_staff" ON public.indicator_measurements;
CREATE POLICY "measurements_insert_staff" ON public.indicator_measurements FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "measurements_update_staff" ON public.indicator_measurements;
CREATE POLICY "measurements_update_staff" ON public.indicator_measurements FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "measurements_delete_staff" ON public.indicator_measurements;
CREATE POLICY "measurements_delete_staff" ON public.indicator_measurements FOR DELETE
  TO authenticated USING (public.is_staff());

-- ============================================================
-- POLICIES: OUTCOMES
-- ============================================================
DROP POLICY IF EXISTS "outcomes_select_staff" ON public.outcomes;
CREATE POLICY "outcomes_select_staff" ON public.outcomes FOR SELECT
  TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "outcomes_select_donor" ON public.outcomes;
CREATE POLICY "outcomes_select_donor" ON public.outcomes FOR SELECT
  TO authenticated USING (public.user_role() = 'donor');

DROP POLICY IF EXISTS "outcomes_insert_staff" ON public.outcomes;
CREATE POLICY "outcomes_insert_staff" ON public.outcomes FOR INSERT
  TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "outcomes_update_staff" ON public.outcomes;
CREATE POLICY "outcomes_update_staff" ON public.outcomes FOR UPDATE
  TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "outcomes_delete_staff" ON public.outcomes;
CREATE POLICY "outcomes_delete_staff" ON public.outcomes FOR DELETE
  TO authenticated USING (public.is_staff());
