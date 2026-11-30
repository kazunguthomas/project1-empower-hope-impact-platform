import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { StatCard } from '../components/StatCard';
import { FileAttachments } from '../components/FileAttachments';
import {
  Plus, Search, User, ClipboardCheck, Download, Printer, CheckCircle,
  XCircle, Clock, ChevronRight, FileText, UserCheck, Phone, MapPin,
  GraduationCap, Users, Shield, Heart,
} from 'lucide-react';
import type {
  TraineeAdmission, Beneficiary, Cohort, VocationalCourse,
  AdmissionStatus, StudyMode,
} from '../types';
import {
  ADMISSION_STATUS_LABELS, STUDY_MODE_LABELS,
} from '../types';

const ORG_NAME = 'Empower & Hope Foundation';
const ORG_LOGO_URL = '/empower-hope-logo.svg';

export function TraineeAdmissionsPage() {
  const { profile } = useAuth();
  const [admissions, setAdmissions] = useState<TraineeAdmission[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [courses, setCourses] = useState<VocationalCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [selectedAdmission, setSelectedAdmission] = useState<TraineeAdmission | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const results = await Promise.allSettled([
      supabase.from('trainee_admissions')
        .select('*, beneficiary:beneficiaries(*), cohort:cohorts(*), course:vocational_courses(*), approver:profiles!approved_by(*)')
        .order('created_at', { ascending: false }),
      supabase.from('beneficiaries').select('*').order('first_name'),
      supabase.from('cohorts').select('*').order('name'),
      supabase.from('vocational_courses').select('*').order('name'),
    ]);
    const [admRes, benRes, coRes, courseRes] = results;
    setAdmissions((admRes.status === 'fulfilled' ? admRes.value.data : []) as TraineeAdmission[]);
    setBeneficiaries((benRes.status === 'fulfilled' ? benRes.value.data : []) as Beneficiary[]);
    setCohorts((coRes.status === 'fulfilled' ? coRes.value.data : []) as Cohort[]);
    setCourses((courseRes.status === 'fulfilled' ? courseRes.value.data : []) as VocationalCourse[]);
    if (results.some(r => r.status === 'rejected' || (r.status === 'fulfilled' && r.value.error))) {
      setError('Failed to load admission data');
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const filtered = admissions.filter((a) => {
    if (statusFilter !== 'all' && a.approval_status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const name = `${a.first_name} ${a.last_name}`.toLowerCase();
      const national = a.national_id?.toLowerCase() || '';
      const course = a.course_name?.toLowerCase() || '';
      return name.includes(q) || national.includes(q) || course.includes(q);
    }
    return true;
  });

  const handleRowClick = (a: TraineeAdmission) => {
    setSelectedAdmission(a);
    setShowDetail(true);
  };

  const columns = [
    {
      key: 'name', label: 'Trainee', sortable: true,
      sortValue: (a: TraineeAdmission) => `${a.first_name} ${a.last_name}`,
      render: (a: TraineeAdmission) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center">
            <User className="w-4 h-4" />
          </div>
          <div>
            <p className="font-medium text-earth-800">{a.first_name} {a.last_name}</p>
            {a.national_id && <p className="text-xs text-earth-500">ID: {a.national_id}</p>}
          </div>
        </div>
      ),
    },
    { key: 'course_name', label: 'Course', sortable: true, sortValue: (a: TraineeAdmission) => a.course_name || '', render: (a: TraineeAdmission) => <span className="text-earth-600">{a.course_name || '—'}</span> },
    { key: 'admission_date', label: 'Admission Date', sortable: true, sortValue: (a: TraineeAdmission) => a.admission_date || '', render: (a: TraineeAdmission) => <span className="text-earth-600">{a.admission_date || '—'}</span> },
    { key: 'study_mode', label: 'Mode', render: (a: TraineeAdmission) => <span className="text-earth-600">{STUDY_MODE_LABELS[a.study_mode] || a.study_mode}</span> },
    { key: 'approval_status', label: 'Status', render: (a: TraineeAdmission) => <AdmissionStatusBadge status={a.approval_status} /> },
    { key: 'action', label: '', render: () => <ChevronRight className="w-4 h-4 text-earth-400" /> },
  ];

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Trainee Admissions</h1>
          <p className="text-earth-500 text-sm mt-0.5">{admissions.length} admission records</p>
        </div>
        <button onClick={() => setShowForm(true)} className="btn-primary">
          <Plus className="w-4 h-4" /> New Admission
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Applications" value={admissions.length} icon={<ClipboardCheck className="w-5 h-5" />} color="brand" />
        <StatCard label="Pending" value={admissions.filter(a => a.approval_status === 'pending').length} icon={<Clock className="w-5 h-5" />} color="accent" />
        <StatCard label="Approved" value={admissions.filter(a => a.approval_status === 'approved').length} icon={<CheckCircle className="w-5 h-5" />} color="success" />
        <StatCard label="Rejected" value={admissions.filter(a => a.approval_status === 'rejected').length} icon={<XCircle className="w-5 h-5" />} color="error" />
      </div>

      <div className="card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
          <input type="text" placeholder="Search by name, ID, or course..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input md:w-48">
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState icon={<ClipboardCheck className="w-8 h-8" />} title="No admission records found" message="Create a new admission to get started." />
        </div>
      ) : (
        <DataTable data={filtered} columns={columns} onRowClick={handleRowClick} emptyMessage="No admission records match your filters" />
      )}

      {showForm && (
        <AdmissionFormModal
          beneficiaries={beneficiaries}
          cohorts={cohorts}
          courses={courses}
          createdBy={profile?.id}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); loadData(); }}
        />
      )}

      {showDetail && selectedAdmission && (
        <AdmissionDetailModal
          admission={selectedAdmission}
          isAdmin={profile?.role === 'super_admin' || profile?.role === 'executive' || profile?.role === 'admin_manager' || profile?.role === 'program_manager'}
          currentUserId={profile?.id}
          onClose={() => { setShowDetail(false); setSelectedAdmission(null); }}
          onUpdated={loadData}
        />
      )}
    </div>
  );
}

// ============================================================
// Admission Status Badge
// ============================================================
function AdmissionStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    pending: 'badge bg-warning-50 text-warning-700 border-warning-200',
    approved: 'badge bg-success-50 text-success-700 border-success-200',
    rejected: 'badge bg-error-50 text-error-700 border-error-200',
  };
  return <span className={styles[status] || styles.pending}>{ADMISSION_STATUS_LABELS[status] || status}</span>;
}

// ============================================================
// Admission Form Modal (multi-section)
// ============================================================
function AdmissionFormModal({
  beneficiaries, cohorts, courses, createdBy, onClose, onSaved,
}: {
  beneficiaries: Beneficiary[];
  cohorts: Cohort[];
  courses: VocationalCourse[];
  createdBy?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    beneficiary_id: '',
    cohort_id: '',
    course_id: '',
    // Personal
    first_name: '', last_name: '', date_of_birth: '', gender: '', national_id: '', marital_status: '',
    // Education
    education_level: '', school_attended: '', year_completed: '', grade_score: '', other_qualifications: '',
    // Course
    course_name: '', course_code: '', admission_date: new Date().toISOString().slice(0, 10), intake_term: '', study_mode: 'full_time', expected_completion: '',
    // Contact
    phone: '', email: '', postal_address: '', county: '', sub_county: '', ward: '',
    // Guardian
    guardian_name: '', guardian_relationship: '', guardian_phone: '', guardian_email: '', guardian_address: '',
    // Emergency
    emergency_contact_name: '', emergency_contact_relationship: '', emergency_contact_phone: '', emergency_contact_address: '',
    // Reason
    reason_for_enrolling: '',
    // Documents
    has_admission_letter: false, has_birth_certificate: false, has_recommendation_letter: false, has_id_copy: false, has_transcripts: false, has_medical_report: false, other_documents: '',
    // Declarations
    trainee_declaration: false, trainee_signature_date: '', guardian_declaration: false, guardian_signature_date: '',
  });

  const setField = (field: string, value: string | boolean) => setForm(prev => ({ ...prev, [field]: value }));

  const handleBeneficiarySelect = (id: string) => {
    setField('beneficiary_id', id);
    const ben = beneficiaries.find(b => b.id === id);
    if (ben) {
      setForm(prev => ({
        ...prev,
        beneficiary_id: id,
        first_name: ben.first_name || prev.first_name,
        last_name: ben.last_name || prev.last_name,
        phone: ben.phone || prev.phone,
        email: ben.email || prev.email,
        date_of_birth: ben.date_of_birth || prev.date_of_birth,
        gender: ben.gender || prev.gender,
      }));
    }
  };

  const handleCourseSelect = (id: string) => {
    setField('course_id', id);
    const course = courses.find(c => c.id === id);
    if (course) {
      setForm(prev => ({ ...prev, course_id: id, course_name: course.name, course_code: course.course_code || '' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    if (!form.trainee_declaration) {
      setError('Trainee declaration must be checked before submitting.');
      setSaving(false);
      return;
    }
    if (!form.guardian_declaration) {
      setError('Guardian declaration must be checked before submitting.');
      setSaving(false);
      return;
    }

    const { error: insertError } = await supabase.from('trainee_admissions').insert({
      beneficiary_id: form.beneficiary_id || null,
      cohort_id: form.cohort_id || null,
      course_id: form.course_id || null,
      first_name: form.first_name,
      last_name: form.last_name,
      date_of_birth: form.date_of_birth || null,
      gender: form.gender || null,
      national_id: form.national_id || null,
      marital_status: form.marital_status || null,
      education_level: form.education_level || null,
      school_attended: form.school_attended || null,
      year_completed: form.year_completed || null,
      grade_score: form.grade_score || null,
      other_qualifications: form.other_qualifications || null,
      course_name: form.course_name || null,
      course_code: form.course_code || null,
      admission_date: form.admission_date || null,
      intake_term: form.intake_term || null,
      study_mode: form.study_mode,
      expected_completion: form.expected_completion || null,
      phone: form.phone || null,
      email: form.email || null,
      postal_address: form.postal_address || null,
      county: form.county || null,
      sub_county: form.sub_county || null,
      ward: form.ward || null,
      guardian_name: form.guardian_name || null,
      guardian_relationship: form.guardian_relationship || null,
      guardian_phone: form.guardian_phone || null,
      guardian_email: form.guardian_email || null,
      guardian_address: form.guardian_address || null,
      emergency_contact_name: form.emergency_contact_name || null,
      emergency_contact_relationship: form.emergency_contact_relationship || null,
      emergency_contact_phone: form.emergency_contact_phone || null,
      emergency_contact_address: form.emergency_contact_address || null,
      reason_for_enrolling: form.reason_for_enrolling || null,
      has_admission_letter: form.has_admission_letter,
      has_birth_certificate: form.has_birth_certificate,
      has_recommendation_letter: form.has_recommendation_letter,
      has_id_copy: form.has_id_copy,
      has_transcripts: form.has_transcripts,
      has_medical_report: form.has_medical_report,
      other_documents: form.other_documents || null,
      trainee_declaration: form.trainee_declaration,
      trainee_signature_date: form.trainee_signature_date || null,
      guardian_declaration: form.guardian_declaration,
      guardian_signature_date: form.guardian_signature_date || null,
      created_by: createdBy || null,
    });

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
    } else {
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="Trainee Registration & Admission Form" size="xl">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Section 1: Personal Information */}
        <FormSection icon={<User className="w-4 h-4" />} title="Section 1: Personal Information">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="label">Link to Beneficiary</label>
              <select value={form.beneficiary_id} onChange={(e) => handleBeneficiarySelect(e.target.value)} className="input">
                <option value="">— Select existing beneficiary —</option>
                {beneficiaries.map(b => <option key={b.id} value={b.id}>{b.first_name} {b.last_name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">First Name *</label>
              <input required value={form.first_name} onChange={(e) => setField('first_name', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Last Name *</label>
              <input required value={form.last_name} onChange={(e) => setField('last_name', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Date of Birth</label>
              <input type="date" value={form.date_of_birth} onChange={(e) => setField('date_of_birth', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Gender</label>
              <select value={form.gender} onChange={(e) => setField('gender', e.target.value)} className="input">
                <option value="">Select</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="label">National ID</label>
              <input value={form.national_id} onChange={(e) => setField('national_id', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Marital Status</label>
              <select value={form.marital_status} onChange={(e) => setField('marital_status', e.target.value)} className="input">
                <option value="">Select</option>
                <option value="single">Single</option>
                <option value="married">Married</option>
                <option value="divorced">Divorced</option>
                <option value="widowed">Widowed</option>
              </select>
            </div>
          </div>
        </FormSection>

        {/* Section 2: Education Background */}
        <FormSection icon={<GraduationCap className="w-4 h-4" />} title="Section 2: Education Background">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="label">Education Level</label>
              <select value={form.education_level} onChange={(e) => setField('education_level', e.target.value)} className="input">
                <option value="">Select</option>
                <option value="primary">Primary</option>
                <option value="secondary">Secondary (O-Level)</option>
                <option value="a_level">A-Level</option>
                <option value="certificate">Certificate</option>
                <option value="diploma">Diploma</option>
                <option value="degree">Degree</option>
                <option value="none">None</option>
              </select>
            </div>
            <div>
              <label className="label">School/Institution Attended</label>
              <input value={form.school_attended} onChange={(e) => setField('school_attended', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Year Completed</label>
              <input value={form.year_completed} onChange={(e) => setField('year_completed', e.target.value)} className="input" placeholder="e.g. 2023" />
            </div>
            <div>
              <label className="label">Grade/Score</label>
              <input value={form.grade_score} onChange={(e) => setField('grade_score', e.target.value)} className="input" placeholder="e.g. B+, 320 points" />
            </div>
            <div className="col-span-2">
              <label className="label">Other Qualifications</label>
              <input value={form.other_qualifications} onChange={(e) => setField('other_qualifications', e.target.value)} className="input" placeholder="e.g. Computer packages, driving license" />
            </div>
          </div>
        </FormSection>

        {/* Section 3: Course Admission Details */}
        <FormSection icon={<ClipboardCheck className="w-4 h-4" />} title="Section 3: Course Admission Details">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="label">Select Course</label>
              <select value={form.course_id} onChange={(e) => handleCourseSelect(e.target.value)} className="input">
                <option value="">— Select course —</option>
                {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Course Name</label>
              <input value={form.course_name} onChange={(e) => setField('course_name', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Course Code</label>
              <input value={form.course_code} onChange={(e) => setField('course_code', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Admission Date *</label>
              <input type="date" required value={form.admission_date} onChange={(e) => setField('admission_date', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Intake/Term</label>
              <input value={form.intake_term} onChange={(e) => setField('intake_term', e.target.value)} className="input" placeholder="e.g. Jan 2025 Intake" />
            </div>
            <div>
              <label className="label">Study Mode</label>
              <select value={form.study_mode} onChange={(e) => setField('study_mode', e.target.value)} className="input">
                {Object.entries(STUDY_MODE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Expected Completion</label>
              <input type="date" value={form.expected_completion} onChange={(e) => setField('expected_completion', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Cohort</label>
              <select value={form.cohort_id} onChange={(e) => setField('cohort_id', e.target.value)} className="input">
                <option value="">— No cohort —</option>
                {cohorts.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
        </FormSection>

        {/* Section 4: Trainee Contact Details */}
        <FormSection icon={<Phone className="w-4 h-4" />} title="Section 4: Trainee Contact Details">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="label">Phone Number</label>
              <input value={form.phone} onChange={(e) => setField('phone', e.target.value)} className="input" placeholder="07XX XXX XXX" />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Postal Address</label>
              <input value={form.postal_address} onChange={(e) => setField('postal_address', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">County</label>
              <input value={form.county} onChange={(e) => setField('county', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Sub-County</label>
              <input value={form.sub_county} onChange={(e) => setField('sub_county', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Ward</label>
              <input value={form.ward} onChange={(e) => setField('ward', e.target.value)} className="input" />
            </div>
          </div>
        </FormSection>

        {/* Section 5: Guardian / Next of Kin */}
        <FormSection icon={<Users className="w-4 h-4" />} title="Section 5: Guardian / Next of Kin">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="label">Guardian Name</label>
              <input value={form.guardian_name} onChange={(e) => setField('guardian_name', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Relationship</label>
              <input value={form.guardian_relationship} onChange={(e) => setField('guardian_relationship', e.target.value)} className="input" placeholder="e.g. Parent, Sibling" />
            </div>
            <div>
              <label className="label">Guardian Phone</label>
              <input value={form.guardian_phone} onChange={(e) => setField('guardian_phone', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Guardian Email</label>
              <input type="email" value={form.guardian_email} onChange={(e) => setField('guardian_email', e.target.value)} className="input" />
            </div>
            <div className="col-span-2">
              <label className="label">Guardian Address</label>
              <input value={form.guardian_address} onChange={(e) => setField('guardian_address', e.target.value)} className="input" />
            </div>
          </div>
        </FormSection>

        {/* Section 6: Emergency Contact */}
        <FormSection icon={<Heart className="w-4 h-4" />} title="Section 6: Emergency Contact">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="label">Emergency Contact Name</label>
              <input value={form.emergency_contact_name} onChange={(e) => setField('emergency_contact_name', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Relationship</label>
              <input value={form.emergency_contact_relationship} onChange={(e) => setField('emergency_contact_relationship', e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Emergency Phone</label>
              <input value={form.emergency_contact_phone} onChange={(e) => setField('emergency_contact_phone', e.target.value)} className="input" />
            </div>
            <div className="col-span-3">
              <label className="label">Emergency Contact Address</label>
              <input value={form.emergency_contact_address} onChange={(e) => setField('emergency_contact_address', e.target.value)} className="input" />
            </div>
          </div>
        </FormSection>

        {/* Section 7: Reason for Enrolling */}
        <FormSection icon={<FileText className="w-4 h-4" />} title="Section 7: Reason for Enrolling">
          <textarea value={form.reason_for_enrolling} onChange={(e) => setField('reason_for_enrolling', e.target.value)} className="input" rows={3} placeholder="Why is the trainee enrolling in this program? What are their goals and aspirations?" />
        </FormSection>

        {/* Section 8: Documents Checklist */}
        <FormSection icon={<ClipboardCheck className="w-4 h-4" />} title="Section 8: Documents Checklist">
          <p className="text-xs text-earth-500 mb-3">Check all documents that have been received and verified:</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <DocCheckbox label="Admission Letter" checked={form.has_admission_letter} onChange={(v) => setField('has_admission_letter', v)} />
            <DocCheckbox label="Birth Certificate" checked={form.has_birth_certificate} onChange={(v) => setField('has_birth_certificate', v)} />
            <DocCheckbox label="Recommendation Letter" checked={form.has_recommendation_letter} onChange={(v) => setField('has_recommendation_letter', v)} />
            <DocCheckbox label="ID Copy" checked={form.has_id_copy} onChange={(v) => setField('has_id_copy', v)} />
            <DocCheckbox label="Academic Transcripts" checked={form.has_transcripts} onChange={(v) => setField('has_transcripts', v)} />
            <DocCheckbox label="Medical Report" checked={form.has_medical_report} onChange={(v) => setField('has_medical_report', v)} />
          </div>
          <div className="mt-3">
            <label className="label">Other Documents</label>
            <input value={form.other_documents} onChange={(e) => setField('other_documents', e.target.value)} className="input" placeholder="List any other documents received" />
          </div>
        </FormSection>

        {/* Section 9: Declarations */}
        <FormSection icon={<Shield className="w-4 h-4" />} title="Section 9: Declarations">
          <div className="space-y-4">
            <div className="p-3 bg-earth-50 rounded-lg border border-earth-100">
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" checked={form.trainee_declaration} onChange={(e) => setField('trainee_declaration', e.target.checked)} className="mt-1 w-4 h-4 rounded border-earth-300 text-brand-600 focus:ring-brand-500" />
                <div>
                  <span className="text-sm font-medium text-earth-700">Trainee Declaration</span>
                  <p className="text-xs text-earth-500 mt-1">I declare that the information provided above is true and accurate to the best of my knowledge. I understand that providing false information may result in disqualification.</p>
                </div>
              </label>
              <div className="mt-2 ml-7">
                <label className="label">Signature Date</label>
                <input type="date" value={form.trainee_signature_date} onChange={(e) => setField('trainee_signature_date', e.target.value)} className="input max-w-[200px]" />
              </div>
            </div>
            <div className="p-3 bg-earth-50 rounded-lg border border-earth-100">
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" checked={form.guardian_declaration} onChange={(e) => setField('guardian_declaration', e.target.checked)} className="mt-1 w-4 h-4 rounded border-earth-300 text-brand-600 focus:ring-brand-500" />
                <div>
                  <span className="text-sm font-medium text-earth-700">Guardian Declaration</span>
                  <p className="text-xs text-earth-500 mt-1">As parent/guardian, I confirm the information provided is accurate. I consent to the trainee's enrollment and commit to supporting their participation in the program.</p>
                </div>
              </label>
              <div className="mt-2 ml-7">
                <label className="label">Signature Date</label>
                <input type="date" value={form.guardian_signature_date} onChange={(e) => setField('guardian_signature_date', e.target.value)} className="input max-w-[200px]" />
              </div>
            </div>
          </div>
        </FormSection>

        <div className="flex justify-end gap-3 pt-2 border-t border-earth-100">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Submitting...' : 'Submit Application'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ============================================================
// Admission Detail Modal (view + approve/reject + print)
// ============================================================
function AdmissionDetailModal({
  admission, isAdmin, currentUserId, onClose, onUpdated,
}: {
  admission: TraineeAdmission;
  isAdmin: boolean;
  currentUserId?: string;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'details' | 'files' | 'official'>('details');
  const [approvalAction, setApprovalAction] = useState<'approve' | 'reject' | null>(null);
  const [approvalNotes, setApprovalNotes] = useState(admission.approval_notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleApproval = async (action: 'approve' | 'reject') => {
    setSaving(true);
    setError(null);
    const { error: updateError } = await supabase.from('trainee_admissions').update({
      approval_status: action === 'approve' ? 'approved' : 'rejected',
      approved_by: currentUserId || null,
      approval_date: new Date().toISOString().slice(0, 10),
      approval_notes: approvalNotes || null,
      reviewed_by: currentUserId || null,
      reviewed_at: new Date().toISOString(),
    }).eq('id', admission.id);
    if (updateError) {
      setError(updateError.message);
      setSaving(false);
    } else {
      setApprovalAction(null);
      onUpdated();
      onClose();
    }
  };

  const handlePrintForm = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const a = admission;
    const docCheck = [
      { label: 'Admission Letter', checked: a.has_admission_letter },
      { label: 'Birth Certificate', checked: a.has_birth_certificate },
      { label: 'Recommendation Letter', checked: a.has_recommendation_letter },
      { label: 'ID Copy', checked: a.has_id_copy },
      { label: 'Academic Transcripts', checked: a.has_transcripts },
      { label: 'Medical Report', checked: a.has_medical_report },
    ];
    const checklistHtml = docCheck.map(d =>
      `<div class="check-item"><span class="check-box">${d.checked ? '✓' : '☐'}</span> ${d.label}</div>`
    ).join('');
    win.document.write(`
      <html><head><title>Trainee Admission Form - ${a.first_name} ${a.last_name}</title>
      <style>
        @page { margin: 1.5cm; }
        body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a1a; line-height: 1.5; max-width: 800px; margin: 0 auto; padding: 20px; }
        .header { text-align: center; border-bottom: 3px solid #1a5d3a; padding-bottom: 15px; margin-bottom: 20px; display: flex; align-items: center; gap: 20px; justify-content: center; }
        .header img { height: 70px; }
        .header h1 { font-size: 22px; margin: 0; color: #1a5d3a; }
        .header p { font-size: 12px; color: #666; margin: 2px 0; }
        .form-title { text-align: center; font-size: 16px; font-weight: bold; margin: 20px 0; text-transform: uppercase; letter-spacing: 1px; border: 1px solid #ddd; padding: 8px; background: #f8faf8; }
        .section { margin-bottom: 20px; }
        .section-title { font-size: 13px; font-weight: bold; color: #1a5d3a; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin-bottom: 8px; text-transform: uppercase; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; }
        .field { font-size: 12px; margin-bottom: 4px; }
        .field .lbl { color: #666; font-size: 10px; text-transform: uppercase; }
        .field .val { font-weight: 500; border-bottom: 1px dotted #ccc; padding-bottom: 2px; min-height: 16px; }
        .check-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px; margin: 8px 0; }
        .check-item { font-size: 12px; display: flex; align-items: center; gap: 6px; }
        .check-box { display: inline-block; width: 14px; height: 14px; border: 1px solid #333; text-align: center; font-size: 11px; line-height: 14px; }
        .declaration { font-size: 11px; border: 1px solid #ddd; padding: 10px; margin: 10px 0; background: #f8faf8; }
        .declaration p { margin: 4px 0; }
        .sig-line { display: flex; justify-content: space-between; margin-top: 30px; font-size: 11px; }
        .sig-box { border-top: 1px solid #333; padding-top: 4px; width: 200px; text-align: center; }
        .official { border: 2px solid #1a5d3a; padding: 12px; margin-top: 20px; }
        .official-title { font-weight: bold; text-align: center; margin-bottom: 10px; color: #1a5d3a; }
        .status-stamp { display: inline-block; padding: 4px 16px; border: 2px solid; font-weight: bold; font-size: 14px; text-transform: uppercase; }
        .status-pending { color: #92400e; border-color: #92400e; }
        .status-approved { color: #166534; border-color: #166534; }
        .status-rejected { color: #991b1b; border-color: #991b1b; }
      </style></head><body>
        <div class="header">
          <img src="${ORG_LOGO_URL}" alt="Logo" />
          <div>
            <h1>${ORG_NAME}</h1>
            <p>P.O. Box 12345-00100, Nairobi, Kenya</p>
            <p>Tel: +254 700 000 000 | Email: info@empowerhope.org</p>
          </div>
        </div>
        <div class="form-title">Trainee Registration & Admission Form</div>

        <div class="section">
          <div class="section-title">Section 1: Personal Information</div>
          <div class="grid">
            <div class="field"><div class="lbl">First Name</div><div class="val">${a.first_name}</div></div>
            <div class="field"><div class="lbl">Last Name</div><div class="val">${a.last_name}</div></div>
            <div class="field"><div class="lbl">Date of Birth</div><div class="val">${a.date_of_birth || ''}</div></div>
            <div class="field"><div class="lbl">Gender</div><div class="val">${a.gender || ''}</div></div>
            <div class="field"><div class="lbl">National ID</div><div class="val">${a.national_id || ''}</div></div>
            <div class="field"><div class="lbl">Marital Status</div><div class="val">${a.marital_status || ''}</div></div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Section 2: Education Background</div>
          <div class="grid">
            <div class="field"><div class="lbl">Education Level</div><div class="val">${a.education_level || ''}</div></div>
            <div class="field"><div class="lbl">School Attended</div><div class="val">${a.school_attended || ''}</div></div>
            <div class="field"><div class="lbl">Year Completed</div><div class="val">${a.year_completed || ''}</div></div>
            <div class="field"><div class="lbl">Grade/Score</div><div class="val">${a.grade_score || ''}</div></div>
            <div class="field" style="grid-column: span 2"><div class="lbl">Other Qualifications</div><div class="val">${a.other_qualifications || ''}</div></div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Section 3: Course Admission Details</div>
          <div class="grid">
            <div class="field"><div class="lbl">Course Name</div><div class="val">${a.course_name || ''}</div></div>
            <div class="field"><div class="lbl">Course Code</div><div class="val">${a.course_code || ''}</div></div>
            <div class="field"><div class="lbl">Admission Date</div><div class="val">${a.admission_date || ''}</div></div>
            <div class="field"><div class="lbl">Intake/Term</div><div class="val">${a.intake_term || ''}</div></div>
            <div class="field"><div class="lbl">Study Mode</div><div class="val">${STUDY_MODE_LABELS[a.study_mode] || a.study_mode}</div></div>
            <div class="field"><div class="lbl">Expected Completion</div><div class="val">${a.expected_completion || ''}</div></div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Section 4: Trainee Contact Details</div>
          <div class="grid">
            <div class="field"><div class="lbl">Phone</div><div class="val">${a.phone || ''}</div></div>
            <div class="field"><div class="lbl">Email</div><div class="val">${a.email || ''}</div></div>
            <div class="field"><div class="lbl">Postal Address</div><div class="val">${a.postal_address || ''}</div></div>
            <div class="field"><div class="lbl">County</div><div class="val">${a.county || ''}</div></div>
            <div class="field"><div class="lbl">Sub-County</div><div class="val">${a.sub_county || ''}</div></div>
            <div class="field"><div class="lbl">Ward</div><div class="val">${a.ward || ''}</div></div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Section 5: Guardian / Next of Kin</div>
          <div class="grid">
            <div class="field"><div class="lbl">Guardian Name</div><div class="val">${a.guardian_name || ''}</div></div>
            <div class="field"><div class="lbl">Relationship</div><div class="val">${a.guardian_relationship || ''}</div></div>
            <div class="field"><div class="lbl">Guardian Phone</div><div class="val">${a.guardian_phone || ''}</div></div>
            <div class="field"><div class="lbl">Guardian Email</div><div class="val">${a.guardian_email || ''}</div></div>
            <div class="field" style="grid-column: span 2"><div class="lbl">Guardian Address</div><div class="val">${a.guardian_address || ''}</div></div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Section 6: Emergency Contact</div>
          <div class="grid">
            <div class="field"><div class="lbl">Name</div><div class="val">${a.emergency_contact_name || ''}</div></div>
            <div class="field"><div class="lbl">Relationship</div><div class="val">${a.emergency_contact_relationship || ''}</div></div>
            <div class="field"><div class="lbl">Phone</div><div class="val">${a.emergency_contact_phone || ''}</div></div>
            <div class="field" style="grid-column: span 2"><div class="lbl">Address</div><div class="val">${a.emergency_contact_address || ''}</div></div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Section 7: Reason for Enrolling</div>
          <div class="field"><div class="val" style="border: none; padding: 0;">${a.reason_for_enrolling || ''}</div></div>
        </div>

        <div class="section">
          <div class="section-title">Section 8: Documents Checklist</div>
          <div class="check-grid">${checklistHtml}</div>
          ${a.other_documents ? `<div class="field" style="margin-top: 4px;"><div class="lbl">Other Documents</div><div class="val">${a.other_documents}</div></div>` : ''}
        </div>

        <div class="section">
          <div class="section-title">Section 9: Declarations</div>
          <div class="declaration">
            <p><strong>Trainee Declaration:</strong> ${a.trainee_declaration ? '✓ Signed' : '☐ Not signed'} ${a.trainee_signature_date ? `(Date: ${a.trainee_signature_date})` : ''}</p>
            <p>I declare that the information provided is true and accurate to the best of my knowledge.</p>
          </div>
          <div class="declaration">
            <p><strong>Guardian Declaration:</strong> ${a.guardian_declaration ? '✓ Signed' : '☐ Not signed'} ${a.guardian_signature_date ? `(Date: ${a.guardian_signature_date})` : ''}</p>
            <p>As parent/guardian, I confirm the information is accurate and consent to enrollment.</p>
          </div>
          <div class="sig-line">
            <div class="sig-box">Trainee Signature</div>
            <div class="sig-box">Guardian Signature</div>
          </div>
        </div>

        <div class="official">
          <div class="official-title">FOR OFFICIAL USE ONLY</div>
          <div style="text-align: center; margin: 10px 0;">
            <span class="status-stamp status-${a.approval_status}">${ADMISSION_STATUS_LABELS[a.approval_status] || a.approval_status}</span>
          </div>
          <div class="grid">
            <div class="field"><div class="lbl">Approved By</div><div class="val">${a.approver?.full_name || ''}</div></div>
            <div class="field"><div class="lbl">Approval Date</div><div class="val">${a.approval_date || ''}</div></div>
            <div class="field" style="grid-column: span 2"><div class="lbl">Approval Notes</div><div class="val">${a.approval_notes || ''}</div></div>
          </div>
          <div class="sig-line">
            <div class="sig-box">Official Signature & Stamp</div>
            <div class="sig-box">Date</div>
          </div>
        </div>

        <script>window.onload = function() { window.print(); }</script>
      </body></html>
    `);
    win.document.close();
  };

  return (
    <Modal open onClose={onClose} title={`Admission: ${admission.first_name} ${admission.last_name}`} size="xl">
      <div className="space-y-4">
        {/* Action bar */}
        <div className="flex items-center justify-between pb-3 border-b border-earth-100">
          <AdmissionStatusBadge status={admission.approval_status} />
          <div className="flex gap-2">
            <button onClick={handlePrintForm} className="btn-secondary text-sm">
              <Printer className="w-4 h-4" /> Print Form
            </button>
            <button onClick={handlePrintForm} className="btn-secondary text-sm">
              <Download className="w-4 h-4" /> Download
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-earth-100">
          {(['details', 'files', 'official'] as const).map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-sm font-medium capitalize transition-colors ${activeTab === tab ? 'text-brand-700 border-b-2 border-brand-600' : 'text-earth-500 hover:text-earth-700'}`}>
              {tab === 'official' ? 'Official Approval' : tab === 'files' ? 'Files & Attachments' : 'Form Details'}
            </button>
          ))}
        </div>

        {activeTab === 'details' && (
          <div className="space-y-4">
            <DetailSection title="Personal Information">
              <DetailField label="First Name" value={admission.first_name} />
              <DetailField label="Last Name" value={admission.last_name} />
              <DetailField label="Date of Birth" value={admission.date_of_birth} />
              <DetailField label="Gender" value={admission.gender} />
              <DetailField label="National ID" value={admission.national_id} />
              <DetailField label="Marital Status" value={admission.marital_status} />
            </DetailSection>
            <DetailSection title="Education Background">
              <DetailField label="Education Level" value={admission.education_level} />
              <DetailField label="School Attended" value={admission.school_attended} />
              <DetailField label="Year Completed" value={admission.year_completed} />
              <DetailField label="Grade/Score" value={admission.grade_score} />
              <DetailField label="Other Qualifications" value={admission.other_qualifications} fullWidth />
            </DetailSection>
            <DetailSection title="Course Admission Details">
              <DetailField label="Course" value={admission.course_name} />
              <DetailField label="Course Code" value={admission.course_code} />
              <DetailField label="Admission Date" value={admission.admission_date} />
              <DetailField label="Intake/Term" value={admission.intake_term} />
              <DetailField label="Study Mode" value={STUDY_MODE_LABELS[admission.study_mode] || admission.study_mode} />
              <DetailField label="Expected Completion" value={admission.expected_completion} />
            </DetailSection>
            <DetailSection title="Trainee Contact Details">
              <DetailField label="Phone" value={admission.phone} />
              <DetailField label="Email" value={admission.email} />
              <DetailField label="Postal Address" value={admission.postal_address} />
              <DetailField label="County" value={admission.county} />
              <DetailField label="Sub-County" value={admission.sub_county} />
              <DetailField label="Ward" value={admission.ward} />
            </DetailSection>
            <DetailSection title="Guardian / Next of Kin">
              <DetailField label="Name" value={admission.guardian_name} />
              <DetailField label="Relationship" value={admission.guardian_relationship} />
              <DetailField label="Phone" value={admission.guardian_phone} />
              <DetailField label="Email" value={admission.guardian_email} />
              <DetailField label="Address" value={admission.guardian_address} fullWidth />
            </DetailSection>
            <DetailSection title="Emergency Contact">
              <DetailField label="Name" value={admission.emergency_contact_name} />
              <DetailField label="Relationship" value={admission.emergency_contact_relationship} />
              <DetailField label="Phone" value={admission.emergency_contact_phone} />
              <DetailField label="Address" value={admission.emergency_contact_address} fullWidth />
            </DetailSection>
            <DetailSection title="Reason for Enrolling">
              <p className="text-sm text-earth-600 col-span-2">{admission.reason_for_enrolling || '—'}</p>
            </DetailSection>
            <DetailSection title="Documents Checklist">
              <DocCheckItem label="Admission Letter" checked={admission.has_admission_letter} />
              <DocCheckItem label="Birth Certificate" checked={admission.has_birth_certificate} />
              <DocCheckItem label="Recommendation Letter" checked={admission.has_recommendation_letter} />
              <DocCheckItem label="ID Copy" checked={admission.has_id_copy} />
              <DocCheckItem label="Academic Transcripts" checked={admission.has_transcripts} />
              <DocCheckItem label="Medical Report" checked={admission.has_medical_report} />
              {admission.other_documents && <DetailField label="Other Documents" value={admission.other_documents} fullWidth />}
            </DetailSection>
            <DetailSection title="Declarations">
              <div className="col-span-2 space-y-2">
                <div className={`p-2 rounded text-sm ${admission.trainee_declaration ? 'bg-success-50 text-success-700' : 'bg-earth-50 text-earth-500'}`}>
                  {admission.trainee_declaration ? '✓' : '☐'} Trainee Declaration {admission.trainee_signature_date && `(Signed: ${admission.trainee_signature_date})`}
                </div>
                <div className={`p-2 rounded text-sm ${admission.guardian_declaration ? 'bg-success-50 text-success-700' : 'bg-earth-50 text-earth-500'}`}>
                  {admission.guardian_declaration ? '✓' : '☐'} Guardian Declaration {admission.guardian_signature_date && `(Signed: ${admission.guardian_signature_date})`}
                </div>
              </div>
            </DetailSection>
          </div>
        )}

        {activeTab === 'files' && (
          <FileAttachments entityType="trainee_admission" entityId={admission.id} />
        )}

        {activeTab === 'official' && (
          <div className="space-y-4">
            <div className="card p-4">
              <div className="flex items-center gap-3 mb-4">
                <UserCheck className="w-5 h-5 text-brand-600" />
                <h4 className="text-sm font-semibold text-earth-700">Official Approval Section</h4>
              </div>
              {admission.approval_status === 'pending' && isAdmin ? (
                <div className="space-y-4">
                  <div>
                    <label className="label">Approval Notes</label>
                    <textarea value={approvalNotes} onChange={(e) => setApprovalNotes(e.target.value)} className="input" rows={3} placeholder="Add any review notes or conditions..." />
                  </div>
                  {error && <div className="p-2.5 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
                  {approvalAction ? (
                    <div className="flex items-center gap-3 p-3 bg-earth-50 rounded-lg">
                      <span className="text-sm text-earth-600">Confirm {approvalAction === 'approve' ? 'approval' : 'rejection'}?</span>
                      <button onClick={() => handleApproval(approvalAction)} disabled={saving} className={`btn-primary text-sm ${approvalAction === 'reject' ? 'bg-error-600 hover:bg-error-700' : ''}`}>
                        {saving ? 'Processing...' : 'Confirm'}
                      </button>
                      <button onClick={() => setApprovalAction(null)} className="btn-secondary text-sm">Cancel</button>
                    </div>
                  ) : (
                    <div className="flex gap-3">
                      <button onClick={() => setApprovalAction('approve')} className="btn-primary text-sm bg-success-600 hover:bg-success-700">
                        <CheckCircle className="w-4 h-4" /> Approve
                      </button>
                      <button onClick={() => setApprovalAction('reject')} className="btn-secondary text-sm text-error-600 border-error-300 hover:bg-error-50">
                        <XCircle className="w-4 h-4" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-earth-500">Status:</span>
                    <AdmissionStatusBadge status={admission.approval_status} />
                  </div>
                  {admission.approver && <DetailField label="Approved/Reviewed By" value={admission.approver.full_name || '—'} />}
                  {admission.approval_date && <DetailField label="Approval Date" value={admission.approval_date} />}
                  {admission.approval_notes && (
                    <div>
                      <p className="text-xs text-earth-500 mb-1">Approval Notes</p>
                      <p className="text-sm text-earth-600 p-2 bg-earth-50 rounded">{admission.approval_notes}</p>
                    </div>
                  )}
                  {!isAdmin && admission.approval_status === 'pending' && (
                    <p className="text-sm text-earth-400">Only administrators and program managers can approve or reject applications.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ============================================================
// Helper Components
// ============================================================
function FormSection({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="p-1.5 rounded-lg bg-brand-50 text-brand-600">{icon}</div>
        <h3 className="text-sm font-semibold text-earth-700">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function DocCheckbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 p-2 rounded-lg border border-earth-100 hover:bg-earth-50 cursor-pointer transition-colors">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 rounded border-earth-300 text-brand-600 focus:ring-brand-500" />
      <span className="text-sm text-earth-600">{label}</span>
    </label>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="text-sm font-semibold text-earth-700 mb-2 pb-1 border-b border-earth-100">{title}</h4>
      <div className="grid grid-cols-2 gap-x-6 gap-y-2">{children}</div>
    </div>
  );
}

function DetailField({ label, value, fullWidth }: { label: string; value: string | null | undefined; fullWidth?: boolean }) {
  return (
    <div className={fullWidth ? 'col-span-2' : ''}>
      <p className="text-xs text-earth-500">{label}</p>
      <p className="text-sm font-medium text-earth-700">{value || '—'}</p>
    </div>
  );
}

function DocCheckItem({ label, checked }: { label: string; checked: boolean }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className={`w-4 h-4 rounded border flex items-center justify-center text-xs ${checked ? 'bg-success-100 text-success-700 border-success-300' : 'border-earth-200 text-earth-300'}`}>
        {checked ? '✓' : '☐'}
      </span>
      <span className={checked ? 'text-earth-700' : 'text-earth-400'}>{label}</span>
    </div>
  );
}
