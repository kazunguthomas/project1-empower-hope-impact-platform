import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { logAction } from '../lib/audit';
import { canCreate, canUpdate, canDelete } from '../lib/permissions';
import {
  Lightbulb, Plus, Search, Edit3, Trash2, ThumbsUp, Sparkles,
  MessageSquare, ChevronRight, TrendingUp,
} from 'lucide-react';
import { TRACK_LABELS, INNOVATION_STATUS_LABELS, type InnovationIdea, type Beneficiary, type LearningTrack, type InnovationStatus } from '../types';

export function InnovationHubPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ideas, setIdeas] = useState<(InnovationIdea & { beneficiary?: Beneficiary })[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<InnovationIdea | null>(null);
  const [viewing, setViewing] = useState<InnovationIdea | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InnovationIdea | null>(null);
  const isStudent = profile?.role === 'beneficiary';
  const canAdd = canCreate(profile, 'innovation_ideas');
  const canEdit = canUpdate(profile, 'innovation_ideas');
  const canDel = canDelete(profile, 'innovation_ideas');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from('innovation_ideas').select('*, beneficiary:beneficiaries(*)').order('created_at', { ascending: false });
      if (isStudent) query = query.eq('beneficiary_id', profile?.id || '');
      const { data, error: err } = await query;
      if (err) throw err;
      setIdeas((data || []) as (InnovationIdea & { beneficiary?: Beneficiary })[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load innovation ideas');
    } finally {
      setLoading(false);
    }
  }, [isStudent, profile?.id]);

  useEffect(() => { load(); }, [load]);

  const handleVote = async (idea: InnovationIdea) => {
    if (!profile) return;
    await supabase.from('innovation_ideas').update({ votes: idea.votes + 1 }).eq('id', idea.id);
    load();
  };

  const handleDelete = async () => {
    if (!deleteTarget || !profile) return;
    await supabase.from('innovation_ideas').delete().eq('id', deleteTarget.id);
    await logAction({ userId: profile.id, action: 'delete', entityType: 'innovation_ideas', entityId: deleteTarget.id, details: { title: deleteTarget.title } });
    setDeleteTarget(null);
    load();
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const filtered = ideas.filter((i) => {
    if (!search.trim()) return true;
    return i.title.toLowerCase().includes(search.toLowerCase()) || (i.description || '').toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Innovation Hub</h1>
          <p className="text-earth-500 text-sm mt-0.5">Where daily learning sparks real-world solutions</p>
        </div>
        {canAdd && <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary"><Plus className="w-4 h-4" /> New Idea</button>}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {(['idea', 'draft', 'prototype', 'presented', 'implemented'] as InnovationStatus[]).map((status) => (
          <div key={status} className="card p-4"><p className="text-sm text-earth-500">{INNOVATION_STATUS_LABELS[status]}</p><p className="text-xl font-bold text-earth-800">{ideas.filter((i) => i.status === status).length}</p></div>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
        <input type="text" placeholder="Search innovations..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
      </div>

      {filtered.length === 0 ? (
        <div className="card"><EmptyState icon={<Lightbulb className="w-8 h-8" />} title="No innovation ideas yet" message={canAdd ? "Submit an idea inspired by your daily learning." : "No ideas available."} /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((idea) => (
            <div key={idea.id} className="card p-5 hover:shadow-md transition-all group cursor-pointer" onClick={() => setViewing(idea)}>
              <div className="flex items-start justify-between mb-3">
                <div className="p-2.5 bg-accent-50 rounded-lg"><Lightbulb className="w-5 h-5 text-accent-600" /></div>
                <div className="flex items-center gap-2">
                  <span className={`badge ${idea.status === 'implemented' ? 'bg-success-100 text-success-700' : idea.status === 'presented' ? 'bg-accent-100 text-accent-700' : idea.status === 'prototype' ? 'bg-info-100 text-info-700' : 'bg-earth-100 text-earth-600'}`}>{INNOVATION_STATUS_LABELS[idea.status]}</span>
                  {canEdit && <button onClick={(e) => { e.stopPropagation(); setEditing(idea); setShowForm(true); }} className="p-1.5 rounded-lg hover:bg-earth-100 opacity-0 group-hover:opacity-100"><Edit3 className="w-4 h-4 text-earth-500" /></button>}
                  {canDel && <button onClick={(e) => { e.stopPropagation(); setDeleteTarget(idea); }} className="p-1.5 rounded-lg hover:bg-error-50 opacity-0 group-hover:opacity-100"><Trash2 className="w-4 h-4 text-error-500" /></button>}
                </div>
              </div>
              <h3 className="font-bold text-earth-800">{idea.title}</h3>
              {idea.description && <p className="text-sm text-earth-600 mt-1 line-clamp-2">{idea.description}</p>}
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-earth-100">
                <div className="flex items-center gap-3 text-xs text-earth-500">
                  {idea.track && <span>{TRACK_LABELS[idea.track]}</span>}
                  {!isStudent && idea.beneficiary && <span>{idea.beneficiary.first_name} {idea.beneficiary.last_name}</span>}
                </div>
                <button onClick={(e) => { e.stopPropagation(); handleVote(idea); }} className="flex items-center gap-1 text-sm text-earth-500 hover:text-brand-600"><ThumbsUp className="w-4 h-4" /> {idea.votes}</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && <IdeaForm idea={editing} beneficiaryId={isStudent ? profile?.id || '' : undefined} onClose={() => { setShowForm(false); setEditing(null); }} onSaved={() => { setShowForm(false); setEditing(null); load(); }} userId={profile?.id} />}
      {viewing && <IdeaDetail idea={viewing} canEdit={canEdit} reviewerId={profile?.id} onClose={() => setViewing(null)} onSaved={() => { setViewing(null); load(); }} />}
      {deleteTarget && (
        <Modal open onClose={() => setDeleteTarget(null)} title="Confirm Delete" size="sm">
          <p className="text-earth-600">Delete <span className="font-semibold text-earth-800">{deleteTarget.title}</span>?</p>
          <div className="flex justify-end gap-3 mt-6"><button onClick={() => setDeleteTarget(null)} className="btn-secondary">Cancel</button><button onClick={handleDelete} className="btn-danger">Delete</button></div>
        </Modal>
      )}
    </div>
  );
}

function IdeaForm({ idea, beneficiaryId, onClose, onSaved, userId }: { idea: InnovationIdea | null; beneficiaryId?: string; onClose: () => void; onSaved: () => void; userId?: string }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    beneficiary_id: idea?.beneficiary_id || beneficiaryId || '',
    title: idea?.title || '',
    description: idea?.description || '',
    problem_addressed: idea?.problem_addressed || '',
    proposed_solution: idea?.proposed_solution || '',
    track: idea?.track || 'software_development',
    status: idea?.status || 'idea',
  });
  const isEditing = !!idea;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      beneficiary_id: form.beneficiary_id,
      title: form.title,
      description: form.description || null,
      problem_addressed: form.problem_addressed || null,
      proposed_solution: form.proposed_solution || null,
      track: form.track as LearningTrack,
      status: form.status as InnovationStatus,
    };
    const result = isEditing ? await supabase.from('innovation_ideas').update(payload).eq('id', idea!.id) : await supabase.from('innovation_ideas').insert(payload);
    if (result.error) { setError(result.error.message); setSaving(false); }
    else {
      await logAction({ userId, action: isEditing ? 'update' : 'create', entityType: 'innovation_ideas', entityId: idea?.id, details: { title: form.title } });
      if (!isEditing) {
        const { data: newIdea } = await supabase.from('innovation_ideas').select('id').eq('beneficiary_id', form.beneficiary_id).order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (newIdea) {
          await supabase.from('learning_timeline_entries').insert({
            beneficiary_id: form.beneficiary_id, entry_type: 'innovation', title: `Innovation: ${form.title}`,
            description: form.description?.slice(0, 200) || '', entry_date: new Date().toISOString().slice(0, 10),
            related_id: newIdea.id, metadata: { track: form.track, status: form.status },
          });
        }
      }
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title={isEditing ? 'Edit Innovation' : 'New Innovation Idea'} size="lg">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Title *</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" /></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div><label className="label">Problem Addressed</label><textarea value={form.problem_addressed} onChange={(e) => setForm({ ...form, problem_addressed: e.target.value })} className="input" rows={2} /></div>
        <div><label className="label">Proposed Solution</label><textarea value={form.proposed_solution} onChange={(e) => setForm({ ...form, proposed_solution: e.target.value })} className="input" rows={2} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Track</label><select value={form.track} onChange={(e) => setForm({ ...form, track: e.target.value as LearningTrack })} className="input">{Object.entries(TRACK_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <div><label className="label">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as InnovationStatus })} className="input">{Object.entries(INNOVATION_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        </div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Idea'}</button></div>
      </form>
    </Modal>
  );
}

function IdeaDetail({ idea, canEdit, reviewerId, onClose, onSaved }: { idea: InnovationIdea; canEdit: boolean; reviewerId?: string; onClose: () => void; onSaved: () => void }) {
  const [mentorFeedback, setMentorFeedback] = useState(idea.mentor_feedback || '');
  const [saving, setSaving] = useState(false);

  const handleFeedback = async () => {
    setSaving(true);
    await supabase.from('innovation_ideas').update({ mentor_feedback: mentorFeedback || null, mentor_id: reviewerId || null }).eq('id', idea.id);
    await logAction({ userId: reviewerId, action: 'update', entityType: 'innovation_ideas', entityId: idea.id, details: { feedback: true } });
    setSaving(false);
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title={idea.title} size="lg">
      <div className="space-y-4">
        {idea.description && <div><p className="text-sm font-medium text-earth-700 mb-1">Description</p><p className="text-sm text-earth-600">{idea.description}</p></div>}
        {idea.problem_addressed && <div className="p-3 bg-error-50 rounded-lg"><p className="text-sm font-medium text-earth-700 mb-1">Problem</p><p className="text-sm text-earth-600">{idea.problem_addressed}</p></div>}
        {idea.proposed_solution && <div className="p-3 bg-success-50 rounded-lg"><p className="text-sm font-medium text-earth-700 mb-1">Solution</p><p className="text-sm text-earth-600">{idea.proposed_solution}</p></div>}
        {idea.ai_feedback && <div className="p-3 bg-brand-50 rounded-lg flex items-start gap-2"><Sparkles className="w-4 h-4 text-brand-600 mt-0.5" /><div><p className="text-sm font-medium text-earth-700 mb-1">AI Feedback</p><p className="text-sm text-earth-600">{idea.ai_feedback}</p></div></div>}
        {idea.mentor_feedback && !canEdit && <div className="p-3 bg-accent-50 rounded-lg flex items-start gap-2"><MessageSquare className="w-4 h-4 text-accent-600 mt-0.5" /><div><p className="text-sm font-medium text-earth-700 mb-1">Mentor Feedback</p><p className="text-sm text-earth-600">{idea.mentor_feedback}</p></div></div>}
        {canEdit && (
          <div className="border-t border-earth-100 pt-4">
            <label className="label">Mentor Feedback</label>
            <textarea value={mentorFeedback} onChange={(e) => setMentorFeedback(e.target.value)} className="input" rows={3} placeholder="Provide guidance..." />
            <button onClick={handleFeedback} disabled={saving} className="btn-primary mt-3">{saving ? 'Saving...' : 'Submit Feedback'}</button>
          </div>
        )}
      </div>
    </Modal>
  );
}
