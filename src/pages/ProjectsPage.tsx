import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { logAction } from '../lib/audit';
import { canCreate, canUpdate, canDelete } from '../lib/permissions';
import {
  Plus, FolderKanban, Search, Edit3, Trash2, Github, ExternalLink,
  Presentation, Star, GitBranch,
} from 'lucide-react';
import { TRACK_LABELS, PROJECT_STATUS_LABELS, type StudentProject, type Beneficiary, type Program, type LearningTrack, type ProjectStatus } from '../types';

export function ProjectsPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<(StudentProject & { beneficiary?: Beneficiary; programme?: Program | null })[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<StudentProject | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentProject | null>(null);

  const isStudent = profile?.role === 'beneficiary';
  const canAdd = canCreate(profile, 'student_projects');
  const canEdit = canUpdate(profile, 'student_projects');
  const canDel = canDelete(profile, 'student_projects');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from('student_projects').select('*, beneficiary:beneficiaries(*), programme:programs(*)').order('created_at', { ascending: false });
      if (isStudent) query = query.eq('beneficiary_id', profile?.id || '');
      const { data, error: err } = await query;
      if (err) throw err;
      setProjects((data || []) as (StudentProject & { beneficiary?: Beneficiary; programme?: Program | null })[]);

      if (!isStudent) {
        const { data: bens } = await supabase.from('beneficiaries').select('*').order('first_name');
        setBeneficiaries((bens || []) as Beneficiary[]);
      }
      const { data: progs } = await supabase.from('programs').select('*').order('name');
      setPrograms((progs || []) as Program[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, [isStudent, profile?.id]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!deleteTarget || !profile) return;
    await supabase.from('student_projects').delete().eq('id', deleteTarget.id);
    await logAction({ userId: profile.id, action: 'delete', entityType: 'student_projects', entityId: deleteTarget.id, details: { title: deleteTarget.title } });
    setDeleteTarget(null);
    load();
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const filtered = projects.filter((p) => {
    if (!search.trim()) return true;
    return p.title.toLowerCase().includes(search.toLowerCase()) || (p.description || '').toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Projects</h1>
          <p className="text-earth-500 text-sm mt-0.5">Student projects across all programme tracks</p>
        </div>
        {canAdd && (
          <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary">
            <Plus className="w-4 h-4" /> New Project
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card p-4"><p className="text-sm text-earth-500">Total Projects</p><p className="text-xl font-bold text-earth-800">{projects.length}</p></div>
        <div className="card p-4"><p className="text-sm text-earth-500">In Progress</p><p className="text-xl font-bold text-earth-800">{projects.filter((p) => p.status === 'in_progress').length}</p></div>
        <div className="card p-4"><p className="text-sm text-earth-500">Completed</p><p className="text-xl font-bold text-earth-800">{projects.filter((p) => p.status === 'completed').length}</p></div>
        <div className="card p-4"><p className="text-sm text-earth-500">Presented</p><p className="text-xl font-bold text-earth-800">{projects.filter((p) => p.status === 'presented').length}</p></div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
        <input type="text" placeholder="Search projects..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
      </div>

      {filtered.length === 0 ? (
        <div className="card"><EmptyState icon={<FolderKanban className="w-8 h-8" />} title="No projects found" message={canAdd ? "Create a project to get started." : "No projects available."} /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <div key={p.id} className="card p-5 hover:shadow-md transition-all group">
              <div className="flex items-start justify-between mb-3">
                <div className="p-2.5 bg-brand-50 rounded-lg"><FolderKanban className="w-5 h-5 text-brand-600" /></div>
                <div className="flex items-center gap-2">
                  <span className={`badge ${p.status === 'completed' ? 'bg-success-100 text-success-700' : p.status === 'in_progress' ? 'bg-info-100 text-info-700' : p.status === 'presented' ? 'bg-accent-100 text-accent-700' : 'bg-earth-100 text-earth-600'}`}>{PROJECT_STATUS_LABELS[p.status]}</span>
                  {canEdit && <button onClick={() => { setEditing(p); setShowForm(true); }} className="p-1.5 rounded-lg hover:bg-earth-100 opacity-0 group-hover:opacity-100"><Edit3 className="w-4 h-4 text-earth-500" /></button>}
                  {canDel && <button onClick={() => setDeleteTarget(p)} className="p-1.5 rounded-lg hover:bg-error-50 opacity-0 group-hover:opacity-100"><Trash2 className="w-4 h-4 text-error-500" /></button>}
                </div>
              </div>
              <h3 className="font-bold text-earth-800">{p.title}</h3>
              {p.description && <p className="text-sm text-earth-600 mt-1 line-clamp-2">{p.description}</p>}
              <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-earth-500">
                {p.track && <span>{TRACK_LABELS[p.track]}</span>}
                {!isStudent && p.beneficiary && <span>{p.beneficiary.first_name} {p.beneficiary.last_name}</span>}
              </div>
              <div className="flex items-center gap-3 mt-3 pt-3 border-t border-earth-100">
                {p.github_url && <a href={p.github_url} target="_blank" rel="noopener noreferrer" className="text-earth-400 hover:text-earth-700"><Github className="w-4 h-4" /></a>}
                {p.portfolio_url && <a href={p.portfolio_url} target="_blank" rel="noopener noreferrer" className="text-earth-400 hover:text-earth-700"><ExternalLink className="w-4 h-4" /></a>}
                {p.presentation_url && <a href={p.presentation_url} target="_blank" rel="noopener noreferrer" className="text-earth-400 hover:text-earth-700"><Presentation className="w-4 h-4" /></a>}
                {p.score != null && <div className="flex items-center gap-1 ml-auto"><Star className="w-4 h-4 text-warning-500 fill-warning-500" /><span className="font-medium text-earth-700">{p.score}</span></div>}
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <ProjectForm
          project={editing}
          beneficiaryId={isStudent ? profile?.id || '' : undefined}
          beneficiaries={beneficiaries}
          programs={programs}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSaved={() => { setShowForm(false); setEditing(null); load(); }}
          userId={profile?.id}
        />
      )}
      {deleteTarget && (
        <Modal open onClose={() => setDeleteTarget(null)} title="Confirm Delete" size="sm">
          <p className="text-earth-600">Delete <span className="font-semibold text-earth-800">{deleteTarget.title}</span>?</p>
          <div className="flex justify-end gap-3 mt-6"><button onClick={() => setDeleteTarget(null)} className="btn-secondary">Cancel</button><button onClick={handleDelete} className="btn-danger">Delete</button></div>
        </Modal>
      )}
    </div>
  );
}

function ProjectForm({ project, beneficiaryId, beneficiaries, programs, onClose, onSaved, userId }: {
  project: StudentProject | null;
  beneficiaryId?: string;
  beneficiaries: Beneficiary[];
  programs: Program[];
  onClose: () => void;
  onSaved: () => void;
  userId?: string;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    beneficiary_id: project?.beneficiary_id || beneficiaryId || '',
    title: project?.title || '',
    description: project?.description || '',
    programme_id: project?.programme_id || '',
    track: project?.track || 'software_development',
    status: project?.status || 'planned',
    start_date: project?.start_date || '',
    end_date: project?.end_date || '',
    github_url: project?.github_url || '',
    portfolio_url: project?.portfolio_url || '',
    presentation_url: project?.presentation_url || '',
    competencies: (project?.competencies || []).join(', '),
    score: String(project?.score || ''),
    trainer_feedback: project?.trainer_feedback || '',
  });
  const isEditing = !!project;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      beneficiary_id: form.beneficiary_id,
      title: form.title,
      description: form.description || null,
      programme_id: form.programme_id || null,
      track: form.track as LearningTrack,
      status: form.status as ProjectStatus,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      github_url: form.github_url || null,
      portfolio_url: form.portfolio_url || null,
      presentation_url: form.presentation_url || null,
      competencies: form.competencies.split(',').map((s) => s.trim()).filter(Boolean),
      score: form.score ? parseInt(form.score) : null,
      trainer_feedback: form.trainer_feedback || null,
    };
    const result = isEditing
      ? await supabase.from('student_projects').update(payload).eq('id', project!.id)
      : await supabase.from('student_projects').insert(payload);
    if (result.error) { setError(result.error.message); setSaving(false); }
    else {
      await logAction({ userId, action: isEditing ? 'update' : 'create', entityType: 'student_projects', entityId: project?.id, details: { title: form.title } });
      if (!isEditing) {
        const { data: newProj } = await supabase.from('student_projects').select('id').eq('beneficiary_id', form.beneficiary_id).order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (newProj) {
          await supabase.from('learning_timeline_entries').insert({
            beneficiary_id: form.beneficiary_id, entry_type: 'project', title: `New Project: ${form.title}`,
            description: form.description?.slice(0, 200) || '', entry_date: new Date().toISOString().slice(0, 10),
            related_id: newProj.id, metadata: { track: form.track, status: form.status },
          });
        }
      }
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title={isEditing ? 'Edit Project' : 'New Project'} size="lg">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        {!beneficiaryId && (
          <div><label className="label">Student *</label><select required value={form.beneficiary_id} onChange={(e) => setForm({ ...form, beneficiary_id: e.target.value })} className="input"><option value="">Select student</option>{beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.first_name} {b.last_name}</option>)}</select></div>
        )}
        <div><label className="label">Project Title *</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" /></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={3} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Programme</label><select value={form.programme_id} onChange={(e) => setForm({ ...form, programme_id: e.target.value })} className="input"><option value="">Select programme</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div><label className="label">Track</label><select value={form.track} onChange={(e) => setForm({ ...form, track: e.target.value as LearningTrack })} className="input">{Object.entries(TRACK_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div><label className="label">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })} className="input">{Object.entries(PROJECT_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <div><label className="label">Start Date</label><input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="input" /></div>
          <div><label className="label">End Date</label><input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="input" /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">GitHub URL</label><input value={form.github_url} onChange={(e) => setForm({ ...form, github_url: e.target.value })} className="input" placeholder="https://github.com/..." /></div>
          <div><label className="label">Portfolio URL</label><input value={form.portfolio_url} onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })} className="input" placeholder="https://..." /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Presentation URL</label><input value={form.presentation_url} onChange={(e) => setForm({ ...form, presentation_url: e.target.value })} className="input" /></div>
          <div><label className="label">Score (0-100)</label><input type="number" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} className="input" /></div>
        </div>
        <div><label className="label">Competencies (comma-separated)</label><input value={form.competencies} onChange={(e) => setForm({ ...form, competencies: e.target.value })} className="input" placeholder="React, Node.js, UI/UX..." /></div>
        <div><label className="label">Trainer Feedback</label><textarea value={form.trainer_feedback} onChange={(e) => setForm({ ...form, trainer_feedback: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Project'}</button></div>
      </form>
    </Modal>
  );
}
