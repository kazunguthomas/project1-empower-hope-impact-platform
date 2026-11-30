import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { StatCard } from '../components/StatCard';
import {
  Plus,
  Briefcase,
  Building2,
  MapPin,
  Users,
  CheckCircle2,
  Pencil,
  X,
} from 'lucide-react';
import { JOB_TYPE_LABELS, type EmployerJob, type JobApplication, type JobType, type Beneficiary } from '../types';

const STAFF_ROLES = [
  'super_admin',
  'executive',
  'program_manager',
  'field_officer',
  'community_manager',
  'admin_manager',
];

type TabKey = 'jobs' | 'applications';

interface JobApplicationRow extends JobApplication {
  job?: EmployerJob | null;
  beneficiary?: Beneficiary | null;
}

const emptyForm = {
  employer_name: '',
  job_title: '',
  job_description: '',
  job_type: 'full_time' as JobType,
  salary_range: '',
  location: '',
  is_remote: false as boolean,
  required_skills: '',
  required_qualification: '',
  application_deadline: '',
  vacancies: '1',
};

export function MarketplacePage() {
  const { profile } = useAuth();
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [applications, setApplications] = useState<JobApplicationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [appsLoading, setAppsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appsError, setAppsError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>('jobs');
  const [showForm, setShowForm] = useState(false);
  const [editingJob, setEditingJob] = useState<EmployerJob | null>(null);

  const isStaff = !!profile && STAFF_ROLES.includes(profile.role);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: queryError } = await supabase
        .from('employer_marketplace')
        .select('*')
        .order('created_at', { ascending: false });
      if (queryError) throw queryError;
      setJobs((data || []) as EmployerJob[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load jobs');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadApplications = useCallback(async () => {
    setAppsLoading(true);
    setAppsError(null);
    try {
      const { data, error: queryError } = await supabase
        .from('job_applications')
        .select(
          '*, job:employer_marketplace(*), beneficiary:beneficiaries(*)',
        )
        .order('applied_date', { ascending: false });
      if (queryError) throw queryError;
      setApplications((data || []) as JobApplicationRow[]);
    } catch (err) {
      setAppsError(
        err instanceof Error ? err.message : 'Failed to load applications',
      );
    } finally {
      setAppsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (tab === 'applications' && applications.length === 0 && !appsError) {
      loadApplications();
    }
  }, [tab, applications.length, appsError, loadApplications]);

  const activeJobs = jobs.filter((j) => j.status === 'active');
  const totalVacancies = jobs.reduce((sum, j) => sum + (j.vacancies || 0), 0);

  const handleEdit = (job: EmployerJob) => {
    setEditingJob(job);
    setShowForm(true);
  };

  const handleAdd = () => {
    setEditingJob(null);
    setShowForm(true);
  };

  const handleSaved = () => {
    setShowForm(false);
    setEditingJob(null);
    loadJobs();
  };

  if (loading && jobs.length === 0) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadJobs} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800 flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-brand-600" /> Employer Marketplace
          </h1>
          <p className="text-earth-500 text-sm mt-0.5">
            Job opportunities and applications from employer partners
          </p>
        </div>
        {isStaff && (
          <button onClick={handleAdd} className="btn-primary">
            <Plus className="w-4 h-4" /> Post Job
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Jobs"
          value={jobs.length}
          icon={<Briefcase className="w-5 h-5" />}
          color="brand"
        />
        <StatCard
          label="Active Jobs"
          value={activeJobs.length}
          icon={<CheckCircle2 className="w-5 h-5" />}
          color="accent"
        />
        <StatCard
          label="Total Vacancies"
          value={totalVacancies}
          icon={<Users className="w-5 h-5" />}
          color="info"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-earth-100">
        <button
          onClick={() => setTab('jobs')}
          className={`px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'jobs'
              ? 'text-brand-700 border-b-2 border-brand-600'
              : 'text-earth-500 hover:text-earth-700'
          }`}
        >
          Job Listings
        </button>
        <button
          onClick={() => setTab('applications')}
          className={`px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'applications'
              ? 'text-brand-700 border-b-2 border-brand-600'
              : 'text-earth-500 hover:text-earth-700'
          }`}
        >
          Applications
        </button>
      </div>

      {tab === 'jobs' && (
        <>
          {jobs.length === 0 && !loading ? (
            <div className="card">
              <EmptyState
                icon={<Briefcase className="w-8 h-8" />}
                title="No jobs posted yet"
                message="Post a new job opportunity to connect beneficiaries with employers."
              />
            </div>
          ) : (
            <DataTable
              data={jobs}
              columns={[
                {
                  key: 'job_title',
                  label: 'Job Title',
                  sortable: true,
                  sortValue: (j) => j.job_title,
                  render: (j) => (
                    <div>
                      <p className="font-medium text-earth-800">
                        {j.job_title}
                      </p>
                      {j.is_remote && (
                        <span className="text-xs text-brand-600">Remote</span>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'employer_name',
                  label: 'Employer',
                  sortable: true,
                  sortValue: (j) => j.employer_name,
                  render: (j) => (
                    <span className="flex items-center gap-1.5 text-earth-700">
                      <Building2 className="w-3.5 h-3.5 text-earth-400" />
                      {j.employer_name}
                    </span>
                  ),
                },
                {
                  key: 'job_type',
                  label: 'Type',
                  render: (j) => (
                    <span className="badge bg-brand-50 text-brand-700 border-brand-200">
                      {JOB_TYPE_LABELS[j.job_type] || j.job_type}
                    </span>
                  ),
                },
                {
                  key: 'location',
                  label: 'Location',
                  render: (j) =>
                    j.location ? (
                      <span className="flex items-center gap-1 text-earth-600">
                        <MapPin className="w-3.5 h-3.5 text-earth-400" />
                        {j.location}
                      </span>
                    ) : (
                      <span className="text-earth-400">—</span>
                    ),
                },
                {
                  key: 'salary_range',
                  label: 'Salary',
                  render: (j) => j.salary_range || '—',
                },
                {
                  key: 'vacancies',
                  label: 'Vacancies',
                  sortable: true,
                  sortValue: (j) => j.vacancies,
                  render: (j) => (
                    <span className="font-medium text-earth-700">
                      {j.vacancies}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: (j) => <StatusBadge status={j.status} />,
                },
                ...(isStaff
                  ? [
                      {
                        key: 'actions',
                        label: '',
                        render: (j: EmployerJob) => (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEdit(j);
                            }}
                            className="p-1.5 rounded-lg hover:bg-earth-100 text-earth-500 hover:text-brand-600 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        ),
                      },
                    ]
                  : []),
              ]}
              loading={loading}
              emptyMessage="No jobs posted yet"
            />
          )}
        </>
      )}

      {tab === 'applications' && (
        <>
          {appsError ? (
            <ErrorState message={appsError} onRetry={loadApplications} />
          ) : appsLoading && applications.length === 0 ? (
            <PageLoader />
          ) : applications.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<Users className="w-8 h-8" />}
                title="No applications yet"
                message="Beneficiary job applications will appear here once submitted."
              />
            </div>
          ) : (
            <DataTable
              data={applications}
              columns={[
                {
                  key: 'beneficiary',
                  label: 'Applicant',
                  render: (a) => (
                    <span className="font-medium text-earth-800">
                      {a.beneficiary
                        ? `${a.beneficiary.first_name} ${a.beneficiary.last_name}`
                        : 'Unknown'}
                    </span>
                  ),
                },
                {
                  key: 'job_title',
                  label: 'Job',
                  render: (a) => a.job?.job_title || '—',
                },
                {
                  key: 'employer',
                  label: 'Employer',
                  render: (a) => a.job?.employer_name || '—',
                },
                {
                  key: 'applied_date',
                  label: 'Applied',
                  sortable: true,
                  sortValue: (a) => a.applied_date || '',
                  render: (a) =>
                    a.applied_date
                      ? new Date(a.applied_date).toLocaleDateString()
                      : '—',
                },
                {
                  key: 'status',
                  label: 'Status',
render: (a) => <StatusBadge status={a.status || "pending"} />,
                },
              ]}
              loading={appsLoading}
              emptyMessage="No applications submitted yet"
            />
          )}
        </>
      )}

      {showForm && (
        <JobFormModal
          job={editingJob}
          onClose={() => {
            setShowForm(false);
            setEditingJob(null);
          }}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}

function JobFormModal({
  job,
  onClose,
  onSaved,
}: {
  job: EmployerJob | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { profile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState(() => {
    if (job) {
      return {
        employer_name: job.employer_name,
        job_title: job.job_title,
        job_description: job.job_description || '',
        job_type: job.job_type,
        salary_range: job.salary_range || '',
        location: job.location || '',
        is_remote: job.is_remote,
        required_skills: (job.required_skills || []).join(', '),
        required_qualification: job.required_qualification || '',
        application_deadline: job.application_deadline || '',
        vacancies: String(job.vacancies || 1),
      };
    }
    return { ...emptyForm };
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const skills = form.required_skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      employer_name: form.employer_name,
      job_title: form.job_title,
      job_description: form.job_description || null,
      job_type: form.job_type,
      salary_range: form.salary_range || null,
      location: form.location || null,
      is_remote: Boolean(form.is_remote) || false,
      required_skills: skills,
      required_qualification: form.required_qualification || null,
      application_deadline: form.application_deadline || null,
      vacancies: parseInt(form.vacancies, 10) || 1,
      status: job?.status ?? 'active',
      posted_by: job?.posted_by ?? profile?.id ?? null,
    };

    try {
      if (job) {
        const { error: updateError } = await supabase
          .from('employer_marketplace')
          .update(payload)
          .eq('id', job.id);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('employer_marketplace')
          .insert(payload);
        if (insertError) throw insertError;
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save job');
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={job ? 'Edit Job' : 'Post New Job'}
      size="xl"
    >
      {error && (
        <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Employer Name *</label>
            <input
              required
              value={form.employer_name}
              onChange={(e) =>
                setForm({ ...form, employer_name: e.target.value })
              }
              className="input"
              placeholder="Company name"
            />
          </div>
          <div>
            <label className="label">Job Title *</label>
            <input
              required
              value={form.job_title}
              onChange={(e) => setForm({ ...form, job_title: e.target.value })}
              className="input"
              placeholder="e.g. Software Developer"
            />
          </div>
        </div>

        <div>
          <label className="label">Job Description</label>
          <textarea
            value={form.job_description}
            onChange={(e) =>
              setForm({ ...form, job_description: e.target.value })
            }
            className="input"
            rows={3}
            placeholder="Describe the role and responsibilities"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Job Type</label>
            <select
              value={form.job_type}
              onChange={(e) =>
                setForm({ ...form, job_type: e.target.value as JobType })
              }
              className="input"
            >
              {Object.entries(JOB_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Salary Range</label>
            <input
              value={form.salary_range}
              onChange={(e) =>
                setForm({ ...form, salary_range: e.target.value })
              }
              className="input"
              placeholder="e.g. KSh 50,000 - 80,000"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Location</label>
            <input
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="input"
              placeholder="e.g. Nairobi, Kenya"
            />
          </div>
          <div>
            <label className="label">Vacancies</label>
            <input
              type="number"
              min="1"
              value={form.vacancies}
              onChange={(e) =>
                setForm({ ...form, vacancies: e.target.value })
              }
              className="input"
            />
          </div>
        </div>

        <div>
          <label className="label">Required Skills (comma-separated)</label>
          <input
            value={form.required_skills}
            onChange={(e) =>
              setForm({ ...form, required_skills: e.target.value })
            }
            className="input"
            placeholder="e.g. JavaScript, React, Node.js"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Required Qualification</label>
            <input
              value={form.required_qualification}
              onChange={(e) =>
                setForm({ ...form, required_qualification: e.target.value })
              }
              className="input"
              placeholder="e.g. Degree in Computer Science"
            />
          </div>
          <div>
            <label className="label">Application Deadline</label>
            <input
              type="date"
              value={form.application_deadline}
              onChange={(e) =>
                setForm({ ...form, application_deadline: e.target.value })
              }
              className="input"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(form.is_remote)}
            onChange={(e) =>
              setForm({ ...form, is_remote: e.target.checked })
            }
            className="w-4 h-4 rounded border-earth-300 text-brand-600 focus:ring-brand-500"
          />
          <span className="text-sm text-earth-700">Remote position</span>
        </label>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary"
          >
            <X className="w-4 h-4" /> Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : job ? 'Update Job' : 'Post Job'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
