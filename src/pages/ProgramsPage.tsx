import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import {
  Plus, ClipboardList, Calendar, MapPin, DollarSign, Target, ChevronRight,
  Activity, Users, Flag, CheckCircle2, Clock, AlertCircle, Edit3, Save,
  TrendingUp, UserCog, Trash2,
} from 'lucide-react';
import { FileAttachments } from '../components/FileAttachments';
import { Paperclip } from 'lucide-react';
import type {
  Program, ProgramStatus, Enrollment, Activity as ActivityRecord,
  Outcome, StaffAssignment, Profile, PriorityLevel,
  MilestoneStatus, ProgramMilestone,
} from '../types';
import { MILESTONE_STATUS_LABELS } from '../types';
import { canVetAndEvaluate, isAdmin, canCreate, canUpdate, canDelete } from '../lib/permissions';
import { logAction } from '../lib/audit';

const PROGRAM_TYPES = ['education', 'mentorship', 'enterprise', 'community', 'vocational'];
const PROGRAM_STATUSES: ProgramStatus[] = ['planning', 'active', 'completed', 'suspended'];
const OUTCOME_TYPES = ['output', 'outcome', 'impact', 'indicator'];
const OUTCOME_STATUSES = ['in_progress', 'achieved', 'at_risk', 'not_started'];
const MILESTONE_STATUSES: MilestoneStatus[] = ['pending', 'in_progress', 'achieved', 'missed'];

type DetailTab = 'overview' | 'activities' | 'milestones' | 'outcomes' | 'staff' | 'enrollments' | 'files';

export function ProgramsPage() {
  const { profile } = useAuth();
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const canManage = canVetAndEvaluate(profile) || isAdmin(profile);
  const canCreateProgram = canCreate(profile, 'programs');
  const canEditProgram = canUpdate(profile, 'programs');
  const canDeleteProgram = canDelete(profile, 'programs');
  const canView = profile && profile.role !== 'donor' && profile.role !== 'beneficiary';

  const loadPrograms = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from('programs')
      .select('*, manager:profiles(*)')
      .order('created_at', { ascending: false });
    if (error) setError(error.message);
    else setPrograms((data || []) as Program[]);
    setLoading(false);
  }, []);

  useEffect(() => { loadPrograms(); }, [loadPrograms]);

  const handleProgramClick = (p: Program) => {
    setSelectedProgram(p);
    setShowDetail(true);
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadPrograms} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Programs</h1>
          <p className="text-earth-500 text-sm mt-0.5">{programs.length} programs across all categories</p>
        </div>
        {canManage && (
          <button onClick={() => setShowForm(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Create Program
          </button>
        )}
      </div>

      {/* Program type filter cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {PROGRAM_TYPES.map((type) => {
          const count = programs.filter((p) => p.program_type === type).length;
          return (
            <div key={type} className="card p-4">
              <p className="text-sm font-medium text-earth-500 capitalize">{type}</p>
              <p className="text-2xl font-bold text-earth-800 mt-1">{count}</p>
            </div>
          );
        })}
      </div>

      {!canView ? (
        <div className="card">
          <EmptyState
            icon={<ClipboardList className="w-8 h-8" />}
            title="No access"
            message="You don't have permission to view program management."
          />
        </div>
      ) : programs.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<ClipboardList className="w-8 h-8" />}
            title="No programs yet"
            message={canManage ? "Create your first program to start tracking activities and outcomes." : "No programs are currently available."}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {programs.map((p) => (
            <div
              key={p.id}
              onClick={() => handleProgramClick(p)}
              className="card p-5 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="p-2.5 bg-brand-50 rounded-lg">
                  <ClipboardList className="w-5 h-5 text-brand-600" />
                </div>
                <StatusBadge status={p.status} />
              </div>
              <h3 className="font-bold text-earth-800 group-hover:text-brand-700 transition-colors">{p.name}</h3>
              <p className="text-xs text-earth-500 mt-1 capitalize">{p.program_type} program</p>
              {p.description && <p className="text-sm text-earth-600 mt-2 line-clamp-2">{p.description}</p>}
              <div className="flex items-center gap-4 mt-4 text-xs text-earth-500">
                {p.start_date && (
                  <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {p.start_date}</span>
                )}
                {p.location && (
                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {p.location}</span>
                )}
              </div>
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-earth-100">
                <span className="text-sm font-semibold text-earth-700">KSh {p.budget.toLocaleString()}</span>
                <ChevronRight className="w-4 h-4 text-earth-400 group-hover:text-brand-600 transition-colors" />
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <ProgramFormModal
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); loadPrograms(); }}
          managerId={profile?.id}
        />
      )}

      {showDetail && selectedProgram && (
        <ProgramDetailModal
          program={selectedProgram}
          onClose={() => { setShowDetail(false); setSelectedProgram(null); }}
          onChanged={loadPrograms}
          canManage={canManage}
          currentUserId={profile?.id}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Program creation form
// ---------------------------------------------------------------------------

function ProgramFormModal({ onClose, onSaved, managerId }: { onClose: () => void; onSaved: () => void; managerId?: string }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '', description: '', program_type: 'education', start_date: '', end_date: '',
    status: 'planning' as ProgramStatus, budget: '0', location: '', objectives: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('programs').insert({
      name: form.name,
      description: form.description || null,
      program_type: form.program_type,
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
    <Modal open onClose={onClose} title="Create New Program" size="lg">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Program Name *</label>
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Program Type</label>
            <select value={form.program_type} onChange={(e) => setForm({ ...form, program_type: e.target.value })} className="input">
              {PROGRAM_TYPES.map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ProgramStatus })} className="input">
              {PROGRAM_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Start Date</label>
            <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">End Date</label>
            <input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="input" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Budget (KSh)</label>
            <input type="number" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Location</label>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="input" />
          </div>
        </div>
        <div>
          <label className="label">Objectives</label>
          <textarea value={form.objectives} onChange={(e) => setForm({ ...form, objectives: e.target.value })} className="input" rows={2} />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Creating...' : 'Create Program'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Program detail modal with tabs
// ---------------------------------------------------------------------------

function ProgramDetailModal({
  program, onClose, onChanged, canManage, currentUserId,
}: {
  program: Program;
  onClose: () => void;
  onChanged: () => void;
  canManage: boolean;
  currentUserId?: string;
}) {
  const [tab, setTab] = useState<DetailTab>('overview');
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [milestones, setMilestones] = useState<ProgramMilestone[]>([]);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [assignments, setAssignments] = useState<(StaffAssignment & { assignee?: Profile | null })[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDetail = useCallback(async () => {
    const [actRes, msRes, outRes, assignRes, enrollRes] = await Promise.all([
      supabase.from('activities').select('*').eq('program_id', program.id).order('activity_date', { ascending: false }),
      supabase.from('program_milestones').select('*').eq('program_id', program.id).order('target_date', { ascending: true }),
      supabase.from('outcomes').select('*').eq('program_id', program.id).order('created_at', { ascending: false }),
      supabase.from('staff_assignments').select('*, assignee:profiles!assigned_to(*)').eq('program_id', program.id).order('created_at', { ascending: false }),
      supabase.from('enrollments').select('*, beneficiary:beneficiaries(*)').eq('program_id', program.id).order('enrollment_date', { ascending: false }),
    ]);
    setActivities((actRes.data || []) as ActivityRecord[]);
    setMilestones((msRes.data || []) as ProgramMilestone[]);
    setOutcomes((outRes.data || []) as Outcome[]);
    setAssignments((assignRes.data || []) as (StaffAssignment & { assignee?: Profile | null })[]);
    setEnrollments((enrollRes.data || []) as Enrollment[]);
    setLoading(false);
  }, [program.id]);

  useEffect(() => { loadDetail(); }, [loadDetail]);

  const tabs: { key: DetailTab; label: string; icon: typeof Users; count?: number }[] = [
    { key: 'overview', label: 'Overview', icon: ClipboardList },
    { key: 'activities', label: 'Activities', icon: Activity, count: activities.length },
    { key: 'milestones', label: 'Milestones', icon: Flag, count: milestones.length },
    { key: 'outcomes', label: 'Outcomes', icon: Target, count: outcomes.length },
    { key: 'staff', label: 'Staff', icon: UserCog, count: assignments.length },
    { key: 'enrollments', label: 'Enrollments', icon: Users, count: enrollments.length },
    { key: 'files', label: 'Files', icon: Paperclip },
  ];

  return (
    <Modal open onClose={onClose} title={program.name} size="xl">
      {loading ? (
        <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" /></div>
      ) : (
        <div className="space-y-5">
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
                  {t.count !== undefined && (
                    <span className="ml-1 text-xs text-earth-400">({t.count})</span>
                  )}
                </button>
              );
            })}
          </div>

          {tab === 'overview' && <OverviewTab program={program} activities={activities} milestones={milestones} outcomes={outcomes} />}
          {tab === 'activities' && <ActivitiesTab programId={program.id} activities={activities} onChanged={loadDetail} canManage={canManage} currentUserId={currentUserId} />}
          {tab === 'milestones' && <MilestonesTab programId={program.id} milestones={milestones} onChanged={loadDetail} canManage={canManage} currentUserId={currentUserId} />}
          {tab === 'outcomes' && <OutcomesTab programId={program.id} outcomes={outcomes} onChanged={loadDetail} canManage={canManage} currentUserId={currentUserId} />}
          {tab === 'staff' && <StaffTab programId={program.id} assignments={assignments} onChanged={loadDetail} canManage={canManage} currentUserId={currentUserId} />}
          {tab === 'enrollments' && <EnrollmentsTab enrollments={enrollments} />}
          {tab === 'files' && (
            <FileAttachments entityType="program" entityId={program.id} />
          )}
        </div>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Overview tab (with budget tracking summary)
// ---------------------------------------------------------------------------

function OverviewTab({ program, activities, milestones, outcomes }: {
  program: Program;
  activities: ActivityRecord[];
  milestones: ProgramMilestone[];
  outcomes: Outcome[];
}) {
  const achievedMilestones = milestones.filter((m) => m.status === 'achieved').length;
  const achievedOutcomes = outcomes.filter((o) => o.status === 'achieved').length;
  const avgOutcomeProgress = outcomes.length > 0
    ? Math.round(outcomes.reduce((s, o) => s + (o.achievement_percentage || 0), 0) / outcomes.length)
    : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <InfoRow icon={<ClipboardList className="w-4 h-4" />} label="Type" value={<span className="capitalize">{program.program_type}</span>} />
        <InfoRow icon={<Target className="w-4 h-4" />} label="Status" value={<StatusBadge status={program.status} />} />
        <InfoRow icon={<Calendar className="w-4 h-4" />} label="Start Date" value={program.start_date || '—'} />
        <InfoRow icon={<Calendar className="w-4 h-4" />} label="End Date" value={program.end_date || '—'} />
        <InfoRow icon={<DollarSign className="w-4 h-4" />} label="Budget" value={`KSh ${program.budget.toLocaleString()}`} />
        <InfoRow icon={<MapPin className="w-4 h-4" />} label="Location" value={program.location || '—'} />
      </div>

      {/* Budget tracking card */}
      <div className="p-4 bg-gradient-to-br from-brand-50 to-accent-50 rounded-lg">
        <div className="flex items-center gap-2 mb-3">
          <DollarSign className="w-5 h-5 text-brand-600" />
          <h4 className="font-semibold text-earth-800">Budget Tracking</h4>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <p className="text-xs text-earth-500">Total Budget</p>
            <p className="text-lg font-bold text-earth-800">KSh {program.budget.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-earth-500">Activities</p>
            <p className="text-lg font-bold text-earth-800">{activities.length}</p>
          </div>
          <div>
            <p className="text-xs text-earth-500">Cost per Activity</p>
            <p className="text-lg font-bold text-earth-800">
              KSh {activities.length > 0 ? Math.round(program.budget / activities.length).toLocaleString() : '0'}
            </p>
          </div>
        </div>
      </div>

      {/* Progress summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3 bg-info-50 rounded-lg">
          <div className="flex items-center gap-2 mb-1">
            <Activity className="w-4 h-4 text-info-600" />
            <p className="text-xs text-earth-500 font-medium">Activities</p>
          </div>
          <p className="text-xl font-bold text-earth-800">{activities.length}</p>
        </div>
        <div className="p-3 bg-brand-50 rounded-lg">
          <div className="flex items-center gap-2 mb-1">
            <Flag className="w-4 h-4 text-brand-600" />
            <p className="text-xs text-earth-500 font-medium">Milestones Achieved</p>
          </div>
          <p className="text-xl font-bold text-earth-800">{achievedMilestones}/{milestones.length}</p>
        </div>
        <div className="p-3 bg-accent-50 rounded-lg">
          <div className="flex items-center gap-2 mb-1">
            <Target className="w-4 h-4 text-accent-600" />
            <p className="text-xs text-earth-500 font-medium">Outcome Progress</p>
          </div>
          <p className="text-xl font-bold text-earth-800">{avgOutcomeProgress}% avg</p>
        </div>
      </div>

      {program.description && (
        <div>
          <p className="text-sm font-semibold text-earth-700 mb-1">Description</p>
          <p className="text-sm text-earth-600">{program.description}</p>
        </div>
      )}
      {program.objectives && (
        <div>
          <p className="text-sm font-semibold text-earth-700 mb-1">Objectives</p>
          <p className="text-sm text-earth-600">{program.objectives}</p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Activities tab (activity scheduling)
// ---------------------------------------------------------------------------

function ActivitiesTab({ programId, activities, onChanged, canManage, currentUserId }: {
  programId: string;
  activities: ActivityRecord[];
  onChanged: () => void;
  canManage: boolean;
  currentUserId?: string;
}) {
  const [showForm, setShowForm] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-earth-800">Scheduled Activities ({activities.length})</h4>
        {canManage && (
          <button onClick={() => setShowForm(true)} className="btn-primary text-sm py-1.5 px-3">
            <Plus className="w-3.5 h-3.5" /> Schedule Activity
          </button>
        )}
      </div>

      {activities.length === 0 ? (
        <div className="text-center py-6">
          <Activity className="w-10 h-10 text-earth-300 mx-auto mb-2" />
          <p className="text-earth-500 text-sm">No activities scheduled yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {activities.map((a) => (
            <div key={a.id} className="card p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-earth-800">{a.title}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-earth-500">
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {a.activity_date}</span>
                    {a.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {a.location}</span>}
                    {a.attendance_count !== null && <span>Attendance: {a.attendance_count}</span>}
                  </div>
                </div>
              </div>
              {a.description && <p className="text-sm text-earth-600 mt-2">{a.description}</p>}
              {a.notes && <p className="text-xs text-earth-500 mt-1">{a.notes}</p>}
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <ActivityFormModal
          programId={programId}
          currentUserId={currentUserId}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); onChanged(); }}
        />
      )}
    </div>
  );
}

function ActivityFormModal({ programId, currentUserId, onClose, onSaved }: {
  programId: string;
  currentUserId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '', description: '', activity_date: new Date().toISOString().slice(0, 10),
    location: '', attendance_count: '', notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('activities').insert({
      program_id: programId,
      title: form.title,
      description: form.description || null,
      activity_date: form.activity_date,
      location: form.location || null,
      attendance_count: form.attendance_count ? parseInt(form.attendance_count) : 0,
      notes: form.notes || null,
      conducted_by: currentUserId || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Schedule Activity" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Activity Title *</label>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Date *</label>
            <input type="date" required value={form.activity_date} onChange={(e) => setForm({ ...form, activity_date: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Expected Attendance</label>
            <input type="number" value={form.attendance_count} onChange={(e) => setForm({ ...form, attendance_count: e.target.value })} className="input" />
          </div>
        </div>
        <div>
          <label className="label">Location</label>
          <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Schedule Activity'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Milestones tab (milestone management)
// ---------------------------------------------------------------------------

function MilestonesTab({ programId, milestones, onChanged, canManage, currentUserId }: {
  programId: string;
  milestones: ProgramMilestone[];
  onChanged: () => void;
  canManage: boolean;
  currentUserId?: string;
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this milestone?')) return;
    await supabase.from('program_milestones').delete().eq('id', id);
    await logAction({ userId: currentUserId, action: 'delete', entityType: 'milestones', entityId: id });
    onChanged();
  };

  const handleStatusChange = async (ms: ProgramMilestone, newStatus: MilestoneStatus) => {
    const updates: Partial<ProgramMilestone> = { status: newStatus };
    if (newStatus === 'achieved') {
      updates.achieved_date = new Date().toISOString().slice(0, 10);
      updates.progress_percentage = 100;
    }
    await supabase.from('program_milestones').update(updates).eq('id', ms.id);
    onChanged();
  };

  const milestoneStatusColors: Record<MilestoneStatus, string> = {
    pending: 'bg-earth-100 text-earth-700 border-earth-200',
    in_progress: 'bg-info-100 text-info-700 border-info-200',
    achieved: 'bg-success-100 text-success-700 border-success-200',
    missed: 'bg-error-100 text-error-700 border-error-200',
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-earth-800">Milestones ({milestones.length})</h4>
        {canManage && (
          <button onClick={() => setShowForm(true)} className="btn-primary text-sm py-1.5 px-3">
            <Plus className="w-3.5 h-3.5" /> Add Milestone
          </button>
        )}
      </div>

      {milestones.length === 0 ? (
        <div className="text-center py-6">
          <Flag className="w-10 h-10 text-earth-300 mx-auto mb-2" />
          <p className="text-earth-500 text-sm">No milestones defined yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Timeline */}
          <div className="relative pl-6 space-y-4">
            <div className="absolute left-2 top-2 bottom-2 w-0.5 bg-earth-200" />
            {milestones.map((m) => {
              const dotColor = m.status === 'achieved' ? 'bg-success-500' : m.status === 'in_progress' ? 'bg-info-500' : m.status === 'missed' ? 'bg-error-500' : 'bg-earth-300';
              return (
                <div key={m.id} className="relative">
                  <div className={`absolute -left-[18px] top-1 w-3 h-3 rounded-full ${dotColor} ring-4 ring-white`} />
                  <div className="card p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-earth-800">{m.title}</p>
                      {canManage ? (
                        <select
                          value={m.status}
                          onChange={(e) => handleStatusChange(m, e.target.value as MilestoneStatus)}
                          className="input w-auto py-1 text-xs"
                        >
                          {MILESTONE_STATUSES.map((s) => <option key={s} value={s}>{MILESTONE_STATUS_LABELS[s]}</option>)}
                        </select>
                      ) : (
                        <span className={`badge ${milestoneStatusColors[m.status]}`}>{MILESTONE_STATUS_LABELS[m.status]}</span>
                      )}
                    </div>
                    {m.description && <p className="text-sm text-earth-600 mt-1">{m.description}</p>}
                    <div className="flex items-center gap-4 mt-2 text-xs text-earth-500">
                      {m.target_date && <span>Target: {m.target_date}</span>}
                      {m.achieved_date && <span className="text-success-600">Achieved: {m.achieved_date}</span>}
                    </div>
                    {/* Progress bar */}
                    <div className="mt-2">
                      <div className="h-1.5 bg-earth-100 rounded-full overflow-hidden">
                        <div className="h-full bg-brand-500 rounded-full transition-all duration-500" style={{ width: `${m.progress_percentage}%` }} />
                      </div>
                    </div>
                    {canManage && (
                      <button onClick={() => handleDelete(m.id)} className="mt-2 text-xs text-error-500 hover:text-error-700 flex items-center gap-1">
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showForm && (
        <MilestoneFormModal
          programId={programId}
          currentUserId={currentUserId}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); onChanged(); }}
        />
      )}
    </div>
  );
}

function MilestoneFormModal({ programId, currentUserId, onClose, onSaved }: {
  programId: string;
  currentUserId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '', description: '', target_date: '', status: 'pending' as MilestoneStatus, progress_percentage: '0',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('program_milestones').insert({
      program_id: programId,
      title: form.title,
      description: form.description || null,
      target_date: form.target_date || null,
      status: form.status,
      progress_percentage: parseFloat(form.progress_percentage) || 0,
      created_by: currentUserId || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Add Milestone" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Milestone Title *</label>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Target Date</label>
            <input type="date" value={form.target_date} onChange={(e) => setForm({ ...form, target_date: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as MilestoneStatus })} className="input">
              {MILESTONE_STATUSES.map((s) => <option key={s} value={s}>{MILESTONE_STATUS_LABELS[s]}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Progress Percentage</label>
          <input type="number" min={0} max={100} value={form.progress_percentage} onChange={(e) => setForm({ ...form, progress_percentage: e.target.value })} className="input" />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Add Milestone'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Outcomes tab (outcome tracking)
// ---------------------------------------------------------------------------

function OutcomesTab({ programId, outcomes, onChanged, canManage, currentUserId }: {
  programId: string;
  outcomes: Outcome[];
  onChanged: () => void;
  canManage: boolean;
  currentUserId?: string;
}) {
  const [showForm, setShowForm] = useState(false);

  const handleStatusChange = async (o: Outcome, newStatus: string) => {
    const updates: Partial<Outcome> = { status: newStatus };
    if (newStatus === 'achieved') updates.achievement_percentage = 100;
    await supabase.from('outcomes').update(updates).eq('id', o.id);
    onChanged();
  };

  const handleProgressChange = async (o: Outcome, progress: number) => {
    await supabase.from('outcomes').update({ achievement_percentage: progress }).eq('id', o.id);
    onChanged();
  };

  const statusColors: Record<string, string> = {
    in_progress: 'bg-info-100 text-info-700 border-info-200',
    achieved: 'bg-success-100 text-success-700 border-success-200',
    at_risk: 'bg-warning-100 text-warning-700 border-warning-200',
    not_started: 'bg-earth-100 text-earth-700 border-earth-200',
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-earth-800">Outcome Tracking ({outcomes.length})</h4>
        {canManage && (
          <button onClick={() => setShowForm(true)} className="btn-primary text-sm py-1.5 px-3">
            <Plus className="w-3.5 h-3.5" /> Add Outcome
          </button>
        )}
      </div>

      {outcomes.length === 0 ? (
        <div className="text-center py-6">
          <Target className="w-10 h-10 text-earth-300 mx-auto mb-2" />
          <p className="text-earth-500 text-sm">No outcomes defined yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {outcomes.map((o) => (
            <div key={o.id} className="card p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-earth-800">{o.title}</p>
                  <p className="text-xs text-earth-500 mt-0.5 capitalize">{o.outcome_type}</p>
                </div>
                {canManage ? (
                  <select
                    value={o.status}
                    onChange={(e) => handleStatusChange(o, e.target.value)}
                    className="input w-auto py-1 text-xs"
                  >
                    {OUTCOME_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
                  </select>
                ) : (
                  <span className={`badge ${statusColors[o.status] || statusColors.not_started}`}>
                    {o.status.replace(/_/g, ' ')}
                  </span>
                )}
              </div>
              {o.description && <p className="text-sm text-earth-600 mt-1">{o.description}</p>}
              {o.target_date && <p className="text-xs text-earth-500 mt-1">Target: {o.target_date}</p>}
              {/* Progress slider */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-earth-500">Achievement</span>
                  <span className="font-medium text-earth-700">{o.achievement_percentage || 0}%</span>
                </div>
                {canManage ? (
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={o.achievement_percentage || 0}
                    onChange={(e) => handleProgressChange(o, parseInt(e.target.value))}
                    className="w-full accent-brand-500"
                  />
                ) : (
                  <div className="h-2 bg-earth-100 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-500 rounded-full" style={{ width: `${o.achievement_percentage || 0}%` }} />
                  </div>
                )}
              </div>
              {o.evidence && (
                <p className="text-xs text-earth-500 mt-2"><span className="font-medium">Evidence:</span> {o.evidence}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <OutcomeFormModal
          programId={programId}
          currentUserId={currentUserId}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); onChanged(); }}
        />
      )}
    </div>
  );
}

function OutcomeFormModal({ programId, currentUserId, onClose, onSaved }: {
  programId: string;
  currentUserId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '', description: '', outcome_type: 'output', target_date: '',
    status: 'not_started', achievement_percentage: '0', evidence: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('outcomes').insert({
      program_id: programId,
      title: form.title,
      description: form.description || null,
      outcome_type: form.outcome_type,
      target_date: form.target_date || null,
      status: form.status,
      achievement_percentage: parseFloat(form.achievement_percentage) || 0,
      evidence: form.evidence || null,
      recorded_by: currentUserId || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Add Outcome" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Outcome Title *</label>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Outcome Type</label>
            <select value={form.outcome_type} onChange={(e) => setForm({ ...form, outcome_type: e.target.value })} className="input">
              {OUTCOME_TYPES.map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input">
              {OUTCOME_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Target Date</label>
            <input type="date" value={form.target_date} onChange={(e) => setForm({ ...form, target_date: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Achievement %</label>
            <input type="number" min={0} max={100} value={form.achievement_percentage} onChange={(e) => setForm({ ...form, achievement_percentage: e.target.value })} className="input" />
          </div>
        </div>
        <div>
          <label className="label">Evidence</label>
          <textarea value={form.evidence} onChange={(e) => setForm({ ...form, evidence: e.target.value })} className="input" rows={2} />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Add Outcome'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Staff tab (staff assignment)
// ---------------------------------------------------------------------------

function StaffTab({ programId, assignments, onChanged, canManage, currentUserId }: {
  programId: string;
  assignments: (StaffAssignment & { assignee?: Profile | null })[];
  onChanged: () => void;
  canManage: boolean;
  currentUserId?: string;
}) {
  const [showForm, setShowForm] = useState(false);

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this staff assignment?')) return;
    await supabase.from('staff_assignments').delete().eq('id', id);
    await logAction({ userId: currentUserId, action: 'delete', entityType: 'staff_assignments', entityId: id });
    onChanged();
  };

  const statusColors: Record<string, string> = {
    pending: 'bg-warning-100 text-warning-700 border-warning-200',
    in_progress: 'bg-info-100 text-info-700 border-info-200',
    completed: 'bg-success-100 text-success-700 border-success-200',
    cancelled: 'bg-error-100 text-error-700 border-error-200',
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-earth-800">Staff Assignments ({assignments.length})</h4>
        {canManage && (
          <button onClick={() => setShowForm(true)} className="btn-primary text-sm py-1.5 px-3">
            <Plus className="w-3.5 h-3.5" /> Assign Staff
          </button>
        )}
      </div>

      {assignments.length === 0 ? (
        <div className="text-center py-6">
          <UserCog className="w-10 h-10 text-earth-300 mx-auto mb-2" />
          <p className="text-earth-500 text-sm">No staff assigned to this program yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {assignments.map((a) => (
            <div key={a.id} className="card p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-bold">
                    {a.assignee?.full_name?.charAt(0) || '?'}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-earth-800">{a.assignee?.full_name || 'Unknown'}</p>
                    <p className="text-xs text-earth-500">{a.title}</p>
                  </div>
                </div>
                <span className={`badge ${statusColors[a.status] || statusColors.pending}`}>
                  {a.status.replace(/_/g, ' ')}
                </span>
              </div>
              {a.description && <p className="text-sm text-earth-600 mt-2">{a.description}</p>}
              <div className="flex items-center gap-4 mt-2 text-xs text-earth-500">
                <PriorityBadge level={a.priority as PriorityLevel} />
                {a.due_date && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Due: {a.due_date}</span>}
              </div>
              {canManage && (
                <button onClick={() => handleDelete(a.id)} className="mt-2 text-xs text-error-500 hover:text-error-700 flex items-center gap-1">
                  <Trash2 className="w-3 h-3" /> Remove
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <StaffAssignFormModal
          programId={programId}
          currentUserId={currentUserId}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); onChanged(); }}
        />
      )}
    </div>
  );
}

function StaffAssignFormModal({ programId, currentUserId, onClose, onSaved }: {
  programId: string;
  currentUserId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [staff, setStaff] = useState<Profile[]>([]);
  const [form, setForm] = useState({
    title: '', description: '', assigned_to: '', priority: 'medium', due_date: '',
  });

  useEffect(() => {
    supabase.from('profiles')
      .select('*')
      .in('role', ['program_manager', 'field_officer', 'operations_manager', 'admin_manager', 'super_admin', 'executive'])
      .eq('is_active', true)
      .order('full_name', { ascending: true })
      .then(({ data }) => setStaff((data || []) as Profile[]));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('staff_assignments').insert({
      title: form.title,
      description: form.description || null,
      department: 'program',
      assigned_to: form.assigned_to,
      assigned_by: currentUserId || null,
      priority: form.priority,
      status: 'pending',
      due_date: form.due_date || null,
      program_id: programId,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Assign Staff" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Assignment Title *</label>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} />
        </div>
        <div>
          <label className="label">Assign To *</label>
          <select required value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })} className="input">
            <option value="">Select staff member</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.role.replace(/_/g, ' ')})</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Priority</label>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="input">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div>
            <label className="label">Due Date</label>
            <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="input" />
          </div>
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Assigning...' : 'Assign Staff'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Enrollments tab (read-only)
// ---------------------------------------------------------------------------

function EnrollmentsTab({ enrollments }: { enrollments: Enrollment[] }) {
  return (
    <div className="space-y-4">
      <h4 className="font-semibold text-earth-800">Enrollments ({enrollments.length})</h4>
      {enrollments.length === 0 ? (
        <div className="text-center py-6">
          <Users className="w-10 h-10 text-earth-300 mx-auto mb-2" />
          <p className="text-earth-500 text-sm">No enrollments yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {enrollments.map((e) => (
            <div key={e.id} className="card p-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">
                  {e.beneficiary?.first_name?.charAt(0)}{e.beneficiary?.last_name?.charAt(0)}
                </div>
                <div>
                  <p className="text-sm font-medium text-earth-700">
                    {e.beneficiary?.first_name} {e.beneficiary?.last_name}
                  </p>
                  <p className="text-xs text-earth-500">Enrolled: {e.enrollment_date}</p>
                </div>
              </div>
              <StatusBadge status={e.status} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared InfoRow
// ---------------------------------------------------------------------------

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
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
