/*
# Reflection Room — meetings, real-time chat, and structured reflection notes

## Overview
Creates a collaborative space where Empower Hope staff and partners can schedule
reflection meetings (online or physical), chat in real-time during sessions,
and capture structured notes on what worked well, challenges, and improvements.

## New Tables
- reflection_meetings: scheduled reflection sessions (online/physical/hybrid)
- reflection_participants: RSVP tracking for meeting attendees
- reflection_messages: real-time chat messages during live sessions
- reflection_notes: structured reflection notes (what worked, challenges, improvements, decisions, actions)

## Security
All tables RLS enabled. Staff can create/edit; all authenticated can read.
Realtime enabled for reflection_messages and reflection_participants.
*/

CREATE TABLE IF NOT EXISTS reflection_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  meeting_type text NOT NULL DEFAULT 'online',
  location text,
  meeting_link text,
  scheduled_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  timezone text NOT NULL DEFAULT 'Africa/Nairobi',
  status text NOT NULL DEFAULT 'scheduled',
  organizer_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL,
  partner_id uuid REFERENCES partners(id) ON DELETE SET NULL,
  agenda text,
  max_participants int NOT NULL DEFAULT 30,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE reflection_meetings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_reflection_meetings" ON reflection_meetings;
CREATE POLICY "select_reflection_meetings" ON reflection_meetings FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_reflection_meetings" ON reflection_meetings;
CREATE POLICY "insert_reflection_meetings" ON reflection_meetings FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = organizer_id);

DROP POLICY IF EXISTS "update_reflection_meetings" ON reflection_meetings;
CREATE POLICY "update_reflection_meetings" ON reflection_meetings FOR UPDATE TO authenticated
  USING (auth.uid() = organizer_id OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')))
  WITH CHECK (auth.uid() = organizer_id OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')));

DROP POLICY IF EXISTS "delete_reflection_meetings" ON reflection_meetings;
CREATE POLICY "delete_reflection_meetings" ON reflection_meetings FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')));

CREATE INDEX IF NOT EXISTS idx_reflection_meetings_status ON reflection_meetings(status);
CREATE INDEX IF NOT EXISTS idx_reflection_meetings_date ON reflection_meetings(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_reflection_meetings_organizer ON reflection_meetings(organizer_id);
CREATE INDEX IF NOT EXISTS idx_reflection_meetings_partner ON reflection_meetings(partner_id);

CREATE TABLE IF NOT EXISTS reflection_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES reflection_meetings(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'participant',
  rsvp_status text NOT NULL DEFAULT 'pending',
  joined_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(meeting_id, profile_id)
);

ALTER TABLE reflection_participants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_reflection_participants" ON reflection_participants;
CREATE POLICY "select_reflection_participants" ON reflection_participants FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_reflection_participants" ON reflection_participants;
CREATE POLICY "insert_reflection_participants" ON reflection_participants FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = profile_id OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager')));

DROP POLICY IF EXISTS "update_reflection_participants" ON reflection_participants;
CREATE POLICY "update_reflection_participants" ON reflection_participants FOR UPDATE TO authenticated
  USING (auth.uid() = profile_id OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager')))
  WITH CHECK (auth.uid() = profile_id OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager')));

DROP POLICY IF EXISTS "delete_reflection_participants" ON reflection_participants;
CREATE POLICY "delete_reflection_participants" ON reflection_participants FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive', 'program_manager')));

CREATE INDEX IF NOT EXISTS idx_reflection_participants_meeting ON reflection_participants(meeting_id);
CREATE INDEX IF NOT EXISTS idx_reflection_participants_profile ON reflection_participants(profile_id);
CREATE INDEX IF NOT EXISTS idx_reflection_participants_rsvp ON reflection_participants(rsvp_status);

CREATE TABLE IF NOT EXISTS reflection_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES reflection_meetings(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  message_type text NOT NULL DEFAULT 'chat',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE reflection_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_reflection_messages" ON reflection_messages;
CREATE POLICY "select_reflection_messages" ON reflection_messages FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_reflection_messages" ON reflection_messages;
CREATE POLICY "insert_reflection_messages" ON reflection_messages FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = profile_id);

DROP POLICY IF EXISTS "delete_reflection_messages" ON reflection_messages;
CREATE POLICY "delete_reflection_messages" ON reflection_messages FOR DELETE TO authenticated
  USING (auth.uid() = profile_id OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')));

CREATE INDEX IF NOT EXISTS idx_reflection_messages_meeting ON reflection_messages(meeting_id);
CREATE INDEX IF NOT EXISTS idx_reflection_messages_created ON reflection_messages(created_at);

CREATE TABLE IF NOT EXISTS reflection_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES reflection_meetings(id) ON DELETE CASCADE,
  recorded_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL,
  what_worked_well text,
  challenges text,
  what_can_be_done_better text,
  key_decisions text,
  action_items text,
  participants_summary text,
  status text NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE reflection_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_reflection_notes" ON reflection_notes;
CREATE POLICY "select_reflection_notes" ON reflection_notes FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_reflection_notes" ON reflection_notes;
CREATE POLICY "insert_reflection_notes" ON reflection_notes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = recorded_by);

DROP POLICY IF EXISTS "update_reflection_notes" ON reflection_notes;
CREATE POLICY "update_reflection_notes" ON reflection_notes FOR UPDATE TO authenticated
  USING (auth.uid() = recorded_by OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')))
  WITH CHECK (auth.uid() = recorded_by OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')));

DROP POLICY IF EXISTS "delete_reflection_notes" ON reflection_notes;
CREATE POLICY "delete_reflection_notes" ON reflection_notes FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'executive')));

CREATE INDEX IF NOT EXISTS idx_reflection_notes_meeting ON reflection_notes(meeting_id);
CREATE INDEX IF NOT EXISTS idx_reflection_notes_status ON reflection_notes(status);

ALTER PUBLICATION supabase_realtime ADD TABLE reflection_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE reflection_participants;
