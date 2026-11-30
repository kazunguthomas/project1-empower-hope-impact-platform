import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { StatCard } from '../components/StatCard';
import {
  Plus, Search, User, Calendar, Award, Briefcase, GraduationCap,
  TrendingUp, ChevronRight, FileText, MessageSquare, Star, Trash2, Send,
} from 'lucide-react';
import type {
  StudentJourney, JourneyStage, MilestoneStatus,
  Cohort, VocationalCourse, Beneficiary, Mentor, JourneyTestimony,
} from '../types';
import { JOURNEY_STAGE_LABELS, JOURNEY_STAGES, TESTIMONY_TYPE_LABELS } from '../types';
import { canVetAndEvaluate } from '../lib/permissions';

export function StudentJourneyPage() {
  const { profile } = useAuth();
  const [journeys, setJourneys] = useState<StudentJourney[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [courses, setCourses] = useState<VocationalCourse[]>([]);
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [selectedJourney, setSelectedJourney] = useState<StudentJourney | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const results = await Promise.allSettled([
      supabase
        .from('student_journey')
        .select('*, beneficiary:beneficiaries(*), cohort:cohorts(*), course:vocational_courses(*), mentor:mentors(*)')
        .order('stage_date', { ascending: false }),
      supabase.from('beneficiaries').select('*').order('first_name'),
      supabase.from('cohorts').select('*').order('name'),
      supabase.from('vocational_courses').select('*').order('name'),
      supabase.from('mentors').select('*, profile:profiles(*)').order('created_at', { ascending: false }),
    ]);
    const [jRes, benRes, coRes, courseRes, mentorRes] = results;
    const j = jRes.status === 'fulfilled' ? jRes.value : null;
    const b = benRes.status === 'fulfilled' ? benRes.value : null;
    const co = coRes.status === 'fulfilled' ? coRes.value : null;
    const cr = courseRes.status === 'fulfilled' ? courseRes.value : null;
    const mr = mentorRes.status === 'fulfilled' ? mentorRes.value : null;
    setJourneys((j?.data || []) as StudentJourney[]);
    setBeneficiaries((b?.data || []) as Beneficiary[]);
    setCohorts((co?.data || []) as Cohort[]);
    setCourses((cr?.data || []) as VocationalCourse[]);
    setMentors((mr?.data || []) as Mentor[]);
    if (results.some((r) => r.status === 'rejected' || (r.status === 'fulfilled' && r.value.error))) {
      setError('Failed to load student journey data');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filtered journeys
  const filteredJourneys = journeys.filter((j) => {
    if (stageFilter !== 'all' && j.stage !== stageFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const ben = `${j.beneficiary?.first_name || ''} ${j.beneficiary?.last_name || ''}`.toLowerCase();
      const milestone = j.milestone?.toLowerCase() || '';
      const course = j.course?.name?.toLowerCase() || '';
      if (!ben.includes(q) && !milestone.includes(q) && !course.includes(q)) return false;
    }
    return true;
  });

  const handleRowClick = (j: StudentJourney) => {
    setSelectedJourney(j);
    setShowDetail(true);
  };

  const columns = [
    {
      key: 'beneficiary',
      label: 'Beneficiary',
      sortable: true,
      sortValue: (j: StudentJourney) =>
        `${j.beneficiary?.first_name || ''} ${j.beneficiary?.last_name || ''}`,
      render: (j: StudentJourney) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center">
            <User className="w-4 h-4" />
          </div>
          <span className="font-medium text-earth-800">
            {j.beneficiary?.first_name} {j.beneficiary?.last_name}
          </span>
        </div>
      ),
    },
    {
      key: 'stage',
      label: 'Stage',
      sortable: true,
      sortValue: (j: StudentJourney) => j.stage,
      render: (j: StudentJourney) => (
        <span className="badge bg-brand-100 text-brand-700 border-brand-200">
          {JOURNEY_STAGE_LABELS[j.stage] || j.stage}
        </span>
      ),
    },
    {
      key: 'milestone',
      label: 'Milestone',
      sortable: true,
      sortValue: (j: StudentJourney) => j.milestone || '',
      render: (j: StudentJourney) => (
        <span className="text-earth-600">{j.milestone || '—'}</span>
      ),
    },
    {
      key: 'milestone_status',
      label: 'Milestone Status',
      render: (j: StudentJourney) => <StatusBadge status={j.milestone_status || "pending"} />,
    },
    {
      key: 'stage_date',
      label: 'Stage Date',
      sortable: true,
      sortValue: (j: StudentJourney) => (j.stage_date || ''),
      render: (j: StudentJourney) => (
        <span className="text-earth-600">{(j.stage_date || '')}</span>
      ),
    },
    {
      key: 'course',
      label: 'Course',
      sortable: true,
      sortValue: (j: StudentJourney) => j.course?.name || '',
      render: (j: StudentJourney) => (
        <span className="text-earth-600">{j.course?.name || '—'}</span>
      ),
    },
    {
      key: 'mentor',
      label: 'Mentor',
      sortable: true,
      sortValue: (j: StudentJourney) => j.mentor?.profile?.full_name || '',
      render: (j: StudentJourney) => (
        <span className="text-earth-600">{j.mentor?.profile?.full_name || '—'}</span>
      ),
    },
    {
      key: 'action',
      label: '',
      render: () => <ChevronRight className="w-4 h-4 text-earth-400" />,
    },
  ];

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Student Journey</h1>
          <p className="text-earth-500 text-sm mt-0.5">
            {journeys.length} journey records tracked
          </p>
        </div>
        {canVetAndEvaluate(profile) && (
          <button onClick={() => setShowForm(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Journey Entry
          </button>
        )}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="Total Records"
          value={journeys.length}
          icon={<FileText className="w-5 h-5" />}
          color="brand"
        />
        <StatCard
          label="In Training"
          value={journeys.filter((j) => j.stage === 'in_training').length}
          icon={<GraduationCap className="w-5 h-5" />}
          color="info"
        />
        <StatCard
          label="Certified"
          value={journeys.filter((j) => j.stage === 'certified').length}
          icon={<Award className="w-5 h-5" />}
          color="accent"
        />
        <StatCard
          label="Employed"
          value={journeys.filter((j) => j.stage === 'employed').length}
          icon={<Briefcase className="w-5 h-5" />}
          color="accent"
        />
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
          <input
            type="text"
            placeholder="Search beneficiaries, milestones, courses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="input md:w-48"
        >
          <option value="all">All Stages</option>
          {JOURNEY_STAGES.map((s) => (
            <option key={s} value={s}>{JOURNEY_STAGE_LABELS[s]}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      {filteredJourneys.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<TrendingUp className="w-8 h-8" />}
            title="No journey records found"
            message="Try adjusting your filters or add a new journey entry to get started."
          />
        </div>
      ) : (
        <DataTable
          data={filteredJourneys}
          columns={columns}
          onRowClick={handleRowClick}
          emptyMessage="No journey records match your filters"
        />
      )}

      {showForm && (
        <JourneyFormModal
          beneficiaries={beneficiaries}
          cohorts={cohorts}
          courses={courses}
          mentors={mentors}
          recordedBy={profile?.id}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            loadData();
          }}
        />
      )}

      {showDetail && selectedJourney && (
        <JourneyDetailModal
          journey={selectedJourney}
          onClose={() => {
            setShowDetail(false);
            setSelectedJourney(null);
          }}
        />
      )}
    </div>
  );
}

function JourneyFormModal({
  beneficiaries,
  cohorts,
  courses,
  mentors,
  recordedBy,
  onClose,
  onSaved,
}: {
  beneficiaries: Beneficiary[];
  cohorts: Cohort[];
  courses: VocationalCourse[];
  mentors: Mentor[];
  recordedBy?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    beneficiary_id: '',
    cohort_id: '',
    course_id: '',
    stage: 'registered' as JourneyStage,
    stage_date: new Date().toISOString().slice(0, 10),
    milestone: '',
    milestone_status: 'pending' as MilestoneStatus,
    description: '',
    assigned_mentor_id: '',
    skills_acquired: '',
    certification_received: '',
    employment_status: '',
    income_level: '',
    notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('student_journey').insert({
      beneficiary_id: form.beneficiary_id,
      cohort_id: form.cohort_id || null,
      course_id: form.course_id || null,
      stage: form.stage,
      stage_date: form.stage_date,
      milestone: form.milestone || null,
      milestone_status: form.milestone_status,
      description: form.description || null,
      assigned_mentor_id: form.assigned_mentor_id || null,
      skills_acquired: form.skills_acquired
        ? form.skills_acquired.split(',').map((s) => s.trim()).filter(Boolean)
        : [],
      certification_received: form.certification_received || null,
      employment_status: form.employment_status || null,
      income_level: form.income_level ? parseInt(form.income_level) : null,
      notes: form.notes || null,
      recorded_by: recordedBy || null,
    });
    if (error) {
      setError(error.message);
      setSaving(false);
    } else {
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="Add Journey Entry" size="lg">
      {error && (
        <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Beneficiary *</label>
            <select
              required
              value={form.beneficiary_id}
              onChange={(e) => setForm({ ...form, beneficiary_id: e.target.value })}
              className="input"
            >
              <option value="">Select beneficiary</option>
              {beneficiaries.map((b) => (
                <option key={b.id} value={b.id}>{b.first_name} {b.last_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Cohort</label>
            <select
              value={form.cohort_id}
              onChange={(e) => setForm({ ...form, cohort_id: e.target.value })}
              className="input"
            >
              <option value="">No cohort</option>
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Course</label>
            <select
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
              className="input"
            >
              <option value="">No course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Assigned Mentor</label>
            <select
              value={form.assigned_mentor_id}
              onChange={(e) => setForm({ ...form, assigned_mentor_id: e.target.value })}
              className="input"
            >
              <option value="">No mentor</option>
              {mentors.map((m) => (
                <option key={m.id} value={m.id}>{m.profile?.full_name || 'Unknown'}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Stage *</label>
            <select
              required
              value={form.stage}
              onChange={(e) => setForm({ ...form, stage: e.target.value as JourneyStage })}
              className="input"
            >
              {JOURNEY_STAGES.map((s) => (
                <option key={s} value={s}>{JOURNEY_STAGE_LABELS[s]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Stage Date *</label>
            <input
              type="date"
              required
              value={form.stage_date}
              onChange={(e) => setForm({ ...form, stage_date: e.target.value })}
              className="input"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Milestone</label>
            <input
              value={form.milestone}
              onChange={(e) => setForm({ ...form, milestone: e.target.value })}
              className="input"
              placeholder="e.g. Completed Module 1"
            />
          </div>
          <div>
            <label className="label">Milestone Status</label>
            <select
              value={form.milestone_status}
              onChange={(e) => setForm({ ...form, milestone_status: e.target.value as MilestoneStatus })}
              className="input"
            >
              <option value="pending">Pending</option>
              <option value="achieved">Achieved</option>
              <option value="missed">Missed</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">Description</label>
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input"
            rows={2}
          />
        </div>
        <div>
          <label className="label">Skills Acquired (comma-separated)</label>
          <input
            value={form.skills_acquired}
            onChange={(e) => setForm({ ...form, skills_acquired: e.target.value })}
            className="input"
            placeholder="e.g. Plumbing, Customer Service, First Aid"
          />
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="label">Certification</label>
            <input
              value={form.certification_received}
              onChange={(e) => setForm({ ...form, certification_received: e.target.value })}
              className="input"
              placeholder="e.g. Certificate IV"
            />
          </div>
          <div>
            <label className="label">Employment Status</label>
            <input
              value={form.employment_status}
              onChange={(e) => setForm({ ...form, employment_status: e.target.value })}
              className="input"
              placeholder="e.g. Employed"
            />
          </div>
          <div>
            <label className="label">Income Level (KES)</label>
            <input
              type="number"
              value={form.income_level}
              onChange={(e) => setForm({ ...form, income_level: e.target.value })}
              className="input"
            />
          </div>
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="input"
            rows={2}
          />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : 'Add Entry'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function JourneyDetailModal({
  journey,
  onClose,
}: {
  journey: StudentJourney;
  onClose: () => void;
}) {
  const [history, setHistory] = useState<StudentJourney[]>([]);
  const [testimonies, setTestimonies] = useState<JourneyTestimony[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [activeView, setActiveView] = useState<'journey' | 'testimonies'>('journey');
  const [showTestimonyForm, setShowTestimonyForm] = useState(false);

  useEffect(() => {
    async function loadHistory() {
      const [jRes, tRes] = await Promise.all([
        supabase
          .from('student_journey')
          .select('*, beneficiary:beneficiaries(*), cohort:cohorts(*), course:vocational_courses(*), mentor:mentors(*)')
          .eq('beneficiary_id', journey.beneficiary_id)
          .order('stage_date', { ascending: true }),
        supabase
          .from('journey_testimonies')
          .select('*, beneficiary:beneficiaries(*), recorder:profiles!recorded_by(*)')
          .eq('beneficiary_id', journey.beneficiary_id)
          .order('created_at', { ascending: false }),
      ]);
      setHistory((jRes.data || []) as StudentJourney[]);
      setTestimonies((tRes.data || []) as JourneyTestimony[]);
      setLoadingHistory(false);
    }
    loadHistory();
  }, [journey.beneficiary_id]);

  return (
    <Modal open onClose={onClose} title="Journey Details" size="lg">
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-earth-800">
              {journey.beneficiary?.first_name} {journey.beneficiary?.last_name}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <span className="badge bg-brand-100 text-brand-700 border-brand-200">
                {JOURNEY_STAGE_LABELS[journey.stage] || journey.stage}
              </span>
              <StatusBadge status={journey.milestone_status || "pending"} />
            </div>
          </div>
        </div>

        {/* Current entry info */}
        <div className="grid grid-cols-2 gap-4">
          <InfoItem icon={<Calendar className="w-4 h-4" />} label="Stage Date" value={journey.stage_date} />
          <InfoItem icon={<Award className="w-4 h-4" />} label="Milestone" value={journey.milestone || '—'} />
          <InfoItem icon={<GraduationCap className="w-4 h-4" />} label="Course" value={journey.course?.name || '—'} />
          <InfoItem icon={<Briefcase className="w-4 h-4" />} label="Employment" value={journey.employment_status || '—'} />
          <InfoItem icon={<Award className="w-4 h-4" />} label="Certification" value={journey.certification_received || '—'} />
          <InfoItem icon={<TrendingUp className="w-4 h-4" />} label="Income Level" value={journey.income_level != null ? `KES ${journey.income_level}` : '—'} />
        </div>

        {/* Skills */}
        {journey.skills_acquired && journey.skills_acquired.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-earth-700 mb-2">Skills Acquired</h4>
            <div className="flex flex-wrap gap-2">
              {journey.skills_acquired.map((skill, i) => (
                <span key={i} className="badge bg-accent-50 text-accent-700 border-accent-200">
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Description & notes */}
        {journey.description && (
          <div>
            <h4 className="text-sm font-semibold text-earth-700 mb-1">Description</h4>
            <p className="text-sm text-earth-600">{journey.description}</p>
          </div>
        )}
        {journey.notes && (
          <div>
            <h4 className="text-sm font-semibold text-earth-700 mb-1">Notes</h4>
            <p className="text-sm text-earth-600">{journey.notes}</p>
          </div>
        )}

        {/* Journey history */}
        <div>
          <h4 className="text-sm font-semibold text-earth-700 mb-2">
            Complete Journey History ({history.length})
          </h4>
          {loadingHistory ? (
            <div className="flex justify-center py-4">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-600" />
            </div>
          ) : history.length === 0 ? (
            <p className="text-sm text-earth-400">No other journey records.</p>
          ) : (
            <div className="space-y-2">
              {history.map((h) => (
                <div
                  key={h.id}
                  className={`card p-3 ${h.id === journey.id ? 'border-brand-300 bg-brand-50' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="badge bg-brand-100 text-brand-700 border-brand-200 text-xs">
                        {JOURNEY_STAGE_LABELS[h.stage] || h.stage}
                      </span>
                      <span className="text-sm font-medium text-earth-700">
                        {h.milestone || '—'}
                      </span>
                    </div>
                    <span className="text-xs text-earth-500">{h.stage_date}</span>
                  </div>
                  {h.description && (
                    <p className="text-xs text-earth-500 mt-1">{h.description}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="text-earth-400 mt-0.5">{icon}</div>
      <div>
        <p className="text-xs text-earth-500">{label}</p>
        <p className="text-sm font-medium text-earth-700">{value}</p>
      </div>
    </div>
  );
}

// ============================================================
// Testimony Section (within Journey Detail)
// ============================================================
function TestimonySection({
  beneficiaryId, journeyId, testimonies, showForm, onToggleForm, onSaved,
}: {
  beneficiaryId: string;
  journeyId: string;
  testimonies: JourneyTestimony[];
  showForm: boolean;
  onToggleForm: () => void;
  onSaved: () => void;
}) {
  const { profile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    testimony_type: 'experience',
    title: '',
    content: '',
    rating: '',
    recommendations: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error: insertError } = await supabase.from('journey_testimonies').insert({
      beneficiary_id: beneficiaryId,
      journey_id: journeyId,
      testimony_type: form.testimony_type,
      title: form.title || null,
      content: form.content,
      rating: form.rating ? parseInt(form.rating) : null,
      recommendations: form.recommendations || null,
      recorded_by: profile?.id || null,
    });
    if (insertError) {
      setError(insertError.message);
      setSaving(false);
    } else {
      setForm({ testimony_type: 'experience', title: '', content: '', rating: '', recommendations: '' });
      onSaved();
    }
  };

  const handleDelete = async (id: string) => {
    await supabase.from('journey_testimonies').delete().eq('id', id);
    onSaved();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-earth-500">Beneficiary testimonies and recommendations about their program experience.</p>
        <button onClick={onToggleForm} className="btn-primary text-sm">
          {showForm ? 'Cancel' : <><Plus className="w-4 h-4" /> Add Testimony</>}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="card p-4 space-y-3">
          {error && <div className="p-2.5 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Type *</label>
              <select required value={form.testimony_type} onChange={(e) => setForm({ ...form, testimony_type: e.target.value })} className="input">
                {Object.entries(TESTIMONY_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Rating (1-5)</label>
              <select value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })} className="input">
                <option value="">No rating</option>
                {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n} stars</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Title</label>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" placeholder="Short title for this testimony" />
          </div>
          <div>
            <label className="label">Testimony *</label>
            <textarea required value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="input" rows={3} placeholder="The beneficiary's testimony about their experience..." />
          </div>
          <div>
            <label className="label">Recommendations</label>
            <textarea value={form.recommendations} onChange={(e) => setForm({ ...form, recommendations: e.target.value })} className="input" rows={2} placeholder="Any recommendations from the beneficiary for improving the program..." />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary text-sm">
              <Send className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Testimony'}
            </button>
          </div>
        </form>
      )}

      {testimonies.length === 0 ? (
        <div className="text-center py-8">
          <MessageSquare className="w-10 h-10 text-earth-300 mx-auto mb-2" />
          <p className="text-sm text-earth-400">No testimonies recorded yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {testimonies.map((t) => (
            <div key={t.id} className="card p-4">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="badge bg-accent-50 text-accent-700 border-accent-200 text-xs">{TESTIMONY_TYPE_LABELS[t.testimony_type] || t.testimony_type}</span>
                  {t.rating && (
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map(n => (
                        <Star key={n} className={`w-3.5 h-3.5 ${n <= t.rating! ? 'text-warning-500 fill-warning-500' : 'text-earth-200'}`} />
                      ))}
                    </div>
                  )}
                </div>
                <button onClick={() => handleDelete(t.id)} className="p-1 hover:bg-error-50 rounded text-error-400 transition-colors">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {t.title && <h4 className="text-sm font-semibold text-earth-700 mb-1">{t.title}</h4>}
              <p className="text-sm text-earth-600 mb-2">{t.content}</p>
              {t.recommendations && (
                <div className="mt-2 p-2 bg-earth-50 rounded text-xs text-earth-600">
                  <span className="font-medium text-earth-700">Recommendation: </span>{t.recommendations}
                </div>
              )}
              <p className="text-xs text-earth-400 mt-2">
                {t.recorder?.full_name ? `Recorded by ${t.recorder.full_name} · ` : ''}{new Date(t.created_at).toLocaleDateString()}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
