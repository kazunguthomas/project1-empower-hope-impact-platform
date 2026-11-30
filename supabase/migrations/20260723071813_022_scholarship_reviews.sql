/*
# Scholarship Reviews Table

## Purpose
Enables a structured review process for scholarship applications, capturing
individual reviewer assessments with scores, recommendations, and notes.

## New Tables
- `scholarship_reviews`
  - `id` (uuid PK)
  - `application_id` (uuid FK → scholarship_applications, NOT NULL, ON DELETE CASCADE)
  - `reviewer_id` (uuid, nullable, references auth.users)
  - `score` (numeric, nullable) — reviewer's score 0-100
  - `recommendation` (text, NOT NULL, default 'pending') — pending | recommend_approve | recommend_reject | needs_more_info
  - `review_notes` (text, nullable)
  - `created_at` / `updated_at` (timestamptz)

## Security
- RLS enabled on `scholarship_reviews`.
- CRUD policies for `authenticated` users (app has sign-in).
- No data loss: only additive (new table).
*/

CREATE TABLE IF NOT EXISTS scholarship_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES scholarship_applications(id) ON DELETE CASCADE,
  reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  score numeric,
  recommendation text NOT NULL DEFAULT 'pending',
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE scholarship_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_scholarship_reviews" ON scholarship_reviews;
CREATE POLICY "select_scholarship_reviews" ON scholarship_reviews FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_scholarship_reviews" ON scholarship_reviews;
CREATE POLICY "insert_scholarship_reviews" ON scholarship_reviews FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "update_scholarship_reviews" ON scholarship_reviews;
CREATE POLICY "update_scholarship_reviews" ON scholarship_reviews FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "delete_scholarship_reviews" ON scholarship_reviews;
CREATE POLICY "delete_scholarship_reviews" ON scholarship_reviews FOR DELETE
  TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_scholarship_reviews_application_id ON scholarship_reviews(application_id);
