/*
# Attendance Records Table

## Purpose
Enables attendance tracking for students in education programs. Each record
captures whether a specific beneficiary attended a specific activity/session,
along with the date and optional notes.

## New Tables
- `attendance_records`
  - `id` (uuid PK)
  - `beneficiary_id` (uuid FK → beneficiaries, NOT NULL)
  - `program_id` (uuid FK → programs, nullable)
  - `activity_id` (uuid FK → activities, nullable)
  - `attendance_date` (date, NOT NULL, default CURRENT_DATE)
  - `status` (text, NOT NULL, default 'present') — present | absent | late | excused
  - `notes` (text, nullable)
  - `recorded_by` (uuid, nullable, references auth.users)
  - `created_at` / `updated_at` (timestamptz)

## Security
- RLS enabled on `attendance_records`.
- CRUD policies for `authenticated` users (app has sign-in).
- No data loss: only additive (new table).
*/

CREATE TABLE IF NOT EXISTS attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
  program_id uuid REFERENCES programs(id) ON DELETE SET NULL,
  activity_id uuid REFERENCES activities(id) ON DELETE SET NULL,
  attendance_date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'present',
  notes text,
  recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_attendance_records" ON attendance_records;
CREATE POLICY "select_attendance_records" ON attendance_records FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_attendance_records" ON attendance_records;
CREATE POLICY "insert_attendance_records" ON attendance_records FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "update_attendance_records" ON attendance_records;
CREATE POLICY "update_attendance_records" ON attendance_records FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "delete_attendance_records" ON attendance_records;
CREATE POLICY "delete_attendance_records" ON attendance_records FOR DELETE
  TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_attendance_records_beneficiary_id ON attendance_records(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_program_id ON attendance_records(program_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_date ON attendance_records(attendance_date);
