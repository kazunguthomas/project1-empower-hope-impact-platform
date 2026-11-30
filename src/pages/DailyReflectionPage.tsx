import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { FileAttachments } from '../components/FileAttachments';
import { logAction } from '../lib/audit';
import { canCreate, canUpdate } from '../lib/permissions';
import { downloadCSV } from '../lib/export';
import { useTracking } from '../lib/tracking';
import {
  BookOpen, Calendar, Star, Upload, Link2, Save, Send,
  CheckCircle2, Clock, AlertCircle, Lightbulb, TrendingUp,
  Sparkles, MessageSquare, ChevronLeft, ChevronRight, Download,
} from 'lucide-react';
import type { DailyReflection, Beneficiary } from '../types';

const REFLECTION_QUESTIONS = [
  { key: 'learned_today', label: 'What did you learn today?', icon: BookOpen, placeholder: 'Describe what you learned today...' },
  { key: 'stood_out', label: 'What stood out today?', icon: Star, placeholder: 'What was most memorable or impactful?' },
  { key: 'practical_activity', label: 'What practical activity did you complete?', icon: CheckCircle2, placeholder: 'Describe the hands-on work you did...' },
  { key: 'skills_gained', label: 'What skills did you gain?', icon: TrendingUp, placeholder: 'List the skills you developed or improved...' },
  { key: 'challenge_faced', label: 'What challenge did you face?', icon: AlertCircle, placeholder: 'What was difficult or challenging?' },
  { key: 'solution_found', label: 'How did you solve it?', icon: Lightbulb, placeholder: 'How did you overcome the challenge?' },
  { key: 'improve_tomorrow', label: 'What will you improve tomorrow?', icon: Sparkles, placeholder: 'What will you focus on improving?' },
  { key: 'inspired_real_world_solution', label: 'Did today\'s lesson inspire a real-world solution?', icon: Lightbulb, placeholder: 'Did today inspire any real-world ideas?' },
] as const;

export function DailyReflectionPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reflections, setReflections] = useState<(DailyReflection & { beneficiary?: Beneficiary })[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [showForm, setShowForm] = useState(false);
  const [editingReflection, setEditingReflection] = useState<DailyReflection | null>(null);
  const [viewingReflection, setViewingReflection] = useState<DailyReflection | null>(null);

  const isStudent = profile?.role === 'beneficiary';
  const canSubmit = canCreate(profile, 'daily_reflections');
  const canReview = canUpdate(profile, 'daily_reflections') && !isStudent;
  const { trackClick } = useTracking();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from('daily_reflections').select('*, beneficiary:beneficiaries(*)').order('reflection_date', { ascending: false });
      if (isStudent) query = query.eq('beneficiary_id', profile?.id || '');
      const { data, error: err } = await query.limit(100);
      if (err) throw err;
      setReflections((data || []) as (DailyReflection & { beneficiary?: Beneficiary })[]);

      if (!isStudent) {
        const { data: bens } = await supabase.from('beneficiaries').select('*').order('first_name');
        setBeneficiaries((bens || []) as Beneficiary[]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load reflections');
    } finally {
      setLoading(false);
    }
  }, [isStudent, profile?.id]);

  useEffect(() => { load(); }, [load]);

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel('reflections-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_reflections' }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  const handleExport = () => {
    trackClick('Export Reflections CSV');
    downloadCSV(
      reflections.map((r) => ({
        date: r.reflection_date,
        student: r.beneficiary ? `${r.beneficiary.first_name} ${r.beneficiary.last_name}` : '',
        learned: r.learned_today || '',
        skills: r.skills_gained || '',
        confidence: r.confidence_rating || '',
        status: r.status,
        feedback: r.trainer_feedback || '',
      })),
      `reflections-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { key: 'date', label: 'Date' },
        { key: 'student', label: 'Student' },
        { key: 'learned', label: 'Learned Today' },
        { key: 'skills', label: 'Skills Gained' },
        { key: 'confidence', label: 'Confidence' },
        { key: 'status', label: 'Status' },
        { key: 'feedback', label: 'Trainer Feedback' },
      ]
    );
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const todayReflection = reflections.find((r) => r.reflection_date === selectedDate);
  const submittedCount = reflections.filter((r) => r.status === 'submitted' || r.status === 'reviewed').length;
  const reviewedCount = reflections.filter((r) => r.status === 'reviewed').length;
  const avgConfidence = reflections.length > 0
    ? (reflections.reduce((s, r) => s + (r.confidence_rating || 0), 0) / reflections.length).toFixed(1)
    : '0';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Daily Learning & Reflection</h1>
          <p className="text-earth-500 text-sm mt-0.5">The heart of your learning journey — reflect daily, grow continuously</p>
        </div>
        {canSubmit && (
          <div className="flex items-center gap-2">
            {!isStudent && reflections.length > 0 && (
              <button onClick={handleExport} className="btn-secondary"><Download className="w-4 h-4" /> Export</button>
            )}
            <button onClick={() => { setEditingReflection(todayReflection || null); setShowForm(true); }} className="btn-primary">
              <BookOpen className="w-4 h-4" /> {todayReflection ? 'Edit Today\'s Reflection' : 'New Reflection'}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-brand-50 rounded-lg"><BookOpen className="w-5 h-5 text-brand-600" /></div><div><p className="text-sm text-earth-500">Total Reflections</p><p className="text-xl font-bold text-earth-800">{reflections.length}</p></div></div>
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-success-50 rounded-lg"><CheckCircle2 className="w-5 h-5 text-success-600" /></div><div><p className="text-sm text-earth-500">Submitted</p><p className="text-xl font-bold text-earth-800">{submittedCount}</p></div></div>
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-accent-50 rounded-lg"><MessageSquare className="w-5 h-5 text-accent-600" /></div><div><p className="text-sm text-earth-500">Reviewed</p><p className="text-xl font-bold text-earth-800">{reviewedCount}</p></div></div>
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-warning-50 rounded-lg"><Star className="w-5 h-5 text-warning-600" /></div><div><p className="text-sm text-earth-500">Avg Confidence</p><p className="text-xl font-bold text-earth-800">{avgConfidence}/5</p></div></div>
      </div>

      {reflections.length === 0 ? (
        <div className="card"><EmptyState icon={<BookOpen className="w-8 h-8" />} title="No reflections yet" message={canSubmit ? "Submit your first daily reflection to start your learning journey." : "No reflections available."} /></div>
      ) : (
        <div className="space-y-3">
          {reflections.map((r) => (
            <div key={r.id} className="card p-4 hover:shadow-md transition-all cursor-pointer" onClick={() => setViewingReflection(r)}>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-brand-50 rounded-lg"><Calendar className="w-5 h-5 text-brand-600" /></div>
                  <div>
                    <p className="font-medium text-earth-800">{r.reflection_date}</p>
                    {!isStudent && r.beneficiary && <p className="text-sm text-earth-500">{r.beneficiary.first_name} {r.beneficiary.last_name}</p>}
                    <p className="text-sm text-earth-600 mt-1 line-clamp-1">{r.learned_today || 'No content'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {r.confidence_rating && <div className="flex items-center gap-0.5">{[1,2,3,4,5].map((n) => <Star key={n} className={`w-3 h-3 ${n <= r.confidence_rating! ? 'text-warning-500 fill-warning-500' : 'text-earth-200'}`} />)}</div>}
                  <StatusBadge status={r.status} />
                </div>
              </div>
              {r.trainer_feedback && (
                <div className="mt-3 p-3 bg-accent-50 rounded-lg flex items-start gap-2">
                  <MessageSquare className="w-4 h-4 text-accent-600 mt-0.5" />
                  <p className="text-sm text-earth-700">{r.trainer_feedback}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <ReflectionForm
          reflection={editingReflection}
          beneficiaryId={isStudent ? profile?.id || '' : undefined}
          beneficiaries={beneficiaries}
          isStudent={isStudent}
          onClose={() => { setShowForm(false); setEditingReflection(null); }}
          onSaved={() => { setShowForm(false); setEditingReflection(null); load(); }}
          userId={profile?.id}
        />
      )}
      {viewingReflection && (
        <ReflectionDetail
          reflection={viewingReflection}
          canReview={canReview}
          reviewerId={profile?.id}
          onClose={() => setViewingReflection(null)}
          onSaved={() => { setViewingReflection(null); load(); }}
        />
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; class: string }> = {
    draft: { label: 'Draft', class: 'bg-earth-100 text-earth-600' },
    submitted: { label: 'Submitted', class: 'bg-info-100 text-info-700' },
    reviewed: { label: 'Reviewed', class: 'bg-success-100 text-success-700' },
  };
  const s = map[status] || map.draft;
  return <span className={`badge ${s.class}`}>{s.label}</span>;
}

function ReflectionForm({ reflection, beneficiaryId, beneficiaries, isStudent, onClose, onSaved, userId }: {
  reflection: DailyReflection | null;
  beneficiaryId?: string;
  beneficiaries: Beneficiary[];
  isStudent: boolean;
  onClose: () => void;
  onSaved: () => void;
  userId?: string;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    beneficiary_id: reflection?.beneficiary_id || beneficiaryId || '',
    reflection_date: reflection?.reflection_date || new Date().toISOString().slice(0, 10),
    learned_today: reflection?.learned_today || '',
    stood_out: reflection?.stood_out || '',
    practical_activity: reflection?.practical_activity || '',
    skills_gained: reflection?.skills_gained || '',
    challenge_faced: reflection?.challenge_faced || '',
    solution_found: reflection?.solution_found || '',
    improve_tomorrow: reflection?.improve_tomorrow || '',
    inspired_real_world_solution: reflection?.inspired_real_world_solution || '',
    github_url: reflection?.professional_links?.github || '',
    portfolio_url: reflection?.professional_links?.portfolio || '',
    linkedin_url: reflection?.professional_links?.linkedin || '',
    behance_url: reflection?.professional_links?.behance || '',
    confidence_rating: String(reflection?.confidence_rating || '3'),
    satisfaction_rating: String(reflection?.satisfaction_rating || '3'),
    status: reflection?.status === 'submitted' ? 'submitted' : 'draft',
  });

  const isEditing = !!reflection;

  const handleSubmit = async (e: React.FormEvent, submitStatus: 'draft' | 'submitted') => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      beneficiary_id: form.beneficiary_id,
      reflection_date: form.reflection_date,
      learned_today: form.learned_today || null,
      stood_out: form.stood_out || null,
      practical_activity: form.practical_activity || null,
      skills_gained: form.skills_gained || null,
      challenge_faced: form.challenge_faced || null,
      solution_found: form.solution_found || null,
      improve_tomorrow: form.improve_tomorrow || null,
      inspired_real_world_solution: form.inspired_real_world_solution || null,
      professional_links: {
        github: form.github_url || undefined,
        portfolio: form.portfolio_url || undefined,
        linkedin: form.linkedin_url || undefined,
        behance: form.behance_url || undefined,
      },
      confidence_rating: parseInt(form.confidence_rating) || null,
      satisfaction_rating: parseInt(form.satisfaction_rating) || null,
      status: submitStatus,
    };

    let result;
    if (isEditing) {
      result = await supabase.from('daily_reflections').update(payload).eq('id', reflection!.id);
    } else {
      result = await supabase.from('daily_reflections').insert(payload);
    }
    if (result.error) { setError(result.error.message); setSaving(false); }
    else {
      await logAction({ userId, action: isEditing ? 'update' : 'create', entityType: 'daily_reflections', entityId: reflection?.id, details: { date: form.reflection_date, status: submitStatus } });

      // Auto-create timeline entry
      if (submitStatus === 'submitted' && !isEditing) {
        const { data: newRef } = await supabase.from('daily_reflections').select('id').eq('beneficiary_id', form.beneficiary_id).eq('reflection_date', form.reflection_date).maybeSingle();
        if (newRef) {
          await supabase.from('learning_timeline_entries').insert({
            beneficiary_id: form.beneficiary_id,
            entry_type: 'reflection',
            title: `Daily Reflection — ${form.reflection_date}`,
            description: form.learned_today?.slice(0, 200) || '',
            entry_date: form.reflection_date,
            related_id: newRef.id,
            metadata: { confidence: form.confidence_rating, satisfaction: form.satisfaction_rating },
          });
        }
      }
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title={isEditing ? 'Edit Reflection' : 'New Daily Reflection'} size="xl">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          {!isStudent && (
            <div>
              <label className="label">Student *</label>
              <select required value={form.beneficiary_id} onChange={(e) => setForm({ ...form, beneficiary_id: e.target.value })} className="input">
                <option value="">Select student</option>
                {beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.first_name} {b.last_name}</option>)}
              </select>
            </div>
          )}
          <div><label className="label">Date *</label><input type="date" required value={form.reflection_date} onChange={(e) => setForm({ ...form, reflection_date: e.target.value })} className="input" /></div>
        </div>

        <div className="space-y-4">
          {REFLECTION_QUESTIONS.map((q) => {
            const Icon = q.icon;
            return (
              <div key={q.key}>
                <label className="label flex items-center gap-2"><Icon className="w-4 h-4 text-brand-500" /> {q.label}</label>
                <textarea value={(form as Record<string, string>)[q.key]} onChange={(e) => setForm({ ...form, [q.key]: e.target.value })} className="input" rows={2} placeholder={q.placeholder} />
              </div>
            );
          })}
        </div>

        <div className="border-t border-earth-100 pt-4">
          <h4 className="font-medium text-earth-700 mb-3 flex items-center gap-2"><Link2 className="w-4 h-4 text-brand-500" /> Professional Links</h4>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">GitHub</label><input value={form.github_url} onChange={(e) => setForm({ ...form, github_url: e.target.value })} className="input" placeholder="https://github.com/..." /></div>
            <div><label className="label">Portfolio</label><input value={form.portfolio_url} onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })} className="input" placeholder="https://..." /></div>
            <div><label className="label">LinkedIn</label><input value={form.linkedin_url} onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })} className="input" placeholder="https://linkedin.com/in/..." /></div>
            <div><label className="label">Behance</label><input value={form.behance_url} onChange={(e) => setForm({ ...form, behance_url: e.target.value })} className="input" placeholder="https://behance.net/..." /></div>
          </div>
        </div>

        <div className="border-t border-earth-100 pt-4">
          <h4 className="font-medium text-earth-700 mb-3 flex items-center gap-2"><Star className="w-4 h-4 text-warning-500" /> Self-Assessment Ratings</h4>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <label className="label">Confidence Level ({form.confidence_rating}/5)</label>
              <div className="flex gap-1">{[1,2,3,4,5].map((n) => (
                <button key={n} type="button" onClick={() => setForm({ ...form, confidence_rating: String(n) })}>
                  <Star className={`w-7 h-7 ${n <= parseInt(form.confidence_rating) ? 'text-warning-500 fill-warning-500' : 'text-earth-200 hover:text-earth-300'}`} />
                </button>
              ))}</div>
            </div>
            <div>
              <label className="label">Satisfaction Level ({form.satisfaction_rating}/5)</label>
              <div className="flex gap-1">{[1,2,3,4,5].map((n) => (
                <button key={n} type="button" onClick={() => setForm({ ...form, satisfaction_rating: String(n) })}>
                  <Star className={`w-7 h-7 ${n <= parseInt(form.satisfaction_rating) ? 'text-brand-500 fill-brand-500' : 'text-earth-200 hover:text-earth-300'}`} />
                </button>
              ))}</div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-earth-100">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="button" onClick={(e) => handleSubmit(e as unknown as React.FormEvent, 'draft')} disabled={saving} className="btn-secondary"><Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Draft'}</button>
          <button type="button" onClick={(e) => handleSubmit(e as unknown as React.FormEvent, 'submitted')} disabled={saving} className="btn-primary"><Send className="w-4 h-4" /> {saving ? 'Submitting...' : 'Submit Reflection'}</button>
        </div>
      </form>
    </Modal>
  );
}

function ReflectionDetail({ reflection, canReview, reviewerId, onClose, onSaved }: {
  reflection: DailyReflection;
  canReview: boolean;
  reviewerId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [feedback, setFeedback] = useState(reflection.trainer_feedback || '');
  const [saving, setSaving] = useState(false);

  const handleReview = async () => {
    setSaving(true);
    await supabase.from('daily_reflections').update({
      trainer_feedback: feedback || null,
      trainer_id: reviewerId || null,
      feedback_at: new Date().toISOString(),
      status: 'reviewed',
    }).eq('id', reflection.id);
    await logAction({ userId: reviewerId, action: 'update', entityType: 'daily_reflections', entityId: reflection.id, details: { status: 'reviewed' } });
    setSaving(false);
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title={`Reflection — ${reflection.reflection_date}`} size="lg">
      <div className="space-y-4">
        {REFLECTION_QUESTIONS.map((q) => {
          const value = (reflection as unknown as Record<string, string | null>)[q.key];
          if (!value) return null;
          const Icon = q.icon;
          return (
            <div key={q.key} className="p-3 bg-earth-50 rounded-lg">
              <p className="text-sm font-medium text-earth-700 flex items-center gap-2 mb-1"><Icon className="w-4 h-4 text-brand-500" /> {q.label}</p>
              <p className="text-sm text-earth-600">{value}</p>
            </div>
          );
        })}

        {reflection.professional_links && Object.values(reflection.professional_links).some((v) => v) && (
          <div className="p-3 bg-brand-50 rounded-lg">
            <p className="text-sm font-medium text-earth-700 mb-2 flex items-center gap-2"><Link2 className="w-4 h-4 text-brand-500" /> Professional Links</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(reflection.professional_links).map(([key, url]) => url ? (
                <a key={key} href={url} target="_blank" rel="noopener noreferrer" className="text-sm text-brand-600 hover:text-brand-700 underline">{key}</a>
              ) : null)}
            </div>
          </div>
        )}

        <div className="flex gap-6 p-3 bg-earth-50 rounded-lg">
          <div><p className="text-sm text-earth-500">Confidence</p><div className="flex gap-0.5 mt-1">{[1,2,3,4,5].map((n) => <Star key={n} className={`w-5 h-5 ${n <= (reflection.confidence_rating || 0) ? 'text-warning-500 fill-warning-500' : 'text-earth-200'}`} />)}</div></div>
          <div><p className="text-sm text-earth-500">Satisfaction</p><div className="flex gap-0.5 mt-1">{[1,2,3,4,5].map((n) => <Star key={n} className={`w-5 h-5 ${n <= (reflection.satisfaction_rating || 0) ? 'text-brand-500 fill-brand-500' : 'text-earth-200'}`} />)}</div></div>
        </div>

        {reflection.trainer_feedback && !canReview && (
          <div className="p-3 bg-accent-50 rounded-lg">
            <p className="text-sm font-medium text-earth-700 mb-1 flex items-center gap-2"><MessageSquare className="w-4 h-4 text-accent-600" /> Trainer Feedback</p>
            <p className="text-sm text-earth-600">{reflection.trainer_feedback}</p>
          </div>
        )}

        {/* File attachments */}
        <div className="border-t border-earth-100 pt-4">
          <FileAttachments entityType="reflection" entityId={reflection.id} />
        </div>

        {canReview && (
          <div className="border-t border-earth-100 pt-4">
            <label className="label">Trainer Feedback</label>
            <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} className="input" rows={3} placeholder="Provide feedback to the student..." />
            <button onClick={handleReview} disabled={saving} className="btn-primary mt-3"><MessageSquare className="w-4 h-4" /> {saving ? 'Saving...' : 'Submit Feedback'}</button>
          </div>
        )}
      </div>
    </Modal>
  );
}
