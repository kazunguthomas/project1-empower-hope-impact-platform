import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { StatCard } from '../components/StatCard';
import {
  Plus, Search, Users, Calendar, MapPin, UserCog, ClipboardCheck,
  GraduationCap, Building2, ChevronRight, FileText, Award,
} from 'lucide-react';
import type {
  Cohort, CohortApplication, CohortStatus, CohortApplicationStatus, VettingStatus,
  VocationalCourse, Partner, Beneficiary,
} from '../types';
import { COHORT_STATUS_LABELS } from '../types';
import { canRecruitStudents, canVetAndEvaluate } from '../lib/permissions';

export function CohortsPage() {
  const { profile } = useAuth();
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [applications, setApplications] = useState<CohortApplication[]>([]);
  const [courses, setCourses] = useState<VocationalCourse[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'cohorts' | 'applications'>('cohorts');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [showAppForm, setShowAppForm] = useState(false);
  const [selectedCohort, setSelectedCohort] = useState<Cohort | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedApp, setSelectedApp] = useState<CohortApplication | null>(null);
  const [showVetting, setShowVetting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const results = await Promise.allSettled([
      supabase
        .from('cohorts')
        .select('*, course:vocational_courses(*), partner:partners(*)')
        .order('created_at', { ascending: false }),
      supabase
        .from('cohort_applications')
        .select('*, cohort:cohorts(*), beneficiary:beneficiaries(*)')
        .order('application_date', { ascending: false }),
      supabase.from('vocational_courses').select('*').order('name'),
      supabase.from('partners').select('*').order('name'),
      supabase.from('beneficiaries').select('*').order('first_name'),
    ]);
    const [cRes, aRes, courseRes, partnerRes, benRes] = results;
    const c = cRes.status === 'fulfilled' ? cRes.value : null;
    const a = aRes.status === 'fulfilled' ? aRes.value : null;
    const cr = courseRes.status === 'fulfilled' ? courseRes.value : null;
    const pr = partnerRes.status === 'fulfilled' ? partnerRes.value : null;
    const br = benRes.status === 'fulfilled' ? benRes.value : null;
    setCohorts((c?.data || []) as Cohort[]);
    setApplications((a?.data || []) as CohortApplication[]);
    setCourses((cr?.data || []) as VocationalCourse[]);
    setPartners((pr?.data || []) as Partner[]);
    setBeneficiaries((br?.data || []) as Beneficiary[]);
    if (results.some((r) => r.status === 'rejected' || (r.status === 'fulfilled' && r.value.error))) {
      setError('Failed to load cohort data');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filtered cohorts
  const filteredCohorts = cohorts.filter((co) => {
    if (statusFilter !== 'all' && co.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const name = co.name.toLowerCase();
      const course = co.course?.name?.toLowerCase() || '';
      const partner = co.partner?.name?.toLowerCase() || '';
      if (!name.includes(q) && !course.includes(q) && !partner.includes(q)) return false;
    }
    return true;
  });

  // Filtered applications
  const filteredApps = applications.filter((ap) => {
    if (statusFilter !== 'all' && ap.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const ben = `${ap.beneficiary?.first_name || ''} ${ap.beneficiary?.last_name || ''}`.toLowerCase();
      const cohort = ap.cohort?.name?.toLowerCase() || '';
      if (!ben.includes(q) && !cohort.includes(q)) return false;
    }
    return true;
  });

  const handleCohortRowClick = (c: Cohort) => {
    setSelectedCohort(c);
    setShowDetail(true);
  };

  const handleAppRowClick = (a: CohortApplication) => {
    setSelectedApp(a);
    setShowVetting(true);
  };

  const cohortColumns = [
    {
      key: 'name',
      label: 'Cohort',
      sortable: true,
      sortValue: (c: Cohort) => c.name,
      render: (c: Cohort) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-brand-100 text-brand-700 flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
          <span className="font-medium text-earth-800">{c.name}</span>
        </div>
      ),
    },
    {
      key: 'course',
      label: 'Course',
      sortable: true,
      sortValue: (c: Cohort) => c.course?.name || '',
      render: (c: Cohort) => (
        <span className="text-earth-600">{c.course?.name || '—'}</span>
      ),
    },
    {
      key: 'partner',
      label: 'Partner',
      sortable: true,
      sortValue: (c: Cohort) => c.partner?.name || '',
      render: (c: Cohort) => (
        <span className="text-earth-600">{c.partner?.name || '—'}</span>
      ),
    },
    {
      key: 'start_date',
      label: 'Start Date',
      sortable: true,
      sortValue: (c: Cohort) => c.start_date || '',
      render: (c: Cohort) => (
        <span className="text-earth-600">{c.start_date || '—'}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (c: Cohort) => <StatusBadge status={c.status} />,
    },
    {
      key: 'capacity',
      label: 'Capacity',
      render: (c: Cohort) => {
        const enrolled = applications.filter(
          (a) => a.cohort_id === c.id && a.status === 'enrolled',
        ).length;
        return (
          <span className="text-earth-600">
            {enrolled} / {c.max_capacity}
          </span>
        );
      },
    },
    {
      key: 'action',
      label: '',
      render: () => <ChevronRight className="w-4 h-4 text-earth-400" />,
    },
  ];

  const appColumns = [
    {
      key: 'beneficiary',
      label: 'Beneficiary',
      sortable: true,
      sortValue: (a: CohortApplication) =>
        `${a.beneficiary?.first_name || ''} ${a.beneficiary?.last_name || ''}`,
      render: (a: CohortApplication) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">
            {(a.beneficiary?.first_name?.charAt(0) || '?')}
            {(a.beneficiary?.last_name?.charAt(0) || '')}
          </div>
          <span className="font-medium text-earth-800">
            {a.beneficiary?.first_name} {a.beneficiary?.last_name}
          </span>
        </div>
      ),
    },
    {
      key: 'cohort',
      label: 'Cohort',
      sortable: true,
      sortValue: (a: CohortApplication) => a.cohort?.name || '',
      render: (a: CohortApplication) => (
        <span className="text-earth-600">{a.cohort?.name || '—'}</span>
      ),
    },
    {
      key: 'application_date',
      label: 'Applied On',
      sortable: true,
      sortValue: (a: CohortApplication) => a.application_date,
      render: (a: CohortApplication) => (
        <span className="text-earth-600">{a.application_date}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (a: CohortApplication) => <StatusBadge status={a.status} />,
    },
    {
      key: 'vetting_status',
      label: 'Vetting',
      render: (a: CohortApplication) => <StatusBadge status={a.vetting_status} />,
    },
    {
      key: 'eligibility_score',
      label: 'Score',
      sortable: true,
      sortValue: (a: CohortApplication) => a.eligibility_score ?? -1,
      render: (a: CohortApplication) => (
        <span className="font-medium text-earth-700">
          {a.eligibility_score != null ? `${a.eligibility_score}/100` : '—'}
        </span>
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
          <h1 className="text-2xl font-bold text-earth-800">Cohorts</h1>
          <p className="text-earth-500 text-sm mt-0.5">
            {cohorts.length} cohorts · {applications.length} applications
          </p>
        </div>
        {(canRecruitStudents(profile) || canVetAndEvaluate(profile)) && (
          <div className="flex gap-2">
            {activeTab === 'applications' && canRecruitStudents(profile) && (
              <button onClick={() => setShowAppForm(true)} className="btn-secondary">
                <Plus className="w-4 h-4" /> Add Application
              </button>
            )}
            {canVetAndEvaluate(profile) && (
              <button onClick={() => setShowForm(true)} className="btn-primary">
                <Plus className="w-4 h-4" /> Add Cohort
              </button>
            )}
          </div>
        )}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="Total Cohorts"
          value={cohorts.length}
          icon={<Users className="w-5 h-5" />}
          color="brand"
        />
        <StatCard
          label="Recruiting"
          value={cohorts.filter((c) => c.status === 'recruiting').length}
          icon={<ClipboardCheck className="w-5 h-5" />}
          color="accent"
        />
        <StatCard
          label="In Progress"
          value={cohorts.filter((c) => c.status === 'in_progress').length}
          icon={<GraduationCap className="w-5 h-5" />}
          color="info"
        />
        <StatCard
          label="Completed"
          value={cohorts.filter((c) => c.status === 'completed').length}
          icon={<Award className="w-5 h-5" />}
          color="accent"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-earth-100 overflow-x-auto">
        {(['cohorts', 'applications'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => {
              setActiveTab(tab);
              setStatusFilter('all');
              setSearch('');
            }}
            className={`px-4 py-2.5 text-sm font-medium capitalize whitespace-nowrap transition-colors ${
              activeTab === tab
                ? 'text-brand-700 border-b-2 border-brand-600'
                : 'text-earth-500 hover:text-earth-700'
            }`}
          >
            {tab === 'cohorts' ? `Cohorts (${cohorts.length})` : `Applications (${applications.length})`}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
          <input
            type="text"
            placeholder={activeTab === 'cohorts' ? 'Search cohorts, courses, partners...' : 'Search beneficiaries, cohorts...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input md:w-44"
        >
          <option value="all">All Status</option>
          {activeTab === 'cohorts'
            ? Object.entries(COHORT_STATUS_LABELS).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))
            : (['pending', 'under_review', 'eligible', 'ineligible', 'enrolled', 'rejected', 'withdrawn'] as CohortApplicationStatus[]).map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</option>
              ))}
        </select>
      </div>

      {/* Tables */}
      {activeTab === 'cohorts' ? (
        filteredCohorts.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<Users className="w-8 h-8" />}
              title="No cohorts found"
              message="Try adjusting your filters or add a new cohort to get started."
            />
          </div>
        ) : (
          <DataTable
            data={filteredCohorts}
            columns={cohortColumns}
            onRowClick={handleCohortRowClick}
            emptyMessage="No cohorts match your filters"
          />
        )
      ) : filteredApps.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<ClipboardCheck className="w-8 h-8" />}
            title="No applications found"
            message="Try adjusting your filters or add a new application."
          />
        </div>
      ) : (
        <DataTable
          data={filteredApps}
          columns={appColumns}
          onRowClick={handleAppRowClick}
          emptyMessage="No applications match your filters"
        />
      )}

      {showForm && (
        <CohortFormModal
          courses={courses}
          partners={partners}
          createdBy={profile?.id}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            loadData();
          }}
        />
      )}

      {showAppForm && (
        <ApplicationFormModal
          cohorts={cohorts}
          beneficiaries={beneficiaries}
          onClose={() => setShowAppForm(false)}
          onSaved={() => {
            setShowAppForm(false);
            loadData();
          }}
        />
      )}

      {showDetail && selectedCohort && (
        <CohortDetailModal
          cohort={selectedCohort}
          applications={applications}
          onClose={() => {
            setShowDetail(false);
            setSelectedCohort(null);
          }}
        />
      )}

      {showVetting && selectedApp && (
        <VettingModal
          application={selectedApp}
          vettedBy={profile?.id}
          readOnly={!canVetAndEvaluate(profile)}
          onClose={() => {
            setShowVetting(false);
            setSelectedApp(null);
          }}
          onSaved={() => {
            setShowVetting(false);
            setSelectedApp(null);
            loadData();
          }}
        />
      )}
    </div>
  );
}

function CohortFormModal({
  courses,
  partners,
  createdBy,
  onClose,
  onSaved,
}: {
  courses: VocationalCourse[];
  partners: Partner[];
  createdBy?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    course_id: '',
    partner_id: '',
    start_date: '',
    end_date: '',
    registration_deadline: '',
    max_capacity: '30',
    location: '',
    facilitator: '',
    status: 'recruiting' as CohortStatus,
    vetting_criteria: '',
    notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('cohorts').insert({
      name: form.name,
      course_id: form.course_id,
      partner_id: form.partner_id || null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      registration_deadline: form.registration_deadline || null,
      max_capacity: parseInt(form.max_capacity) || 30,
      location: form.location || null,
      facilitator: form.facilitator || null,
      status: form.status,
      vetting_criteria: form.vetting_criteria || null,
      notes: form.notes || null,
      created_by: createdBy || null,
    });
    if (error) {
      setError(error.message);
      setSaving(false);
    } else {
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="Add New Cohort" size="lg">
      {error && (
        <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Cohort Name *</label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="input"
            placeholder="e.g. Hair & Beauty Cohort 2024"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Course *</label>
            <select
              required
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
              className="input"
            >
              <option value="">Select course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Partner</label>
            <select
              value={form.partner_id}
              onChange={(e) => setForm({ ...form, partner_id: e.target.value })}
              className="input"
            >
              <option value="">No partner</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Start Date</label>
            <input
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="label">End Date</label>
            <input
              type="date"
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              className="input"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Registration Deadline</label>
            <input
              type="date"
              value={form.registration_deadline}
              onChange={(e) => setForm({ ...form, registration_deadline: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="label">Max Capacity</label>
            <input
              type="number"
              value={form.max_capacity}
              onChange={(e) => setForm({ ...form, max_capacity: e.target.value })}
              className="input"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Location</label>
            <input
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="input"
              placeholder="e.g. Nairobi"
            />
          </div>
          <div>
            <label className="label">Facilitator</label>
            <input
              value={form.facilitator}
              onChange={(e) => setForm({ ...form, facilitator: e.target.value })}
              className="input"
            />
          </div>
        </div>
        <div>
          <label className="label">Status</label>
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as CohortStatus })}
            className="input"
          >
            {Object.entries(COHORT_STATUS_LABELS).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Vetting Criteria</label>
          <textarea
            value={form.vetting_criteria}
            onChange={(e) => setForm({ ...form, vetting_criteria: e.target.value })}
            className="input"
            rows={2}
            placeholder="e.g. Age 18-35, basic literacy, commitment to attend"
          />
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
            {saving ? 'Saving...' : 'Create Cohort'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ApplicationFormModal({
  cohorts,
  beneficiaries,
  onClose,
  onSaved,
}: {
  cohorts: Cohort[];
  beneficiaries: Beneficiary[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    cohort_id: '',
    beneficiary_id: '',
    application_date: new Date().toISOString().slice(0, 10),
    motivation: '',
    notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('cohort_applications').insert({
      cohort_id: form.cohort_id,
      beneficiary_id: form.beneficiary_id,
      application_date: form.application_date,
      motivation: form.motivation || null,
      notes: form.notes || null,
    });
    if (error) {
      setError(error.message);
      setSaving(false);
    } else {
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="Add Application" size="md">
      {error && (
        <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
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
          <label className="label">Cohort *</label>
          <select
            required
            value={form.cohort_id}
            onChange={(e) => setForm({ ...form, cohort_id: e.target.value })}
            className="input"
          >
            <option value="">Select cohort</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Application Date</label>
          <input
            type="date"
            value={form.application_date}
            onChange={(e) => setForm({ ...form, application_date: e.target.value })}
            className="input"
          />
        </div>
        <div>
          <label className="label">Motivation</label>
          <textarea
            value={form.motivation}
            onChange={(e) => setForm({ ...form, motivation: e.target.value })}
            className="input"
            rows={2}
          />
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
            {saving ? 'Saving...' : 'Add Application'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function CohortDetailModal({
  cohort,
  applications,
  onClose,
}: {
  cohort: Cohort;
  applications: CohortApplication[];
  onClose: () => void;
}) {
  const cohortApps = applications.filter((a) => a.cohort_id === cohort.id);
  const enrolledCount = cohortApps.filter((a) => a.status === 'enrolled').length;

  return (
    <Modal open onClose={onClose} title="Cohort Details" size="lg">
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-earth-800">{cohort.name}</h3>
            <div className="flex items-center gap-2 mt-1">
              <StatusBadge status={cohort.status} />
              <span className="text-xs text-earth-500">
                {enrolledCount} / {cohort.max_capacity} enrolled
              </span>
            </div>
          </div>
        </div>

        {/* Info grid */}
        <div className="grid grid-cols-2 gap-4">
          <InfoItem icon={<GraduationCap className="w-4 h-4" />} label="Course" value={cohort.course?.name || '—'} />
          <InfoItem icon={<Building2 className="w-4 h-4" />} label="Partner" value={cohort.partner?.name || '—'} />
          <InfoItem icon={<Calendar className="w-4 h-4" />} label="Start Date" value={cohort.start_date || '—'} />
          <InfoItem icon={<Calendar className="w-4 h-4" />} label="End Date" value={cohort.end_date || '—'} />
          <InfoItem icon={<Calendar className="w-4 h-4" />} label="Registration Deadline" value={cohort.registration_deadline || '—'} />
          <InfoItem icon={<MapPin className="w-4 h-4" />} label="Location" value={cohort.location || '—'} />
          <InfoItem icon={<UserCog className="w-4 h-4" />} label="Facilitator" value={cohort.facilitator || '—'} />
          <InfoItem icon={<Users className="w-4 h-4" />} label="Applications" value={String(cohortApps.length)} />
        </div>

        {/* Vetting criteria */}
        {cohort.vetting_criteria && (
          <div className="card p-4 bg-earth-50">
            <h4 className="text-sm font-semibold text-earth-700 mb-1">Vetting Criteria</h4>
            <p className="text-sm text-earth-600">{cohort.vetting_criteria}</p>
          </div>
        )}

        {/* Notes */}
        {cohort.notes && (
          <div>
            <h4 className="text-sm font-semibold text-earth-700 mb-1">Notes</h4>
            <p className="text-sm text-earth-600">{cohort.notes}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function VettingModal({
  application,
  vettedBy,
  readOnly = false,
  onClose,
  onSaved,
}: {
  application: CohortApplication;
  vettedBy?: string;
  readOnly?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    vetting_status: application.vetting_status || 'pending',
    eligibility_score: application.eligibility_score?.toString() || '',
    vetting_notes: application.vetting_notes || '',
    status: application.status || 'pending',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setSaving(true);
    setError(null);
    const { error } = await supabase
      .from('cohort_applications')
      .update({
        vetting_status: form.vetting_status as VettingStatus,
        eligibility_score: form.eligibility_score ? parseInt(form.eligibility_score) : null,
        vetting_notes: form.vetting_notes || null,
        status: form.status as CohortApplicationStatus,
        vetted_by: vettedBy || null,
        vetted_at: new Date().toISOString(),
      })
      .eq('id', application.id);
    if (error) {
      setError(error.message);
      setSaving(false);
    } else {
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="Vetting & Application Review" size="lg">
      {error && (
        <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>
      )}
      <div className="space-y-5">
        {/* Beneficiary info */}
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-bold">
            {application.beneficiary?.first_name?.charAt(0) || '?'}
            {application.beneficiary?.last_name?.charAt(0) || ''}
          </div>
          <div>
            <h3 className="text-lg font-bold text-earth-800">
              {application.beneficiary?.first_name} {application.beneficiary?.last_name}
            </h3>
            <p className="text-sm text-earth-500">{application.cohort?.name}</p>
          </div>
        </div>

        {/* Beneficiary details */}
        <div className="grid grid-cols-2 gap-4">
          <InfoItem icon={<Calendar className="w-4 h-4" />} label="Applied On" value={application.application_date} />
          <InfoItem icon={<MapPin className="w-4 h-4" />} label="Location" value={application.beneficiary?.location || '—'} />
          <InfoItem icon={<FileText className="w-4 h-4" />} label="Education" value={application.beneficiary?.education_level || '—'} />
          <InfoItem icon={<Users className="w-4 h-4" />} label="Age" value={application.age != null ? String(application.age) : '—'} />
        </div>

        {/* Motivation */}
        {application.motivation && (
          <div className="card p-4 bg-earth-50">
            <h4 className="text-sm font-semibold text-earth-700 mb-1">Motivation</h4>
            <p className="text-sm text-earth-600">{application.motivation}</p>
          </div>
        )}

        {/* Vetting form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Vetting Status</label>
              <select
                value={form.vetting_status}
                onChange={(e) => setForm({ ...form, vetting_status: e.target.value as VettingStatus })}
                className="input"
                disabled={readOnly}
              >
                <option value="pending">Pending</option>
                <option value="passed">Passed</option>
                <option value="failed">Failed</option>
                <option value="conditional">Conditional</option>
              </select>
            </div>
            <div>
              <label className="label">Eligibility Score (0-100)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={form.eligibility_score}
                onChange={(e) => setForm({ ...form, eligibility_score: e.target.value })}
                className="input"
                disabled={readOnly}
              />
            </div>
          </div>
          <div>
            <label className="label">Application Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as CohortApplicationStatus })}
              className="input"
              disabled={readOnly}
            >
              <option value="pending">Pending</option>
              <option value="under_review">Under Review</option>
              <option value="eligible">Eligible</option>
              <option value="ineligible">Ineligible</option>
              <option value="enrolled">Enrolled</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div>
            <label className="label">Vetting Notes</label>
            <textarea
              value={form.vetting_notes}
              onChange={(e) => setForm({ ...form, vetting_notes: e.target.value })}
              className="input"
              rows={3}
              placeholder="Notes from the vetting interview..."
              disabled={readOnly}
            />
          </div>
          {readOnly && (
            <div className="p-3 bg-warning-50 border border-warning-200 rounded-lg text-sm text-warning-700">
              Vetting is performed by the Program department. You can view this application but cannot modify it.
            </div>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Close</button>
            {!readOnly && (
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Saving...' : 'Save Vetting'}
              </button>
            )}
          </div>
        </form>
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
