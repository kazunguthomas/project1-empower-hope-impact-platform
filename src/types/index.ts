export type UserRole = 'super_admin' | 'executive' | 'director_programs' | 'program_manager' | 'me_officer' | 'finance_manager' | 'volunteer_coordinator' | 'scholarship_officer' | 'mentor' | 'field_officer' | 'data_clerk' | 'donor' | 'beneficiary' | 'community_manager' | 'admin_manager' | 'operations_manager';

export type PriorityLevel = 'low' | 'medium' | 'high' | 'critical';

export type BeneficiaryStatus = 'active' | 'inactive' | 'graduated' | 'withdrawn';

export type ApplicationStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'withdrawn';

export type ProgramStatus = 'planning' | 'active' | 'completed' | 'suspended';

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export type MilestoneStatus = 'pending' | 'in_progress' | 'achieved' | 'missed';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  avatar_url: string | null;
  date_of_birth: string | null;
  gender: string | null;
  location: string | null;
  is_active: boolean;
  department: string | null;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Beneficiary {
  id: string;
  profile_id: string | null;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  gender: string | null;
  national_id: string | null;
  phone: string | null;
  email: string | null;
  location: string | null;
  county: string | null;
  sub_county: string | null;
  ward: string | null;
  vulnerability_level: PriorityLevel;
  status: BeneficiaryStatus;
  education_level: string | null;
  occupation: string | null;
  household_id: string | null;
  photo_url: string | null;
  registered_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Scholarship {
  id: string;
  name: string;
  description: string | null;
  sponsor_id: string | null;
  amount: number;
  eligibility_criteria: string | null;
  application_deadline: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  sponsor?: Donor | null;
}

export interface Donor {
  id: string;
  profile_id: string | null;
  organization_name: string | null;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  donor_type: string | null;
  total_donated: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScholarshipApplication {
  id: string;
  scholarship_id: string;
  beneficiary_id: string;
  status: ApplicationStatus;
  application_date: string;
  review_notes: string | null;
  reviewed_by: string | null;
  awarded_amount: number | null;
  award_date: string | null;
  created_at: string;
  updated_at: string;
  scholarship?: Scholarship;
  beneficiary?: Beneficiary;
  reviewer?: Profile | null;
  payments?: ScholarshipPayment[];
}

export interface ScholarshipPayment {
  id: string;
  application_id: string;
  amount: number;
  payment_date: string;
  payment_method: string | null;
  reference_number: string | null;
  status: string;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Program {
  id: string;
  name: string;
  description: string | null;
  program_type: string;
  start_date: string | null;
  end_date: string | null;
  status: ProgramStatus;
  budget: number;
  location: string | null;
  objectives: string | null;
  manager_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Enrollment {
  id: string;
  beneficiary_id: string;
  program_id: string;
  status: string;
  enrollment_date: string;
  completion_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary;
  program?: Program;
}

export interface AcademicRecord {
  id: string;
  beneficiary_id: string;
  program_id: string | null;
  term: string | null;
  subject: string;
  score: number | null;
  grade: string | null;
  teacher_comments: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary;
}

export interface Certification {
  id: string;
  beneficiary_id: string;
  program_id: string | null;
  certificate_name: string;
  issuer: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  file_url: string | null;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary;
}

export interface AttendanceRecord {
  id: string;
  beneficiary_id: string;
  program_id: string | null;
  activity_id: string | null;
  attendance_date: string;
  status: AttendanceStatus;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary;
  program?: Program;
}

export interface ProgramMilestone {
  id: string;
  program_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  achieved_date: string | null;
  status: MilestoneStatus;
  progress_percentage: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Outcome {
  id: string;
  program_id: string;
  title: string;
  description: string | null;
  outcome_type: string;
  target_date: string | null;
  achievement_percentage: number;
  status: string;
  evidence: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  program?: Program | null;
}

export interface Activity {
  id: string;
  program_id: string;
  title: string;
  description: string | null;
  activity_date: string;
  location: string | null;
  conducted_by: string | null;
  attendance_count: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface StaffAssignment {
  id: string;
  title: string;
  description: string | null;
  department: string;
  assigned_to: string;
  assigned_by: string;
  priority: PriorityLevel;
  status: string;
  due_date: string | null;
  completed_at: string | null;
  program_id: string | null;
  created_at: string;
  updated_at: string;
  assignee?: Profile | null;
  program?: Program | null;
}

export interface Assessment {
  id: string;
  beneficiary_id: string;
  assessment_type: string;
  assessment_date: string;
  score: number | null;
  vulnerability_level: PriorityLevel | null;
  findings: string | null;
  recommendations: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentRecord {
  id: string;
  beneficiary_id: string;
  document_type: string;
  file_name: string;
  file_url: string | null;
  file_size: number | null;
  created_at: string;
  updated_at: string;
}

export interface Household {
  id: string;
  household_name: string;
  address: string | null;
  county: string | null;
  sub_county: string | null;
  ward: string | null;
  income_level: string | null;
  family_size: number;
  notes: string | null;
  head_of_household_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Mentor {
  id: string;
  profile_id: string;
  specialization: string | null;
  max_mentees: number;
  current_mentee_count: number;
  availability_status: string;
  bio: string | null;
  created_at: string;
  updated_at: string;
  profile?: Profile | null;
}

export interface MentorshipMatch {
  id: string;
  mentor_id: string;
  beneficiary_id: string;
  status: string;
  match_date: string;
  end_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  mentor?: Mentor & { profile?: Profile | null };
  beneficiary?: Beneficiary;
}

export interface MentorshipSession {
  id: string;
  match_id: string;
  session_date: string;
  duration_minutes: number;
  topics_covered: string | null;
  notes: string | null;
  goals_set: string | null;
  next_session_date: string | null;
  conducted_by: string | null;
  created_at: string;
  updated_at: string;
  match?: MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary };
}

export interface MentorshipGoal {
  id: string;
  match_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  status: string;
  completion_percentage: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  match?: MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary };
}

export const MILESTONE_STATUS_LABELS: Record<MilestoneStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  achieved: 'Achieved',
  missed: 'Missed',
};

// ---------------------------------------------------------------------------
// Vocational Training types
// ---------------------------------------------------------------------------
export type CourseCategory = 'technology' | 'business' | 'agriculture' | 'construction' | 'healthcare' | 'hospitality' | 'creative_arts' | 'other';

export const COURSE_CATEGORY_LABELS: Record<string, string> = {
  technology: 'Technology',
  business: 'Business',
  agriculture: 'Agriculture',
  construction: 'Construction',
  healthcare: 'Healthcare',
  hospitality: 'Hospitality',
  creative_arts: 'Creative Arts',
  other: 'Other',
};

export const DEFAULT_COURSES = [
  'Computer Basics', 'Web Development', 'Graphic Design', 'Carpentry',
  'Tailoring', 'Hairdressing', 'Catering', 'Electrical Installation',
  'Plumbing', 'Masonry', 'Welding', 'Photography', 'Bookkeeping',
  'Entrepreneurship', 'Agribusiness', 'First Aid', 'Cooking',
];

export interface VocationalCourse {
  id: string;
  name: string;
  course_code: string;
  description: string | null;
  category: CourseCategory | string;
  duration_weeks: number | null;
  qualification_awarded: string | null;
  accreditation_body: string | null;
  max_students: number | null;
  partner_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  partner?: Partner | null;
}

export interface Cohort {
  id: string;
  name: string;
  course_id: string;
  partner_id: string | null;
  start_date: string | null;
  end_date: string | null;
  registration_deadline: string | null;
  max_capacity: number;
  location: string | null;
  facilitator: string | null;
  status: string;
  vetting_criteria: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  course?: VocationalCourse;
  partner?: Partner | null;
}

export type PartnerType = 'government' | 'ngo' | 'corporate' | 'academic' | 'community' | 'funder' | 'other';

export const PARTNER_TYPE_LABELS: Record<string, string> = {
  government: 'Government',
  ngo: 'NGO',
  corporate: 'Corporate',
  academic: 'Academic',
  community: 'Community',
  funder: 'Funder',
  other: 'Other',
};

export interface Partner {
  id: string;
  name: string;
  partner_type: string;
  category: string | null;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  partnership_start_date: string | null;
  partnership_end_date: string | null;
  status: string;
  partnership_agreement_url: string | null;
  focus_areas: string | null;
  total_contribution: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Volunteer types
// ---------------------------------------------------------------------------
export interface Volunteer {
  id: string;
  profile_id: string | null;
  skills: string[] | null;
  availability: string | null;
  status: string;
  joined_date: string | null;
  total_hours: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  profile?: Profile | null;
}

export interface VolunteerAssignment {
  id: string;
  volunteer_id: string;
  program_id: string | null;
  role: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  volunteer?: Volunteer;
  program?: Program | null;
}

export interface VolunteerAttendance {
  id: string;
  volunteer_id: string;
  assignment_id: string | null;
  attendance_date: string;
  status: string;
  hours_logged: number;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  volunteer?: Volunteer;
  assignment?: VolunteerAssignment | null;
}

export interface VolunteerEvaluation {
  id: string;
  volunteer_id: string;
  evaluation_date: string;
  evaluator_id: string | null;
  rating: number;
  punctuality: number;
  reliability: number;
  teamwork: number;
  initiative: number;
  strengths: string | null;
  areas_for_improvement: string | null;
  overall_feedback: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  volunteer?: Volunteer;
  evaluator?: Profile | null;
}

// ---------------------------------------------------------------------------
// Student Journey types
// ---------------------------------------------------------------------------
export type JourneyStage = 'registration' | 'vetting' | 'enrollment' | 'training' | 'mentorship' | 'employment' | 'graduated' | 'alumni';

export const JOURNEY_STAGES: JourneyStage[] = [
  'registration', 'vetting', 'enrollment', 'training', 'mentorship', 'employment', 'graduated', 'alumni',
];

export const JOURNEY_STAGE_LABELS: Record<string, string> = {
  registration: 'Registration',
  vetting: 'Vetting',
  enrollment: 'Enrollment',
  training: 'Training',
  mentorship: 'Mentorship',
  employment: 'Employment',
  graduated: 'Graduated',
  alumni: 'Alumni',
};

export interface StudentJourney {
  id: string;
  beneficiary_id: string;
  cohort_id: string | null;
  course_id: string | null;
  stage: JourneyStage | string;
  stage_date: string;
  milestone: string | null;
  milestone_status: string | null;
  description: string | null;
  assigned_mentor_id: string | null;
  skills_acquired: string[] | null;
  certification_received: string | null;
  employment_status: string | null;
  income_level: number | null;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary;
  cohort?: Cohort | null;
  course?: VocationalCourse | null;
  mentor?: Mentor | null;
}

// ---------------------------------------------------------------------------
// Reflection Room types
// ---------------------------------------------------------------------------
export type MeetingType = 'standup' | 'retrospective' | 'review' | 'planning' | 'debrief' | 'online' | 'physical' | 'hybrid' | 'other';
export type MeetingStatus = 'scheduled' | 'completed' | 'cancelled' | 'in_progress';
export type RsvpStatus = 'pending' | 'confirmed' | 'declined' | 'attended' | 'no_show' | 'maybe';

export const MEETING_TYPE_LABELS: Record<string, string> = {
  standup: 'Standup',
  retrospective: 'Retrospective',
  review: 'Review',
  planning: 'Planning',
  debrief: 'Debrief',
  online: 'Online',
  physical: 'Physical',
  hybrid: 'Hybrid',
  other: 'Other',
};

export const RSVP_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  declined: 'Declined',
  attended: 'Attended',
  no_show: 'No Show',
};

export interface ReflectionMeeting {
  id: string;
  title: string;
  description: string | null;
  meeting_type: string;
  location: string | null;
  meeting_link: string | null;
  scheduled_date: string;
  start_time: string | null;
  end_time: string | null;
  timezone: string | null;
  status: string;
  organizer_id: string | null;
  partner_id: string | null;
  agenda: string | null;
  max_participants: number | null;
  participants?: ReflectionParticipant[];
  created_at: string;
  updated_at: string;
  organizer?: Profile | null;
  partner?: Partner | null;
}

export interface ReflectionMessage {
  id: string;
  meeting_id: string;
  profile_id: string;
  content: string;
  message_type: string | null;
  created_at: string;
  profile?: Profile | null;
}

export interface ReflectionNote {
  id: string;
  meeting_id: string;
  recorded_by: string | null;
  what_worked_well: string | null;
  challenges: string | null;
  what_can_be_done_better: string | null;
  key_decisions: string | null;
  action_items: string | null;
  participants_summary: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  recorder?: Profile | null;
}

export interface ReflectionParticipant {
  id: string;
  meeting_id: string;
  profile_id: string;
  role: string | null;
  rsvp_status: string;
  joined_at: string | null;
  created_at: string;
  profile?: Profile | null;
}

// ---------------------------------------------------------------------------
// Reports types
// ---------------------------------------------------------------------------
export type ReportType = 'progress' | 'financial' | 'impact' | 'operational' | 'executive' | 'custom' | 'program' | 'incident' | 'staff' | 'beneficiary' | 'donor' | 'partner' | 'monthly' | 'quarterly' | 'annual' | 'other';
export type ReportStatus = 'draft' | 'submitted' | 'reviewed' | 'approved' | 'rejected' | 'under_review' | 'archived';

export const REPORT_TYPE_LABELS: Record<string, string> = {
  progress: 'Progress',
  financial: 'Financial',
  impact: 'Impact',
  operational: 'Operational',
  executive: 'Executive',
  custom: 'Custom',
  program: 'Program',
  incident: 'Incident',
  staff: 'Staff',
  beneficiary: 'Beneficiary',
  donor: 'Donor',
  partner: 'Partner',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annual: 'Annual',
  other: 'Other',
};

export interface Report {
  id: string;
  title: string;
  report_type: string;
  status: string;
  priority: string | null;
  program_id: string | null;
  reporting_period_start: string | null;
  reporting_period_end: string | null;
  summary: string | null;
  body: string | null;
  key_findings: string | null;
  recommendations: string | null;
  budget_implications: string | null;
  attachments_url: string | null;
  submitted_by: string | null;
  reviewed_by: string | null;
  review_notes: string | null;
  reviewed_at: string | null;
  submitted_at: string | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  program?: Program | null;
  submitter?: Profile | null;
  author?: Profile | null;
  reviewer?: Profile | null;
}

// ---------------------------------------------------------------------------
// Staff types
// ---------------------------------------------------------------------------
export type Department = 'program' | 'community' | 'operations' | 'finance' | 'admin' | 'executive';

export const DEPARTMENTS: Department[] = ['program', 'community', 'operations', 'finance', 'admin', 'executive'];

export const DEPARTMENT_LABELS: Record<string, string> = {
  program: 'Program',
  community: 'Community',
  operations: 'Operations',
  finance: 'Finance',
  admin: 'Admin',
  executive: 'Executive',
};

export const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Administrator',
  executive: 'Executive Director',
  director_programs: 'Director of Programs',
  program_manager: 'Program Manager',
  me_officer: 'M&E Officer',
  finance_manager: 'Finance Officer',
  volunteer_coordinator: 'Volunteer Coordinator',
  scholarship_officer: 'Scholarship Officer',
  mentor: 'Mentor',
  field_officer: 'Field Officer',
  data_clerk: 'Data Clerk',
  donor: 'Donor',
  beneficiary: 'Beneficiary',
  community_manager: 'Community Manager',
  admin_manager: 'Admin Manager',
  operations_manager: 'Operations Manager',
};

export interface StaffReport {
  id: string;
  assignment_id: string;
  submitted_by: string | null;
  report_content: string | null;
  report_type: string;
  status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  manager_feedback: string | null;
  created_at: string;
  updated_at: string;
  assignment?: StaffAssignment;
  submitter?: Profile | null;
  author?: Profile | null;
  reviewer?: Profile | null;
}

// ---------------------------------------------------------------------------
// Audit Log
// ---------------------------------------------------------------------------
export interface AuditLog {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
  user?: Profile | null;
}

// ---------------------------------------------------------------------------
// Cohort Application
// ---------------------------------------------------------------------------
export type CohortStatus = 'recruiting' | 'ongoing' | 'completed' | 'cancelled';
export type CohortApplicationStatus = 'pending' | 'vetted' | 'enrolled' | 'rejected' | 'withdrawn';
export type VettingStatus = 'pending' | 'passed' | 'failed' | 'under_review';

export const COHORT_STATUS_LABELS: Record<string, string> = {
  recruiting: 'Recruiting',
  ongoing: 'Ongoing',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export interface CohortApplication {
  id: string;
  cohort_id: string;
  beneficiary_id: string;
  application_date: string;
  status: string;
  vetting_status: string;
  vetting_notes: string | null;
  vetted_by: string | null;
  vetted_at: string | null;
  eligibility_score: number | null;
  education_level: string | null;
  age: number | null;
  location: string | null;
  motivation: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  cohort?: Cohort;
  beneficiary?: Beneficiary;
  vetter?: Profile | null;
}

// ---------------------------------------------------------------------------
// Donations
// ---------------------------------------------------------------------------
export type DonationType = 'one_time' | 'recurring' | 'in_kind' | 'campaign';

export interface Donation {
  id: string;
  donor_id: string | null;
  amount: number;
  donation_type: string;
  donation_date: string;
  payment_method: string | null;
  reference_number: string | null;
  program_id: string | null;
  notes: string | null;
  status: string;
  campaign_id: string | null;
  created_at: string;
  updated_at: string;
  donor?: Donor | null;
  program?: Program | null;
  campaign?: Campaign | null;
}

export interface Campaign {
  id: string;
  name: string;
  description: string | null;
  campaign_type: string;
  target_amount: number;
  raised_amount: number;
  start_date: string | null;
  end_date: string | null;
  status: string;
  managed_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Enterprise
// ---------------------------------------------------------------------------
export interface Enterprise {
  id: string;
  beneficiary_id: string;
  business_name: string;
  business_type: string | null;
  registration_number: string | null;
  sector: string | null;
  location: string | null;
  start_date: string | null;
  status: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary;
}

export interface EnterpriseTraining {
  id: string;
  enterprise_id: string;
  training_name: string;
  training_date: string | null;
  completion_date: string | null;
  status: string;
  facilitator: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  enterprise?: Enterprise;
}

export interface EnterpriseFunding {
  id: string;
  enterprise_id: string;
  amount: number;
  funding_date: string;
  source: string | null;
  funding_type: string | null;
  purpose: string | null;
  status: string;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  enterprise?: Enterprise;
}

export interface EnterprisePerformance {
  id: string;
  enterprise_id: string;
  reporting_period: string;
  revenue: number;
  expenses: number;
  profit: number;
  employees_count: number;
  growth_percentage: number;
  challenges: string | null;
  achievements: string | null;
  status: string;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  enterprise?: Enterprise;
}
// ---------------------------------------------------------------------------
export interface Kpi {
  id: string;
  name: string;
  description: string | null;
  program_id: string | null;
  target_value: number | null;
  unit: string | null;
  frequency: string | null;
  category: string | null;
  created_at: string;
  updated_at: string;
  program?: Program | null;
}

export interface Indicator {
  id: string;
  kpi_id: string | null;
  name: string;
  description: string | null;
  baseline_value: number | null;
  target_value: number | null;
  unit: string | null;
  created_at: string;
  updated_at: string;
  kpi?: Kpi | null;
  measurements?: IndicatorMeasurement[] | null;
}

export interface IndicatorMeasurement {
  id: string;
  indicator_id: string;
  measurement_date: string | null;
  value: number | null;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  indicator?: Indicator | null;
}

// ---------------------------------------------------------------------------
// Marketplace (Jobs)
// ---------------------------------------------------------------------------
export type JobType = 'full_time' | 'part_time' | 'contract' | 'internship' | 'apprenticeship';

export const JOB_TYPE_LABELS: Record<string, string> = {
  full_time: 'Full Time',
  part_time: 'Part Time',
  contract: 'Contract',
  internship: 'Internship',
  apprenticeship: 'Apprenticeship',
};

export interface EmployerJob {
  id: string;
  employer_name: string;
  employer_logo_url: string | null;
  job_title: string;
  job_description: string | null;
  job_type: string;
  salary_range: string | null;
  location: string | null;
  is_remote: boolean | null;
  required_skills: string[] | null;
  required_qualification: string | null;
  application_deadline: string | null;
  vacancies: number | null;
  status: string;
  partner_id: string | null;
  posted_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface JobApplication {
  id: string;
  job_id: string;
  beneficiary_id: string;
  cover_letter?: string | null;
  status?: string;
  applied_date?: string | null;
  application_date?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
  job?: EmployerJob | null;
  beneficiary?: Beneficiary | null;
}

// ---------------------------------------------------------------------------
// Operations
// ---------------------------------------------------------------------------
export type ResourceType = 'financial' | 'human' | 'material' | 'equipment' | 'facility';

export const RESOURCE_TYPE_LABELS: Record<string, string> = {
  financial: 'Financial',
  human: 'Human',
  material: 'Material',
  equipment: 'Equipment',
  facility: 'Facility',
};

export interface ResourceAllocation {
  id: string;
  department: string;
  resource_name: string;
  resource_type: string;
  quantity: number | null;
  unit: string | null;
  unit_cost: number | null;
  total_cost: number | null;
  requested_by: string | null;
  approved_by: string | null;
  status: string;
  priority: string | null;
  needed_by_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DepartmentActivity {
  id: string;
  department: string;
  activity_type: string;
  description: string | null;
  performed_by: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  performer?: Profile | null;
}

// ---------------------------------------------------------------------------
// Operational Rules
// ---------------------------------------------------------------------------
export type RuleCategory = 'policy' | 'procedure' | 'guideline' | 'standard' | 'beneficiary' | 'permissions' | 'mentorship' | 'donor_impact' | 'general' | 'other';

export const RULE_CATEGORY_LABELS: Record<string, string> = {
  policy: 'Policy',
  procedure: 'Procedure',
  guideline: 'Guideline',
  standard: 'Standard',
  beneficiary: 'Beneficiary',
  permissions: 'Permissions',
  mentorship: 'Mentorship',
  donor_impact: 'Donor Impact',
  general: 'General',
  other: 'Other',
};

export interface OperationalRule {
  id: string;
  rule_category: string;
  rule_name: string;
  rule_description: string | null;
  rule_value: Record<string, unknown> | null;
  is_active: boolean;
  priority: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Trainee Admissions
// ---------------------------------------------------------------------------
export type AdmissionStatus = 'pending' | 'approved' | 'rejected';
export type StudyMode = 'full_time' | 'part_time' | 'evening' | 'weekend';

export const ADMISSION_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

export const STUDY_MODE_LABELS: Record<string, string> = {
  full_time: 'Full Time',
  part_time: 'Part Time',
  evening: 'Evening',
  weekend: 'Weekend',
};

export interface TraineeAdmission {
  id: string;
  beneficiary_id: string | null;
  cohort_id: string | null;
  course_id: string | null;
  // Personal
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  gender: string | null;
  national_id: string | null;
  marital_status: string | null;
  // Education
  education_level: string | null;
  school_attended: string | null;
  year_completed: string | null;
  grade_score: string | null;
  other_qualifications: string | null;
  // Course Admission
  course_name: string | null;
  course_code: string | null;
  admission_date: string | null;
  intake_term: string | null;
  study_mode: string;
  expected_completion: string | null;
  // Contact
  phone: string | null;
  email: string | null;
  postal_address: string | null;
  county: string | null;
  sub_county: string | null;
  ward: string | null;
  // Guardian
  guardian_name: string | null;
  guardian_relationship: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  guardian_address: string | null;
  // Emergency
  emergency_contact_name: string | null;
  emergency_contact_relationship: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_address: string | null;
  // Reason
  reason_for_enrolling: string | null;
  // Documents
  has_admission_letter: boolean;
  has_birth_certificate: boolean;
  has_recommendation_letter: boolean;
  has_id_copy: boolean;
  has_transcripts: boolean;
  has_medical_report: boolean;
  other_documents: string | null;
  // Declarations
  trainee_declaration: boolean;
  trainee_signature_date: string | null;
  guardian_declaration: boolean;
  guardian_signature_date: string | null;
  // Official
  approval_status: string;
  approved_by: string | null;
  approval_date: string | null;
  approval_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  // Metadata
  created_by: string | null;
  created_at: string;
  updated_at: string;
  // Relations
  beneficiary?: Beneficiary | null;
  cohort?: Cohort | null;
  course?: VocationalCourse | null;
  approver?: Profile | null;
}

// ---------------------------------------------------------------------------
// Journey Testimonies
// ---------------------------------------------------------------------------
export type TestimonyType = 'experience' | 'recommendation' | 'challenge' | 'achievement' | 'gratitude';

export const TESTIMONY_TYPE_LABELS: Record<string, string> = {
  experience: 'Experience',
  recommendation: 'Recommendation',
  challenge: 'Challenge',
  achievement: 'Achievement',
  gratitude: 'Gratitude',
};

export interface JourneyTestimony {
  id: string;
  beneficiary_id: string;
  journey_id: string | null;
  testimony_type: string;
  stage: string | null;
  title: string | null;
  content: string;
  rating: number | null;
  recommendations: string | null;
  is_published: boolean;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary | null;
  journey?: StudentJourney | null;
  recorder?: Profile | null;
}

// ---------------------------------------------------------------------------
// File Attachments
// ---------------------------------------------------------------------------
export interface FileAttachment {
  id: string;
  entity_type: string;
  entity_id: string;
  file_name: string;
  file_path: string | null;
  file_url: string | null;
  file_type: string | null;
  file_size: number | null;
  description: string | null;
  uploaded_by: string | null;
  created_at: string;
  uploader?: Profile | null;
}

// ---------------------------------------------------------------------------
// EHIMP V3.0 — Competency Framework
// ---------------------------------------------------------------------------
export type CompetencyLevel = 'beginner' | 'intermediate' | 'advanced';
export type CompetencyStatus = 'not_started' | 'in_progress' | 'proficient' | 'mastered';
export type LearningTrack =
  | 'software_development' | 'catering_hospitality' | 'hair_beauty'
  | 'digital_marketing' | 'business_entrepreneurship' | 'photography'
  | 'graphic_design' | 'other';

export const TRACK_LABELS: Record<LearningTrack, string> = {
  software_development: 'Software Development with AI',
  catering_hospitality: 'Catering & Hospitality',
  hair_beauty: 'Hair & Beauty',
  digital_marketing: 'Digital Marketing',
  business_entrepreneurship: 'Business & Entrepreneurship',
  photography: 'Photography',
  graphic_design: 'Graphic Design',
  other: 'Other',
};

export interface CompetencyFramework {
  id: string;
  name: string;
  description: string | null;
  programme_id: string | null;
  track: LearningTrack;
  status: string;
  created_at: string;
  updated_at: string;
  areas?: CompetencyArea[];
}

export interface CompetencyArea {
  id: string;
  framework_id: string;
  name: string;
  description: string | null;
  display_order: number;
  created_at: string;
  competencies?: Competency[];
}

export interface Competency {
  id: string;
  area_id: string;
  name: string;
  description: string | null;
  level: CompetencyLevel;
  criteria: string | null;
  created_at: string;
}

export interface StudentCompetency {
  id: string;
  beneficiary_id: string;
  competency_id: string;
  status: CompetencyStatus;
  evidence_count: number;
  assessor_id: string | null;
  assessed_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  competency?: Competency;
  beneficiary?: Beneficiary;
  assessor?: Profile | null;
}

// ---------------------------------------------------------------------------
// EHIMP V3.0 — Daily Reflections (Heart of the Platform)
// ---------------------------------------------------------------------------
export type ReflectionStatus = 'draft' | 'submitted' | 'reviewed';

export interface DailyReflection {
  id: string;
  beneficiary_id: string;
  reflection_date: string;
  learned_today: string | null;
  stood_out: string | null;
  practical_activity: string | null;
  skills_gained: string | null;
  challenge_faced: string | null;
  solution_found: string | null;
  improve_tomorrow: string | null;
  inspired_real_world_solution: string | null;
  professional_links: Record<string, string>;
  confidence_rating: number | null;
  satisfaction_rating: number | null;
  ai_analysis: Record<string, unknown> | null;
  trainer_feedback: string | null;
  trainer_id: string | null;
  feedback_at: string | null;
  status: ReflectionStatus;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary;
  trainer?: Profile | null;
}

// ---------------------------------------------------------------------------
// EHIMP V3.0 — Learning Timeline
// ---------------------------------------------------------------------------
export type TimelineEntryType =
  | 'reflection' | 'practical' | 'project' | 'achievement'
  | 'assessment' | 'innovation' | 'feedback' | 'milestone';

export const TIMELINE_TYPE_LABELS: Record<TimelineEntryType, string> = {
  reflection: 'Daily Reflection',
  practical: 'Practical Activity',
  project: 'Project',
  achievement: 'Achievement',
  assessment: 'Assessment',
  innovation: 'Innovation Idea',
  feedback: 'Trainer Feedback',
  milestone: 'Milestone',
};

export interface LearningTimelineEntry {
  id: string;
  beneficiary_id: string;
  entry_type: TimelineEntryType;
  title: string;
  description: string | null;
  entry_date: string;
  metadata: Record<string, unknown>;
  related_id: string | null;
  created_at: string;
  beneficiary?: Beneficiary;
}

// ---------------------------------------------------------------------------
// EHIMP V3.0 — Student Projects
// ---------------------------------------------------------------------------
export type ProjectStatus = 'planned' | 'in_progress' | 'completed' | 'presented';

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planned: 'Planned',
  in_progress: 'In Progress',
  completed: 'Completed',
  presented: 'Presented',
};

export interface StudentProject {
  id: string;
  beneficiary_id: string;
  title: string;
  description: string | null;
  programme_id: string | null;
  track: LearningTrack | null;
  status: ProjectStatus;
  start_date: string | null;
  end_date: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  presentation_url: string | null;
  competencies: string[];
  score: number | null;
  trainer_feedback: string | null;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary;
  programme?: Program | null;
}

// ---------------------------------------------------------------------------
// EHIMP V3.0 — Evidence Library
// ---------------------------------------------------------------------------
export type EvidenceFileType = 'photo' | 'video' | 'pdf' | 'document' | 'audio' | 'archive' | 'other';

export const EVIDENCE_TYPE_LABELS: Record<EvidenceFileType, string> = {
  photo: 'Photo',
  video: 'Video',
  pdf: 'PDF',
  document: 'Document',
  audio: 'Audio',
  archive: 'Archive',
  other: 'Other',
};

export interface EvidenceItem {
  id: string;
  beneficiary_id: string;
  file_name: string;
  file_url: string;
  file_type: EvidenceFileType;
  mime_type: string | null;
  file_size: number | null;
  description: string | null;
  tags: string[];
  reflection_id: string | null;
  project_id: string | null;
  competency_id: string | null;
  uploaded_by: string | null;
  created_at: string;
  beneficiary?: Beneficiary;
  uploader?: Profile | null;
}

// ---------------------------------------------------------------------------
// EHIMP V3.0 — Innovation Hub
// ---------------------------------------------------------------------------
export type InnovationStatus = 'idea' | 'draft' | 'prototype' | 'presented' | 'implemented';

export const INNOVATION_STATUS_LABELS: Record<InnovationStatus, string> = {
  idea: 'Idea',
  draft: 'Draft',
  prototype: 'Prototype',
  presented: 'Presented',
  implemented: 'Implemented',
};

export interface InnovationIdea {
  id: string;
  beneficiary_id: string;
  title: string;
  description: string | null;
  problem_addressed: string | null;
  proposed_solution: string | null;
  track: LearningTrack | null;
  status: InnovationStatus;
  ai_feedback: string | null;
  mentor_feedback: string | null;
  mentor_id: string | null;
  votes: number;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary;
  mentor?: Profile | null;
}

// ---------------------------------------------------------------------------
// EHIMP V3.0 — Career Readiness
// ---------------------------------------------------------------------------
export interface CareerReadinessProfile {
  id: string;
  beneficiary_id: string;
  cv_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  github_url: string | null;
  behance_url: string | null;
  other_links: Array<{ label: string; url: string }>;
  readiness_score: number;
  interview_readiness: number;
  portfolio_readiness: number;
  technical_readiness: number;
  soft_skills_readiness: number;
  career_goals: string | null;
  ai_career_advice: string | null;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary;
}

// ---------------------------------------------------------------------------
// EHIMP V3.0 — Learning Passport
// ---------------------------------------------------------------------------
export type PassportStatus = 'active' | 'archived';

export interface LearningPassport {
  id: string;
  beneficiary_id: string;
  passport_number: string;
  issued_date: string;
  last_updated: string;
  competencies_summary: Record<string, unknown>;
  reflections_count: number;
  projects_count: number;
  evidence_count: number;
  achievements_count: number;
  certificates_count: number;
  innovation_count: number;
  ai_summary: string | null;
  status: PassportStatus;
  created_at: string;
  updated_at: string;
  beneficiary?: Beneficiary;
}

// ---------------------------------------------------------------------------
// Auth / Route Access
// ---------------------------------------------------------------------------
export const ROLE_HIERARCHY: Record<string, number> = {
  super_admin: 11,
  executive: 10,
  admin_manager: 9,
  finance_manager: 8,
  operations_manager: 7,
  program_manager: 6,
  community_manager: 5,
  field_officer: 4,
  mentor: 3,
  donor: 2,
  beneficiary: 1,
};

export const ROLE_DESCRIPTIONS: Record<string, string> = {
  super_admin: 'Full system access with all permissions',
  executive: 'Strategic oversight and executive reporting',
  program_manager: 'Manage programs, scholarships, and mentorship',
  community_manager: 'Manage community initiatives and education',
  finance_manager: 'Financial management and payment tracking',
  admin_manager: 'Administrative management and staff oversight',
  operations_manager: 'Operations and resource management',
  field_officer: 'Field operations and beneficiary management',
  mentor: 'Mentorship and guidance for beneficiaries',
  donor: 'View donation history and program impact',
  beneficiary: 'Personal journey and program enrollment',
};

export const ROUTE_ACCESS: Record<string, UserRole[]> = {
  '/dashboard': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'finance_manager', 'operations_manager', 'program_manager', 'me_officer', 'volunteer_coordinator', 'scholarship_officer', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'donor', 'beneficiary'],
  '/beneficiaries': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'me_officer', 'community_manager', 'field_officer', 'mentor', 'data_clerk'],
  '/programs': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'me_officer', 'community_manager', 'field_officer'],
  '/education': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'me_officer', 'community_manager', 'field_officer', 'mentor'],
  '/scholarships': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'finance_manager', 'operations_manager', 'program_manager', 'scholarship_officer', 'field_officer', 'donor'],
  '/mentorship': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'beneficiary'],
  '/vocational-training': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager', 'field_officer'],
  '/cohorts': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager', 'field_officer'],
  '/donors': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'finance_manager'],
  '/donations': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'finance_manager'],
  '/volunteers': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'volunteer_coordinator', 'community_manager'],
  '/partners': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager'],
  '/enterprise': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager'],
  '/marketplace': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'field_officer', 'beneficiary'],
  '/staff': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager'],
  '/operations': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager'],
  '/reports': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'finance_manager', 'operations_manager', 'program_manager', 'me_officer'],
  '/analytics': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'finance_manager', 'operations_manager', 'me_officer'],
  '/evaluation': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'me_officer'],
  '/reflection-room': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager'],
  '/student-journey': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'field_officer', 'mentor', 'beneficiary'],
  '/trainee-admissions': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'field_officer', 'data_clerk', 'beneficiary'],
  '/ai-assistant': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'me_officer', 'volunteer_coordinator', 'scholarship_officer', 'community_manager', 'field_officer', 'mentor', 'data_clerk'],
  '/whatsapp-assistant': ['super_admin', 'executive', 'admin_manager'],
  '/admin': ['super_admin', 'executive', 'admin_manager'],
  '/operational-rules': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager'],
  '/settings': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'finance_manager', 'operations_manager', 'program_manager', 'me_officer', 'volunteer_coordinator', 'scholarship_officer', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'donor', 'beneficiary'],
  '/competency-framework': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'],
  '/daily-reflection': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'],
  '/learning-timeline': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'],
  '/projects': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'],
  '/evidence-library': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'],
  '/innovation-hub': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'],
  '/career-readiness': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'],
  '/learning-passport': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary', 'donor'],
  '/submissions': ['super_admin', 'executive', 'director_programs', 'admin_manager', 'operations_manager', 'program_manager', 'me_officer', 'community_manager', 'field_officer', 'mentor', 'data_clerk'],
};

export const KNOWN_PARTNERS = [
  'Ministry of Education', 'UNICEF', 'USAID', 'World Bank', 'Safaricom Foundation',
  'KCB Foundation', 'Equity Bank', 'Red Cross Kenya', 'AMREF Health Africa',
  'Mastercard Foundation', 'Ford Foundation', 'Aga Khan Foundation',
];
