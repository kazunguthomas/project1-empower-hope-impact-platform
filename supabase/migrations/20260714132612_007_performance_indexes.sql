CREATE INDEX IF NOT EXISTS idx_beneficiaries_status ON beneficiaries(status);
CREATE INDEX IF NOT EXISTS idx_beneficiaries_county ON beneficiaries(county);
CREATE INDEX IF NOT EXISTS idx_beneficiaries_registered_by ON beneficiaries(registered_by);
CREATE INDEX IF NOT EXISTS idx_beneficiaries_profile_id ON beneficiaries(profile_id);
CREATE INDEX IF NOT EXISTS idx_beneficiaries_vulnerability ON beneficiaries(vulnerability_level);

CREATE INDEX IF NOT EXISTS idx_assessments_beneficiary_id ON assessments(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_assessments_date ON assessments(assessment_date);

CREATE INDEX IF NOT EXISTS idx_documents_beneficiary_id ON documents(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_households_county ON households(county);

CREATE INDEX IF NOT EXISTS idx_programs_status ON programs(status);
CREATE INDEX IF NOT EXISTS idx_programs_type ON programs(program_type);
CREATE INDEX IF NOT EXISTS idx_programs_manager_id ON programs(manager_id);

CREATE INDEX IF NOT EXISTS idx_enrollments_program_id ON enrollments(program_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_beneficiary_id ON enrollments(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_status ON enrollments(status);

CREATE INDEX IF NOT EXISTS idx_scholarships_status ON scholarships(status);
CREATE INDEX IF NOT EXISTS idx_scholarship_applications_scholarship_id ON scholarship_applications(scholarship_id);
CREATE INDEX IF NOT EXISTS idx_scholarship_applications_beneficiary_id ON scholarship_applications(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_scholarship_applications_status ON scholarship_applications(status);
CREATE INDEX IF NOT EXISTS idx_scholarship_payments_application_id ON scholarship_payments(application_id);

CREATE INDEX IF NOT EXISTS idx_mentors_availability ON mentors(availability_status);
CREATE INDEX IF NOT EXISTS idx_mentorship_matches_mentor_id ON mentorship_matches(mentor_id);
CREATE INDEX IF NOT EXISTS idx_mentorship_matches_beneficiary_id ON mentorship_matches(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_mentorship_matches_status ON mentorship_matches(status);
CREATE INDEX IF NOT EXISTS idx_mentorship_sessions_match_id ON mentorship_sessions(match_id);
CREATE INDEX IF NOT EXISTS idx_mentorship_sessions_date ON mentorship_sessions(session_date);
CREATE INDEX IF NOT EXISTS idx_mentorship_goals_match_id ON mentorship_goals(match_id);

CREATE INDEX IF NOT EXISTS idx_enterprises_status ON enterprises(status);
CREATE INDEX IF NOT EXISTS idx_enterprises_beneficiary_id ON enterprises(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_enterprise_training_enterprise_id ON enterprise_training(enterprise_id);
CREATE INDEX IF NOT EXISTS idx_enterprise_funding_enterprise_id ON enterprise_funding(enterprise_id);

CREATE INDEX IF NOT EXISTS idx_volunteers_status ON volunteers(status);
CREATE INDEX IF NOT EXISTS idx_volunteer_assignments_volunteer_id ON volunteer_assignments(volunteer_id);
CREATE INDEX IF NOT EXISTS idx_volunteer_assignments_program_id ON volunteer_assignments(program_id);

CREATE INDEX IF NOT EXISTS idx_donors_donor_type ON donors(donor_type);
CREATE INDEX IF NOT EXISTS idx_donors_profile_id ON donors(profile_id);
CREATE INDEX IF NOT EXISTS idx_donations_donor_id ON donations(donor_id);
CREATE INDEX IF NOT EXISTS idx_donations_program_id ON donations(program_id);
CREATE INDEX IF NOT EXISTS idx_donations_date ON donations(donation_date);
CREATE INDEX IF NOT EXISTS idx_donations_status ON donations(status);

CREATE INDEX IF NOT EXISTS idx_academic_records_beneficiary_id ON academic_records(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_attendance_beneficiary_id ON attendance(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_attendance_program_id ON attendance(program_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(attendance_date);
CREATE INDEX IF NOT EXISTS idx_certifications_beneficiary_id ON certifications(beneficiary_id);

CREATE INDEX IF NOT EXISTS idx_kpis_category ON kpis(category);
CREATE INDEX IF NOT EXISTS idx_kpis_program_id ON kpis(program_id);
CREATE INDEX IF NOT EXISTS idx_indicators_kpi_id ON indicators(kpi_id);
CREATE INDEX IF NOT EXISTS idx_indicator_measurements_indicator_id ON indicator_measurements(indicator_id);
CREATE INDEX IF NOT EXISTS idx_indicator_measurements_date ON indicator_measurements(measurement_date);

CREATE INDEX IF NOT EXISTS idx_outcomes_program_id ON outcomes(program_id);
CREATE INDEX IF NOT EXISTS idx_activities_program_id ON activities(program_id);
CREATE INDEX IF NOT EXISTS idx_progress_records_beneficiary_id ON progress_records(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_progress_records_program_id ON progress_records(program_id);
CREATE INDEX IF NOT EXISTS idx_donor_reports_donor_id ON donor_reports(donor_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON profiles(is_active);
