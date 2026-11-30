import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { logAction } from '../lib/audit';
import { canCreate, canUpdate } from '../lib/permissions';
import {
  BriefcaseBusiness, Plus, Edit3, Star, TrendingUp, Award,
  Linkedin, Github, ExternalLink, FileText, Target, Sparkles,
} from 'lucide-react';
import type { CareerReadinessProfile, Beneficiary } from '../types';

export function CareerReadinessPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<(CareerReadinessProfile & { beneficiary?: Beneficiary })[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CareerReadinessProfile | null>(null);
  const isStudent = profile?.role === 'beneficiary';
  const canAdd = canCreate(profile, 'career_readiness_profiles');
  const canEdit = canUpdate(profile, 'career_readiness_profiles');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from('career_readiness_profiles').select('*, beneficiary:beneficiaries(*)').order('updated_at', { ascending: false });
      if (isStudent) query = query.eq('beneficiary_id', profile?.id || '');
      const { data, error: err } = await query;
      if (err) throw err;
      setProfiles((data || []) as (CareerReadinessProfile & { beneficiary?: Beneficiary })[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load career readiness');
    } finally {
      setLoading(false);
    }
  }, [isStudent, profile?.id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const avgScore = profiles.length > 0 ? Math.round(profiles.reduce((s, p) => s + p.readiness_score, 0) / profiles.length) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Career Readiness</h1>
          <p className="text-earth-500 text-sm mt-0.5">Track and improve your readiness for the job market</p>
        </div>
        {canAdd && <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary"><Plus className="w-4 h-4" /> {isStudent ? 'My Career Profile' : 'New Profile'}</button>}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-brand-50 rounded-lg"><Target className="w-5 h-5 text-brand-600" /></div><div><p className="text-sm text-earth-500">Avg Readiness</p><p className="text-xl font-bold text-earth-800">{avgScore}%</p></div></div>
        <div className="card p-4"><p className="text-sm text-earth-500">Interview</p><p className="text-xl font-bold text-earth-800">{profiles.length > 0 ? Math.round(profiles.reduce((s, p) => s + p.interview_readiness, 0) / profiles.length) : 0}%</p></div>
        <div className="card p-4"><p className="text-sm text-earth-500">Portfolio</p><p className="text-xl font-bold text-earth-800">{profiles.length > 0 ? Math.round(profiles.reduce((s, p) => s + p.portfolio_readiness, 0) / profiles.length) : 0}%</p></div>
        <div className="card p-4"><p className="text-sm text-earth-500">Technical</p><p className="text-xl font-bold text-earth-800">{profiles.length > 0 ? Math.round(profiles.reduce((s, p) => s + p.technical_readiness, 0) / profiles.length) : 0}%</p></div>
        <div className="card p-4"><p className="text-sm text-earth-500">Soft Skills</p><p className="text-xl font-bold text-earth-800">{profiles.length > 0 ? Math.round(profiles.reduce((s, p) => s + p.soft_skills_readiness, 0) / profiles.length) : 0}%</p></div>
      </div>

      {profiles.length === 0 ? (
        <div className="card"><EmptyState icon={<BriefcaseBusiness className="w-8 h-8" />} title="No career readiness profiles" message={canAdd ? "Create a profile to track your career readiness." : "No profiles available."} /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profiles.map((p) => (
            <div key={p.id} className="card p-5 hover:shadow-md transition-all group">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-brand-50 rounded-lg"><BriefcaseBusiness className="w-5 h-5 text-brand-600" /></div>
                  <div>
                    <h3 className="font-bold text-earth-800">{p.beneficiary ? `${p.beneficiary.first_name} ${p.beneficiary.last_name}` : 'Career Profile'}</h3>
                    <p className="text-sm text-earth-500">Updated {p.updated_at.slice(0, 10)}</p>
                  </div>
                </div>
                {canEdit && <button onClick={() => { setEditing(p); setShowForm(true); }} className="p-1.5 rounded-lg hover:bg-earth-100 opacity-0 group-hover:opacity-100"><Edit3 className="w-4 h-4 text-earth-500" /></button>}
              </div>

              <div className="mb-4">
                <div className="flex items-center justify-between text-sm mb-1"><span className="text-earth-600 font-medium">Overall Readiness</span><span className="text-earth-700 font-bold">{p.readiness_score}%</span></div>
                <div className="h-3 bg-earth-100 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-brand-500 to-brand-600 rounded-full transition-all duration-500" style={{ width: `${p.readiness_score}%` }} /></div>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                <ReadinessBar label="Interview" value={p.interview_readiness} />
                <ReadinessBar label="Portfolio" value={p.portfolio_readiness} />
                <ReadinessBar label="Technical" value={p.technical_readiness} />
                <ReadinessBar label="Soft Skills" value={p.soft_skills_readiness} />
              </div>

              <div className="flex flex-wrap gap-2 pt-3 border-t border-earth-100">
                {p.cv_url && <a href={p.cv_url} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-earth-50 hover:bg-earth-100"><FileText className="w-4 h-4 text-earth-600" /></a>}
                {p.linkedin_url && <a href={p.linkedin_url} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-earth-50 hover:bg-earth-100"><Linkedin className="w-4 h-4 text-brand-600" /></a>}
                {p.github_url && <a href={p.github_url} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-earth-50 hover:bg-earth-100"><Github className="w-4 h-4 text-earth-700" /></a>}
                {p.portfolio_url && <a href={p.portfolio_url} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-earth-50 hover:bg-earth-100"><ExternalLink className="w-4 h-4 text-earth-600" /></a>}
                {p.behance_url && <a href={p.behance_url} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-earth-50 hover:bg-earth-100"><Award className="w-4 h-4 text-accent-600" /></a>}
              </div>

              {p.career_goals && <div className="mt-3 p-3 bg-earth-50 rounded-lg"><p className="text-xs text-earth-500 mb-1">Career Goals</p><p className="text-sm text-earth-700">{p.career_goals}</p></div>}
              {p.ai_career_advice && <div className="mt-2 p-3 bg-brand-50 rounded-lg flex items-start gap-2"><Sparkles className="w-4 h-4 text-brand-600 mt-0.5" /><p className="text-sm text-earth-600">{p.ai_career_advice}</p></div>}
            </div>
          ))}
        </div>
      )}

      {showForm && <CareerForm profile={editing} beneficiaryId={isStudent ? profile?.id || '' : undefined} onClose={() => { setShowForm(false); setEditing(null); }} onSaved={() => { setShowForm(false); setEditing(null); load(); }} userId={profile?.id} />}
    </div>
  );
}

function ReadinessBar({ label, value }: { label: string; value: number }) {
  const color = value >= 75 ? 'bg-success-500' : value >= 50 ? 'bg-warning-500' : 'bg-error-500';
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1"><span className="text-earth-500">{label}</span><span className="text-earth-700 font-medium">{value}%</span></div>
      <div className="h-2 bg-earth-100 rounded-full overflow-hidden"><div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${value}%` }} /></div>
    </div>
  );
}

function CareerForm({ profile, beneficiaryId, onClose, onSaved, userId }: { profile: CareerReadinessProfile | null; beneficiaryId?: string; onClose: () => void; onSaved: () => void; userId?: string }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    beneficiary_id: profile?.beneficiary_id || beneficiaryId || '',
    cv_url: profile?.cv_url || '',
    linkedin_url: profile?.linkedin_url || '',
    portfolio_url: profile?.portfolio_url || '',
    github_url: profile?.github_url || '',
    behance_url: profile?.behance_url || '',
    interview_readiness: String(profile?.interview_readiness || 0),
    portfolio_readiness: String(profile?.portfolio_readiness || 0),
    technical_readiness: String(profile?.technical_readiness || 0),
    soft_skills_readiness: String(profile?.soft_skills_readiness || 0),
    career_goals: profile?.career_goals || '',
  });
  const isEditing = !!profile;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const scores = {
      interview_readiness: parseInt(form.interview_readiness) || 0,
      portfolio_readiness: parseInt(form.portfolio_readiness) || 0,
      technical_readiness: parseInt(form.technical_readiness) || 0,
      soft_skills_readiness: parseInt(form.soft_skills_readiness) || 0,
    };
    const readiness_score = Math.round((scores.interview_readiness + scores.portfolio_readiness + scores.technical_readiness + scores.soft_skills_readiness) / 4);
    const payload = {
      beneficiary_id: form.beneficiary_id,
      cv_url: form.cv_url || null,
      linkedin_url: form.linkedin_url || null,
      portfolio_url: form.portfolio_url || null,
      github_url: form.github_url || null,
      behance_url: form.behance_url || null,
      ...scores,
      readiness_score,
      career_goals: form.career_goals || null,
    };
    const result = isEditing ? await supabase.from('career_readiness_profiles').update(payload).eq('id', profile!.id) : await supabase.from('career_readiness_profiles').insert(payload);
    if (result.error) { setError(result.error.message); setSaving(false); }
    else { await logAction({ userId, action: isEditing ? 'update' : 'create', entityType: 'career_readiness_profiles', entityId: profile?.id, details: { readiness_score } }); onSaved(); }
  };

  return (
    <Modal open onClose={onClose} title={isEditing ? 'Edit Career Profile' : 'Career Readiness Profile'} size="lg">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="border-t border-earth-100 pt-4">
          <h4 className="font-medium text-earth-700 mb-3">Professional Links</h4>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">CV URL</label><input value={form.cv_url} onChange={(e) => setForm({ ...form, cv_url: e.target.value })} className="input" placeholder="https://..." /></div>
            <div><label className="label">LinkedIn</label><input value={form.linkedin_url} onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })} className="input" placeholder="https://linkedin.com/in/..." /></div>
            <div><label className="label">Portfolio</label><input value={form.portfolio_url} onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })} className="input" placeholder="https://..." /></div>
            <div><label className="label">GitHub</label><input value={form.github_url} onChange={(e) => setForm({ ...form, github_url: e.target.value })} className="input" placeholder="https://github.com/..." /></div>
            <div><label className="label">Behance</label><input value={form.behance_url} onChange={(e) => setForm({ ...form, behance_url: e.target.value })} className="input" placeholder="https://behance.net/..." /></div>
          </div>
        </div>

        <div className="border-t border-earth-100 pt-4">
          <h4 className="font-medium text-earth-700 mb-3">Readiness Scores (0-100)</h4>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Interview Readiness</label><input type="number" min="0" max="100" value={form.interview_readiness} onChange={(e) => setForm({ ...form, interview_readiness: e.target.value })} className="input" /></div>
            <div><label className="label">Portfolio Readiness</label><input type="number" min="0" max="100" value={form.portfolio_readiness} onChange={(e) => setForm({ ...form, portfolio_readiness: e.target.value })} className="input" /></div>
            <div><label className="label">Technical Readiness</label><input type="number" min="0" max="100" value={form.technical_readiness} onChange={(e) => setForm({ ...form, technical_readiness: e.target.value })} className="input" /></div>
            <div><label className="label">Soft Skills Readiness</label><input type="number" min="0" max="100" value={form.soft_skills_readiness} onChange={(e) => setForm({ ...form, soft_skills_readiness: e.target.value })} className="input" /></div>
          </div>
        </div>

        <div><label className="label">Career Goals</label><textarea value={form.career_goals} onChange={(e) => setForm({ ...form, career_goals: e.target.value })} className="input" rows={3} placeholder="What are your career aspirations?" /></div>

        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Profile'}</button></div>
      </form>
    </Modal>
  );
}
