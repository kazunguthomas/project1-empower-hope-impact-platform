import type { Profile, UserRole } from '../types';
import type { CrudAction } from './audit';

// ---------------------------------------------------------------------------
// Comprehensive CRUD permission matrix
// Each entry defines which roles can create, read, update, or delete records
// for a given resource. Use canCrud() for a single check, or the individual
// canCreate/canRead/canUpdate/canDelete helpers.
// ---------------------------------------------------------------------------

export type ResourceType =
  | 'beneficiaries' | 'programs' | 'enrollments' | 'education' | 'scholarships'
  | 'scholarship_applications' | 'scholarship_payments' | 'mentorship_matches'
  | 'mentorship_sessions' | 'mentorship_goals' | 'volunteers' | 'volunteer_assignments'
  | 'donors' | 'donations' | 'campaigns' | 'enterprises' | 'enterprise_funding'
  | 'partners' | 'vocational_courses' | 'cohorts' | 'cohort_applications'
  | 'student_journeys' | 'journey_testimonies' | 'trainee_admissions'
  | 'reports' | 'staff_assignments' | 'staff_reports' | 'operations_resources'
  | 'operational_rules' | 'reflection_meetings' | 'marketplace_jobs' | 'job_applications'
  | 'profiles' | 'kpis' | 'indicators' | 'attendance' | 'assessments' | 'documents'
  | 'activities' | 'milestones' | 'outcomes' | 'academic_records' | 'certifications'
  | 'file_attachments' | 'audit_logs'
  | 'competency_frameworks' | 'competency_areas' | 'competencies' | 'student_competencies'
  | 'daily_reflections' | 'learning_timeline_entries' | 'student_projects'
  | 'evidence_library' | 'innovation_ideas' | 'career_readiness_profiles'
  | 'learning_passports';

type CrudMatrix = Record<ResourceType, {
  create: UserRole[];
  read: UserRole[];
  update: UserRole[];
  delete: UserRole[];
}>;

const ADMIN_ROLES: UserRole[] = ['super_admin', 'executive', 'admin_manager'];
const STAFF_ROLES: UserRole[] = [...ADMIN_ROLES, 'director_programs', 'program_manager', 'me_officer', 'operations_manager', 'community_manager', 'field_officer', 'data_clerk', 'volunteer_coordinator', 'scholarship_officer'];
const ALL_ROLES: UserRole[] = [...STAFF_ROLES, 'mentor', 'donor', 'beneficiary'];

const CRUD_MATRIX: CrudMatrix = {
  beneficiaries: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'data_clerk'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  programs: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'operations_manager'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'operations_manager'], delete: [...ADMIN_ROLES, 'director_programs'] },
  enrollments: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  education: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  scholarships: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'scholarship_officer', 'finance_manager'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'scholarship_officer', 'finance_manager', 'field_officer', 'donor'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'scholarship_officer', 'finance_manager'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  scholarship_applications: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'scholarship_officer', 'field_officer', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'scholarship_officer', 'field_officer', 'beneficiary', 'donor'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'scholarship_officer'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  scholarship_payments: { create: [...ADMIN_ROLES, 'finance_manager'], read: [...ADMIN_ROLES, 'finance_manager', 'director_programs', 'program_manager'], update: [...ADMIN_ROLES, 'finance_manager'], delete: [...ADMIN_ROLES] },
  mentorship_matches: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'mentor'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  mentorship_sessions: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'mentor'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'mentor', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'mentor'], delete: [...ADMIN_ROLES, 'director_programs'] },
  mentorship_goals: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'mentor'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'mentor', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'mentor'], delete: [...ADMIN_ROLES, 'director_programs'] },
  volunteers: { create: [...ADMIN_ROLES, 'volunteer_coordinator', 'community_manager'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'volunteer_coordinator', 'community_manager', 'operations_manager'], update: [...ADMIN_ROLES, 'volunteer_coordinator', 'community_manager'], delete: [...ADMIN_ROLES, 'volunteer_coordinator'] },
  volunteer_assignments: { create: [...ADMIN_ROLES, 'volunteer_coordinator', 'program_manager', 'community_manager'], read: [...ADMIN_ROLES, 'volunteer_coordinator', 'program_manager', 'community_manager'], update: [...ADMIN_ROLES, 'volunteer_coordinator'], delete: [...ADMIN_ROLES, 'volunteer_coordinator'] },
  donors: { create: [...ADMIN_ROLES, 'finance_manager', 'director_programs'], read: [...ADMIN_ROLES, 'finance_manager', 'director_programs'], update: [...ADMIN_ROLES, 'finance_manager'], delete: [...ADMIN_ROLES] },
  donations: { create: [...ADMIN_ROLES, 'finance_manager'], read: [...ADMIN_ROLES, 'finance_manager', 'director_programs', 'donor'], update: [...ADMIN_ROLES, 'finance_manager'], delete: [...ADMIN_ROLES] },
  campaigns: { create: [...ADMIN_ROLES, 'finance_manager', 'director_programs'], read: [...ADMIN_ROLES, 'finance_manager', 'director_programs', 'donor'], update: [...ADMIN_ROLES, 'finance_manager'], delete: [...ADMIN_ROLES] },
  enterprises: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  enterprise_funding: { create: [...ADMIN_ROLES, 'finance_manager', 'program_manager'], read: [...ADMIN_ROLES, 'finance_manager', 'program_manager'], update: [...ADMIN_ROLES, 'finance_manager'], delete: [...ADMIN_ROLES] },
  partners: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'operations_manager'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'operations_manager'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'operations_manager'], delete: [...ADMIN_ROLES, 'director_programs'] },
  vocational_courses: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  cohorts: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  cohort_applications: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'data_clerk', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  student_journeys: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'mentor', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'mentor', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'mentor'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  journey_testimonies: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'mentor', 'beneficiary'], read: ALL_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager'], delete: [...ADMIN_ROLES, 'director_programs'] },
  trainee_admissions: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'data_clerk', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'data_clerk', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  reports: { create: [...ADMIN_ROLES, 'director_programs', 'finance_manager', 'operations_manager', 'program_manager', 'me_officer'], read: [...ADMIN_ROLES, 'director_programs', 'finance_manager', 'operations_manager', 'program_manager', 'me_officer'], update: [...ADMIN_ROLES, 'director_programs', 'finance_manager', 'operations_manager', 'program_manager', 'me_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  staff_assignments: { create: [...ADMIN_ROLES, 'director_programs', 'operations_manager', 'program_manager'], read: [...ADMIN_ROLES, 'director_programs', 'operations_manager', 'program_manager'], update: [...ADMIN_ROLES, 'director_programs', 'operations_manager', 'program_manager'], delete: [...ADMIN_ROLES, 'director_programs'] },
  staff_reports: { create: [...ADMIN_ROLES, 'director_programs', 'operations_manager', 'program_manager', 'me_officer', 'field_officer'], read: [...ADMIN_ROLES, 'director_programs', 'operations_manager', 'program_manager', 'me_officer'], update: [...ADMIN_ROLES, 'director_programs', 'operations_manager'], delete: [...ADMIN_ROLES, 'director_programs'] },
  operations_resources: { create: [...ADMIN_ROLES, 'operations_manager', 'program_manager'], read: [...ADMIN_ROLES, 'operations_manager', 'program_manager'], update: [...ADMIN_ROLES, 'operations_manager', 'program_manager'], delete: [...ADMIN_ROLES, 'operations_manager'] },
  operational_rules: { create: [...ADMIN_ROLES, 'director_programs', 'operations_manager', 'program_manager'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'operations_manager', 'program_manager'], delete: [...ADMIN_ROLES] },
  reflection_meetings: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'operations_manager'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'operations_manager'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager'], delete: [...ADMIN_ROLES, 'director_programs'] },
  marketplace_jobs: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'operations_manager', 'field_officer'], read: ALL_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  job_applications: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  profiles: { create: [...ADMIN_ROLES], read: ALL_ROLES, update: [...ADMIN_ROLES], delete: ['super_admin'] },
  kpis: { create: [...ADMIN_ROLES, 'director_programs', 'me_officer', 'program_manager'], read: [...ADMIN_ROLES, 'director_programs', 'me_officer', 'program_manager'], update: [...ADMIN_ROLES, 'director_programs', 'me_officer', 'program_manager'], delete: [...ADMIN_ROLES, 'director_programs'] },
  indicators: { create: [...ADMIN_ROLES, 'director_programs', 'me_officer', 'program_manager'], read: [...ADMIN_ROLES, 'director_programs', 'me_officer', 'program_manager'], update: [...ADMIN_ROLES, 'director_programs', 'me_officer', 'program_manager'], delete: [...ADMIN_ROLES, 'director_programs'] },
  attendance: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'data_clerk'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  assessments: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'me_officer', 'field_officer'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'me_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  documents: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'data_clerk'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  activities: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  milestones: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  outcomes: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'me_officer'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'me_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  academic_records: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'data_clerk'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  certifications: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs'] },
  file_attachments: { create: STAFF_ROLES, read: STAFF_ROLES, update: [...ADMIN_ROLES, 'director_programs', 'program_manager'], delete: [...ADMIN_ROLES, 'director_programs'] },
  audit_logs: { create: ALL_ROLES, read: [...ADMIN_ROLES, 'director_programs'], update: ['super_admin'], delete: ['super_admin'] },
  competency_frameworks: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager'], delete: [...ADMIN_ROLES, 'director_programs'] },
  competency_areas: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager'], delete: [...ADMIN_ROLES, 'director_programs'] },
  competencies: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  student_competencies: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  daily_reflections: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'data_clerk', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'beneficiary'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  learning_timeline_entries: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'data_clerk', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  student_projects: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'beneficiary'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  evidence_library: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'data_clerk', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'field_officer', 'beneficiary'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  innovation_ideas: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'beneficiary'], delete: [...ADMIN_ROLES, 'director_programs', 'program_manager'] },
  career_readiness_profiles: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'beneficiary'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'beneficiary'], delete: [...ADMIN_ROLES, 'director_programs'] },
  learning_passports: { create: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager'], read: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager', 'field_officer', 'mentor', 'data_clerk', 'beneficiary', 'donor'], update: [...ADMIN_ROLES, 'director_programs', 'program_manager', 'community_manager'], delete: [...ADMIN_ROLES] },
};

export function canCreate(profile: Profile | null | undefined, resource: ResourceType): boolean {
  if (!profile) return false;
  return CRUD_MATRIX[resource].create.includes(profile.role);
}

export function canRead(profile: Profile | null | undefined, resource: ResourceType): boolean {
  if (!profile) return false;
  return CRUD_MATRIX[resource].read.includes(profile.role);
}

export function canUpdate(profile: Profile | null | undefined, resource: ResourceType): boolean {
  if (!profile) return false;
  return CRUD_MATRIX[resource].update.includes(profile.role);
}

export function canDelete(profile: Profile | null | undefined, resource: ResourceType): boolean {
  if (!profile) return false;
  return CRUD_MATRIX[resource].delete.includes(profile.role);
}

export function canCrud(profile: Profile | null | undefined, resource: ResourceType, action: CrudAction): boolean {
  if (!profile) return false;
  return CRUD_MATRIX[resource][action].includes(profile.role);
}

export function isAdmin(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  return profile.role === 'super_admin' || profile.role === 'executive' || profile.role === 'admin_manager';
}

export function canVetAndEvaluate(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  return profile.role === 'program_manager' && profile.department === 'program';
}

export function canRecruitStudents(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  return canVetAndEvaluate(profile);
}

export function canManageEducation(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  if (profile.role === 'program_manager' && profile.department === 'program') return true;
  if (profile.role === 'field_officer' && profile.department === 'program') return true;
  if (profile.role === 'community_manager' && profile.department === 'community') return true;
  return false;
}

export function canManageMentorship(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  if (profile.role === 'program_manager' && profile.department === 'program') return true;
  if (profile.role === 'field_officer' && profile.department === 'program') return true;
  if (profile.role === 'community_manager' && profile.department === 'community') return true;
  if (profile.role === 'mentor') return true;
  return false;
}

export function canAssignMentor(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  if (profile.role === 'program_manager' && profile.department === 'program') return true;
  if (profile.role === 'field_officer' && profile.department === 'program') return true;
  return false;
}

export function canManageScholarships(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  if (profile.role === 'program_manager' && profile.department === 'program') return true;
  if (profile.role === 'field_officer' && profile.department === 'program') return true;
  if (profile.role === 'finance_manager') return true;
  return false;
}

export function canManagePayments(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  if (profile.role === 'finance_manager') return true;
  return false;
}

export function canReviewApplications(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  if (profile.role === 'program_manager' && profile.department === 'program') return true;
  if (profile.role === 'field_officer' && profile.department === 'program') return true;
  return false;
}

export function canAllocateResources(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  if (profile.role === 'operations_manager') return true;
  if (profile.role === 'program_manager') return true;
  return false;
}

export function canManageFinance(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  if (profile.role === 'finance_manager') return true;
  return false;
}

export function canManageAdministration(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  if (profile.role === 'admin_manager') return true;
  return false;
}

export function isDepartmentManager(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  if (isAdmin(profile)) return true;
  if (profile.role === 'program_manager' && profile.department === 'program') return true;
  if (profile.role === 'community_manager' && profile.department === 'community') return true;
  if (profile.role === 'operations_manager' && profile.department === 'operations') return true;
  if (profile.role === 'finance_manager' && profile.department === 'finance') return true;
  return false;
}
