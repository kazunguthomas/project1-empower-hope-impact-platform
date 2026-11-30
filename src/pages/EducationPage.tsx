import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import {
  Plus, GraduationCap, Search, Calendar, BookOpen, Award, CheckCircle2,
  Users, ClipboardList, ChevronRight, TrendingUp, UserPlus, X,
} from 'lucide-react';
import type {
  Beneficiary, Program, AcademicRecord, Certification,
  Enrollment, AttendanceRecord, AttendanceStatus,
} from '../types';
import { canManageEducation } from '../lib/permissions';

type Tab = 'enrollments' | 'attendance' | 'academic' | 'certifications' | 'courses';

const ATTENDANCE_STATUSES: AttendanceStatus[] = ['present', 'absent', 'late', 'excused'];
const ATTENDANCE_COLORS: Record<AttendanceStatus, string> = {
  present: 'bg-success-100 text-success-700 border-success-200',
  absent: 'bg-error-100 text-error-700 border-error-200',
  late: 'bg-warning-100 text-warning-700 border-warning-200',
  excused: 'bg-info-100 text-info-700 border-info-200',
};

export function EducationPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<Tab>('enrollments');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // data
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [educationPrograms, setEducationPrograms] = useState<Program[]>([]);
  const [enrollments, setEnrollments] = useState<(Enrollment & { beneficiary?: Beneficiary; program?: Program })[]>([]);
  const [academicRecords, setAcademicRecords] = useState<(AcademicRecord & { beneficiary?: Beneficiary })[]>([]);
  const [certifications, setCertifications] = useState<(Certification & { beneficiary?: Beneficiary })[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<(AttendanceRecord & { beneficiary?: Beneficiary; program?: Program })[]>([]);

  // modal state
  const [showEnrollForm, setShowEnrollForm] = useState(false);
  const [showAcademicForm, setShowAcademicForm] = useState(false);
  const [showCertForm, setShowCertForm] = useState(false);
  const [showAttendanceForm, setShowAttendanceForm] = useState(false);
  const [showCourseForm, setShowCourseForm] = useState(false);

  const canManage = canManageEducation(profile);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [benRes, progRes, enrollRes, acadRes, certRes, attendRes] = await Promise.all([
        supabase.from('beneficiaries').select('*').order('first_name'),
        supabase.from('programs').select('*').eq('program_type', 'education').order('name'),
        supabase.from('enrollments').select('*, beneficiary:beneficiaries(*), program:programs(*)').order('enrollment_date', { ascending: false }),
        supabase.from('academic_records').select('*, beneficiary:beneficiaries(*)').order('created_at', { ascending: false }),
        supabase.from('certifications').select('*, beneficiary:beneficiaries(*)').order('created_at', { ascending: false }),
        supabase.from('attendance_records').select('*, beneficiary:beneficiaries(*), program:programs(*)').order('attendance_date', { ascending: false }),
      ]);
      if (benRes.error) throw benRes.error;
      if (progRes.error) throw progRes.error;
      setBeneficiaries((benRes.data || []) as Beneficiary[]);
      setEducationPrograms((progRes.data || []) as Program[]);
      setEnrollments((enrollRes.data || []) as (Enrollment & { beneficiary?: Beneficiary; program?: Program })[]);
      setAcademicRecords((acadRes.data || []) as (AcademicRecord & { beneficiary?: Beneficiary })[]);
      setCertifications((certRes.data || []) as (Certification & { beneficiary?: Beneficiary })[]);
      setAttendanceRecords((attendRes.data || []) as (AttendanceRecord & { beneficiary?: Beneficiary; program?: Program })[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load education data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  // Stats
  const activeEnrollments = enrollments.filter((e) => e.status === 'enrolled').length;
  const presentCount = attendanceRecords.filter((a) => a.status === 'present').length;
  const attendanceRate = attendanceRecords.length > 0 ? Math.round((presentCount / attendanceRecords.length) * 100) : 0;
  const avgScore = academicRecords.length > 0 && academicRecords.some((r) => r.score !== null)
    ? Math.round(academicRecords.filter((r) => r.score !== null).reduce((s, r) => s + Number(r.score), 0) / academicRecords.filter((r) => r.score !== null).length)
    : 0;

  const tabs: { key: Tab; label: string; icon: typeof Users; count?: number }[] = [
    { key: 'enrollments', label: 'Enrollments', icon: UserPlus, count: enrollments.length },
    { key: 'attendance', label: 'Attendance', icon: Calendar, count: attendanceRecords.length },
    { key: 'academic', label: 'Academic Progress', icon: BookOpen, count: academicRecords.length },
    { key: 'certifications', label: 'Certifications', icon: Award, count: certifications.length },
    { key: 'courses', label: 'Course Management', icon: ClipboardList, count: educationPrograms.length },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Education Management</h1>
          <p className="text-earth-500 text-sm mt-0.5">Track educational initiatives and learner progress</p>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setShowEnrollForm(true)} className="btn-primary">
              <UserPlus className="w-4 h-4" /> Enroll Student
            </button>
            <button onClick={() => setShowAttendanceForm(true)} className="btn-secondary">
              <Calendar className="w-4 h-4" /> Record Attendance
            </button>
            <button onClick={() => setShowAcademicForm(true)} className="btn-secondary">
              <BookOpen className="w-4 h-4" /> Add Record
            </button>
            <button onClick={() => setShowCertForm(true)} className="btn-secondary">
              <Award className="w-4 h-4" /> Add Certificate
            </button>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatBox icon={<UserPlus className="w-5 h-5" />} label="Active Enrollments" value={activeEnrollments} color="bg-brand-50 text-brand-600" />
        <StatBox icon={<Calendar className="w-5 h-5" />} label="Attendance Rate" value={`${attendanceRate}%`} color="bg-info-50 text-info-600" />
        <StatBox icon={<TrendingUp className="w-5 h-5" />} label="Avg Score" value={`${avgScore}%`} color="bg-accent-50 text-accent-600" />
        <StatBox icon={<Award className="w-5 h-5" />} label="Certifications" value={certifications.length} color="bg-success-50 text-success-600" />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-earth-200">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
                active ? 'border-brand-500 text-brand-700' : 'border-transparent text-earth-500 hover:text-earth-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
              {t.count !== undefined && <span className="text-xs text-earth-400">({t.count})</span>}
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
        <input type="text" placeholder="Search by student name..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
      </div>

      {/* Tab content */}
      {tab === 'enrollments' && (
        <EnrollmentsTab
          enrollments={enrollments}
          search={search}
          canManage={canManage}
          onAdd={() => setShowEnrollForm(true)}
        />
      )}

      {tab === 'attendance' && (
        <AttendanceTab
          records={attendanceRecords}
          search={search}
          canManage={canManage}
          onAdd={() => setShowAttendanceForm(true)}
        />
      )}

      {tab === 'academic' && (
        <AcademicTab
          records={academicRecords}
          search={search}
          canManage={canManage}
          onAdd={() => setShowAcademicForm(true)}
        />
      )}

      {tab === 'certifications' && (
        <CertificationsTab
          certifications={certifications}
          search={search}
          canManage={canManage}
          onAdd={() => setShowCertForm(true)}
        />
      )}

      {tab === 'courses' && (
        <CoursesTab
          programs={educationPrograms}
          enrollments={enrollments}
          canManage={canManage}
          onAdd={() => setShowCourseForm(true)}
        />
      )}

      {/* Modals */}
      {showEnrollForm && (
        <EnrollmentFormModal
          beneficiaries={beneficiaries}
          programs={educationPrograms}
          onClose={() => setShowEnrollForm(false)}
          onSaved={() => { setShowEnrollForm(false); loadData(); }}
        />
      )}
      {showAttendanceForm && (
        <AttendanceFormModal
          beneficiaries={beneficiaries}
          programs={educationPrograms}
          recordedBy={profile?.id}
          onClose={() => setShowAttendanceForm(false)}
          onSaved={() => { setShowAttendanceForm(false); loadData(); }}
        />
      )}
      {showAcademicForm && (
        <AcademicFormModal
          beneficiaries={beneficiaries}
          programs={educationPrograms}
          recordedBy={profile?.id}
          onClose={() => setShowAcademicForm(false)}
          onSaved={() => { setShowAcademicForm(false); loadData(); }}
        />
      )}
      {showCertForm && (
        <CertFormModal
          beneficiaries={beneficiaries}
          programs={educationPrograms}
          onClose={() => setShowCertForm(false)}
          onSaved={() => { setShowCertForm(false); loadData(); }}
        />
      )}
      {showCourseForm && (
        <CourseFormModal
          managerId={profile?.id}
          onClose={() => setShowCourseForm(false)}
          onSaved={() => { setShowCourseForm(false); loadData(); }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared StatBox
// ---------------------------------------------------------------------------
function StatBox({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string | number; color: string }) {
  return (
    <div className="card p-4 flex items-center gap-3">
      <div className={`p-2.5 rounded-lg ${color}`}>{icon}</div>
      <div>
        <p className="text-sm text-earth-500">{label}</p>
        <p className="text-xl font-bold text-earth-800">{value}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Enrollments Tab
// ---------------------------------------------------------------------------
function EnrollmentsTab({ enrollments, search, canManage, onAdd }: {
  enrollments: (Enrollment & { beneficiary?: Beneficiary; program?: Program })[];
  search: string;
  canManage: boolean;
  onAdd: () => void;
}) {
  const filtered = enrollments.filter((e) => {
    if (!search.trim()) return true;
    const name = `${e.beneficiary?.first_name || ''} ${e.beneficiary?.last_name || ''}`;
    return name.toLowerCase().includes(search.toLowerCase());
  });

  if (filtered.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon={<UserPlus className="w-8 h-8" />}
          title="No enrollments found"
          message={canManage ? "Enroll students into education programs to get started." : "No student enrollments yet."}
        />
      </div>
    );
  }

  return (
    <DataTable
      data={filtered}
      columns={[
        {
          key: 'beneficiary',
          label: 'Student',
          sortable: true,
          sortValue: (e) => `${e.beneficiary?.first_name || ''} ${e.beneficiary?.last_name || ''}`,
          render: (e) => (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">
                {e.beneficiary?.first_name?.charAt(0)}{e.beneficiary?.last_name?.charAt(0)}
              </div>
              <span className="font-medium">{e.beneficiary?.first_name} {e.beneficiary?.last_name}</span>
            </div>
          ),
        },
        { key: 'program', label: 'Program', render: (e) => e.program?.name || '—' },
        { key: 'enrollment_date', label: 'Enrolled On', sortable: true, render: (e) => e.enrollment_date || '—' },
        { key: 'completion_date', label: 'Completed', render: (e) => e.completion_date || '—' },
        {
          key: 'status',
          label: 'Status',
          render: (e) => {
            const colors: Record<string, string> = {
              enrolled: 'bg-success-100 text-success-700 border-success-200',
              completed: 'bg-info-100 text-info-700 border-info-200',
              dropped: 'bg-error-100 text-error-700 border-error-200',
              pending: 'bg-warning-100 text-warning-700 border-warning-200',
            };
            return <span className={`badge ${colors[e.status] || colors.pending}`}>{e.status}</span>;
          },
        },
      ]}
      emptyMessage="No enrollments found"
    />
  );
}

// ---------------------------------------------------------------------------
// Attendance Tab
// ---------------------------------------------------------------------------
function AttendanceTab({ records, search, canManage, onAdd }: {
  records: (AttendanceRecord & { beneficiary?: Beneficiary; program?: Program })[];
  search: string;
  canManage: boolean;
  onAdd: () => void;
}) {
  const filtered = records.filter((r) => {
    if (!search.trim()) return true;
    const name = `${r.beneficiary?.first_name || ''} ${r.beneficiary?.last_name || ''}`;
    return name.toLowerCase().includes(search.toLowerCase());
  });

  if (filtered.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon={<Calendar className="w-8 h-8" />}
          title="No attendance records"
          message={canManage ? "Record attendance for students in education programs." : "No attendance data available."}
        />
      </div>
    );
  }

  return (
    <DataTable
      data={filtered}
      columns={[
        {
          key: 'beneficiary',
          label: 'Student',
          sortable: true,
          sortValue: (r) => `${r.beneficiary?.first_name || ''} ${r.beneficiary?.last_name || ''}`,
          render: (r) => (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">
                {r.beneficiary?.first_name?.charAt(0)}{r.beneficiary?.last_name?.charAt(0)}
              </div>
              <span className="font-medium">{r.beneficiary?.first_name} {r.beneficiary?.last_name}</span>
            </div>
          ),
        },
        { key: 'program', label: 'Program', render: (r) => r.program?.name || '—' },
        { key: 'attendance_date', label: 'Date', sortable: true },
        {
          key: 'status',
          label: 'Status',
          render: (r) => <span className={`badge ${ATTENDANCE_COLORS[r.status] || ATTENDANCE_COLORS.present}`}>{r.status}</span>,
        },
        { key: 'notes', label: 'Notes', render: (r) => r.notes || '—' },
      ]}
      emptyMessage="No attendance records found"
    />
  );
}

// ---------------------------------------------------------------------------
// Academic Progress Tab
// ---------------------------------------------------------------------------
function AcademicTab({ records, search, canManage, onAdd }: {
  records: (AcademicRecord & { beneficiary?: Beneficiary })[];
  search: string;
  canManage: boolean;
  onAdd: () => void;
}) {
  const filtered = records.filter((r) => {
    if (!search.trim()) return true;
    const name = `${r.beneficiary?.first_name || ''} ${r.beneficiary?.last_name || ''}`;
    return name.toLowerCase().includes(search.toLowerCase()) || r.subject.toLowerCase().includes(search.toLowerCase());
  });

  if (filtered.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon={<BookOpen className="w-8 h-8" />}
          title="No academic records"
          message={canManage ? "Add academic records to track student progress." : "No academic data available."}
        />
      </div>
    );
  }

  return (
    <DataTable
      data={filtered}
      columns={[
        {
          key: 'beneficiary',
          label: 'Student',
          sortable: true,
          sortValue: (r) => `${r.beneficiary?.first_name || ''} ${r.beneficiary?.last_name || ''}`,
          render: (r) => (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">
                {r.beneficiary?.first_name?.charAt(0)}{r.beneficiary?.last_name?.charAt(0)}
              </div>
              <span className="font-medium">{r.beneficiary?.first_name} {r.beneficiary?.last_name}</span>
            </div>
          ),
        },
        { key: 'subject', label: 'Subject', sortable: true },
        { key: 'term', label: 'Term', render: (r) => r.term || '—' },
        { key: 'score', label: 'Score', sortable: true, sortValue: (r) => Number(r.score) || 0, render: (r) => r.score !== null ? `${r.score}%` : '—' },
        { key: 'grade', label: 'Grade', render: (r) => <span className="badge bg-info-50 text-info-700 border-info-200">{r.grade || '—'}</span> },
        { key: 'teacher_comments', label: 'Comments', render: (r) => r.teacher_comments || '—' },
      ]}
      emptyMessage="No academic records found"
    />
  );
}

// ---------------------------------------------------------------------------
// Certifications Tab
// ---------------------------------------------------------------------------
function CertificationsTab({ certifications, search, canManage, onAdd }: {
  certifications: (Certification & { beneficiary?: Beneficiary })[];
  search: string;
  canManage: boolean;
  onAdd: () => void;
}) {
  const filtered = certifications.filter((c) => {
    if (!search.trim()) return true;
    const name = `${c.beneficiary?.first_name || ''} ${c.beneficiary?.last_name || ''}`;
    return name.toLowerCase().includes(search.toLowerCase()) || c.certificate_name.toLowerCase().includes(search.toLowerCase());
  });

  if (filtered.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon={<Award className="w-8 h-8" />}
          title="No certifications"
          message={canManage ? "Issue certificates to students who complete programs." : "No certifications issued yet."}
        />
      </div>
    );
  }

  return (
    <DataTable
      data={filtered}
      columns={[
        {
          key: 'beneficiary',
          label: 'Student',
          sortable: true,
          sortValue: (c) => `${c.beneficiary?.first_name || ''} ${c.beneficiary?.last_name || ''}`,
          render: (c) => (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">
                {c.beneficiary?.first_name?.charAt(0)}{c.beneficiary?.last_name?.charAt(0)}
              </div>
              <span className="font-medium">{c.beneficiary?.first_name} {c.beneficiary?.last_name}</span>
            </div>
          ),
        },
        { key: 'certificate_name', label: 'Certificate', sortable: true },
        { key: 'issuer', label: 'Issuer', render: (c) => c.issuer || '—' },
        { key: 'issue_date', label: 'Issue Date', sortable: true, render: (c) => c.issue_date || '—' },
        { key: 'expiry_date', label: 'Expiry', render: (c) => c.expiry_date || 'No expiry' },
      ]}
      emptyMessage="No certifications found"
    />
  );
}

// ---------------------------------------------------------------------------
// Courses Tab (Course Management)
// ---------------------------------------------------------------------------
function CoursesTab({ programs, enrollments, canManage, onAdd }: {
  programs: Program[];
  enrollments: (Enrollment & { beneficiary?: Beneficiary; program?: Program })[];
  canManage: boolean;
  onAdd: () => void;
}) {
  if (programs.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon={<ClipboardList className="w-8 h-8" />}
          title="No education courses"
          message={canManage ? "Create an education program to start managing courses." : "No courses available."}
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {programs.map((p) => {
        const courseEnrollments = enrollments.filter((e) => e.program_id === p.id);
        const activeCount = courseEnrollments.filter((e) => e.status === 'enrolled').length;
        const completedCount = courseEnrollments.filter((e) => e.status === 'completed').length;
        return (
          <div key={p.id} className="card p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="p-2.5 bg-info-50 rounded-lg">
                <BookOpen className="w-5 h-5 text-info-600" />
              </div>
              <span className="badge bg-info-50 text-info-700 border-info-200">{p.status}</span>
            </div>
            <h3 className="font-bold text-earth-800">{p.name}</h3>
            {p.description && <p className="text-sm text-earth-600 mt-1 line-clamp-2">{p.description}</p>}
            <div className="grid grid-cols-3 gap-2 mt-4 text-center">
              <div className="p-2 bg-earth-50 rounded-lg">
                <p className="text-lg font-bold text-earth-800">{courseEnrollments.length}</p>
                <p className="text-xs text-earth-500">Total</p>
              </div>
              <div className="p-2 bg-success-50 rounded-lg">
                <p className="text-lg font-bold text-success-700">{activeCount}</p>
                <p className="text-xs text-earth-500">Active</p>
              </div>
              <div className="p-2 bg-info-50 rounded-lg">
                <p className="text-lg font-bold text-info-700">{completedCount}</p>
                <p className="text-xs text-earth-500">Done</p>
              </div>
            </div>
            {p.start_date && (
              <div className="flex items-center gap-1 mt-3 text-xs text-earth-500">
                <Calendar className="w-3 h-3" /> Started {p.start_date}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Enrollment Form Modal
// ---------------------------------------------------------------------------
function EnrollmentFormModal({ beneficiaries, programs, onClose, onSaved }: {
  beneficiaries: Beneficiary[];
  programs: Program[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ beneficiary_id: '', program_id: '', status: 'enrolled', notes: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('enrollments').insert({
      beneficiary_id: form.beneficiary_id,
      program_id: form.program_id,
      status: form.status,
      enrollment_date: new Date().toISOString().slice(0, 10),
      notes: form.notes || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Enroll Student" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Student *</label>
          <select required value={form.beneficiary_id} onChange={(e) => setForm({ ...form, beneficiary_id: e.target.value })} className="input">
            <option value="">Select student</option>
            {beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.first_name} {b.last_name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Education Program *</label>
          <select required value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })} className="input">
            <option value="">Select program</option>
            {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Enrollment Status</label>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input">
            <option value="enrolled">Enrolled</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="dropped">Dropped</option>
          </select>
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Enrolling...' : 'Enroll Student'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Attendance Form Modal
// ---------------------------------------------------------------------------
function AttendanceFormModal({ beneficiaries, programs, recordedBy, onClose, onSaved }: {
  beneficiaries: Beneficiary[];
  programs: Program[];
  recordedBy?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    beneficiary_id: '', program_id: '', attendance_date: new Date().toISOString().slice(0, 10),
    status: 'present' as AttendanceStatus, notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('attendance_records').insert({
      beneficiary_id: form.beneficiary_id,
      program_id: form.program_id || null,
      attendance_date: form.attendance_date,
      status: form.status,
      notes: form.notes || null,
      recorded_by: recordedBy || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Record Attendance" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Student *</label>
          <select required value={form.beneficiary_id} onChange={(e) => setForm({ ...form, beneficiary_id: e.target.value })} className="input">
            <option value="">Select student</option>
            {beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.first_name} {b.last_name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Education Program</label>
          <select value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })} className="input">
            <option value="">Select program (optional)</option>
            {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Date *</label>
            <input type="date" required value={form.attendance_date} onChange={(e) => setForm({ ...form, attendance_date: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AttendanceStatus })} className="input">
              {ATTENDANCE_STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Record Attendance'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Academic Record Form Modal
// ---------------------------------------------------------------------------
function AcademicFormModal({ beneficiaries, programs, recordedBy, onClose, onSaved }: {
  beneficiaries: Beneficiary[];
  programs: Program[];
  recordedBy?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ beneficiary_id: '', program_id: '', term: '', subject: '', score: '', grade: '', teacher_comments: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('academic_records').insert({
      beneficiary_id: form.beneficiary_id,
      program_id: form.program_id || null,
      term: form.term || null,
      subject: form.subject,
      score: form.score ? parseFloat(form.score) : null,
      grade: form.grade || null,
      teacher_comments: form.teacher_comments || null,
      recorded_by: recordedBy || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Add Academic Record" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Student *</label>
          <select required value={form.beneficiary_id} onChange={(e) => setForm({ ...form, beneficiary_id: e.target.value })} className="input">
            <option value="">Select student</option>
            {beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.first_name} {b.last_name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Education Program</label>
          <select value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })} className="input">
            <option value="">Select program (optional)</option>
            {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Subject *</label><input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="input" /></div>
          <div><label className="label">Term</label><input value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })} className="input" placeholder="e.g. Term 1" /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Score (%)</label><input type="number" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} className="input" /></div>
          <div><label className="label">Grade</label><input value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} className="input" placeholder="e.g. A, B+" /></div>
        </div>
        <div><label className="label">Teacher Comments</label><textarea value={form.teacher_comments} onChange={(e) => setForm({ ...form, teacher_comments: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Record'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Certification Form Modal
// ---------------------------------------------------------------------------
function CertFormModal({ beneficiaries, programs, onClose, onSaved }: {
  beneficiaries: Beneficiary[];
  programs: Program[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ beneficiary_id: '', program_id: '', certificate_name: '', issuer: '', issue_date: '', expiry_date: '', file_url: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('certifications').insert({
      beneficiary_id: form.beneficiary_id,
      program_id: form.program_id || null,
      certificate_name: form.certificate_name,
      issuer: form.issuer || null,
      issue_date: form.issue_date || null,
      expiry_date: form.expiry_date || null,
      file_url: form.file_url || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Add Certification" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Student *</label>
          <select required value={form.beneficiary_id} onChange={(e) => setForm({ ...form, beneficiary_id: e.target.value })} className="input">
            <option value="">Select student</option>
            {beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.first_name} {b.last_name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Education Program</label>
          <select value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })} className="input">
            <option value="">Select program (optional)</option>
            {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div><label className="label">Certificate Name *</label><input required value={form.certificate_name} onChange={(e) => setForm({ ...form, certificate_name: e.target.value })} className="input" /></div>
        <div><label className="label">Issuer</label><input value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} className="input" /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Issue Date</label><input type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} className="input" /></div>
          <div><label className="label">Expiry Date</label><input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="input" /></div>
        </div>
        <div><label className="label">File URL</label><input value={form.file_url} onChange={(e) => setForm({ ...form, file_url: e.target.value })} className="input" placeholder="Link to certificate file" /></div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Add Certificate'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Course Form Modal (creates an education-type program)
// ---------------------------------------------------------------------------
function CourseFormModal({ managerId, onClose, onSaved }: {
  managerId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '', description: '', start_date: '', end_date: '',
    status: 'planning', budget: '0', location: '', objectives: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('programs').insert({
      name: form.name,
      description: form.description || null,
      program_type: 'education',
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      status: form.status,
      budget: parseFloat(form.budget) || 0,
      location: form.location || null,
      objectives: form.objectives || null,
      manager_id: managerId || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Create Education Course" size="lg">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Course Name *</label>
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Start Date</label><input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="input" /></div>
          <div><label className="label">End Date</label><input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="input" /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input">
              <option value="planning">Planning</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
          <div><label className="label">Budget (KSh)</label><input type="number" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} className="input" /></div>
        </div>
        <div><label className="label">Location</label><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="input" /></div>
        <div><label className="label">Objectives</label><textarea value={form.objectives} onChange={(e) => setForm({ ...form, objectives: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Creating...' : 'Create Course'}</button>
        </div>
      </form>
    </Modal>
  );
}
