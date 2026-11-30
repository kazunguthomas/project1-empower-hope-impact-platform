import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { FileAttachments } from '../components/FileAttachments';
import { logAction } from '../lib/audit';
import { canCreate, canUpdate, canDelete, isAdmin } from '../lib/permissions';
import { downloadCSV } from '../lib/export';
import { useTracking } from '../lib/tracking';
import {
  Plus, Target, ChevronDown, ChevronRight, Search, Edit3, Trash2,
  Layers, CheckCircle2, Clock, AlertCircle, XCircle, Download,
  ClipboardList, User, Calendar,
} from 'lucide-react';
import { TRACK_LABELS, type CompetencyFramework, type CompetencyArea, type Competency, type LearningTrack, type Beneficiary } from '../types';

const CAN_REVIEW_ROLES = ['super_admin', 'executive', 'admin_manager', 'program_manager', 'field_officer', 'mentor', 'community_manager', 'director_programs'];

type StudentCompetency = {
  id: string;
  beneficiary_id: string;
  competency_id: string;
  status: string;
  submission_status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  competency: { name: string; description: string | null; level: string } | null;
  beneficiary: { first_name: string; last_name: string } | null;
};

export function CompetencyFrameworkPage() {
  const { profile } = useAuth();
  const { trackClick } = useTracking();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [frameworks, setFrameworks] = useState<(CompetencyFramework & { areas?: CompetencyArea[] })[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CompetencyFramework | null>(null);
  const [showAreaForm, setShowAreaForm] = useState<string | null>(null);
  const [showCompForm, setShowCompForm] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string; type: 'framework' | 'area' | 'competency' } | null>(null);
  const [activeTab, setActiveTab] = useState<'framework' | 'submissions'>('framework');
  const [studentComps, setStudentComps] = useState<StudentCompetency[]>([]);
  const [reviewingComp, setReviewingComp] = useState<StudentCompetency | null>(null);
  const [viewingComp, setViewingComp] = useState<StudentCompetency | null>(null);
  const [compFilter, setCompFilter] = useState<string>('all');

  const canAdd = canCreate(profile, 'competency_frameworks');
  const canEdit = canUpdate(profile, 'competency_frameworks');
  const canDel = canDelete(profile, 'competency_frameworks');
  const canReview = profile ? CAN_REVIEW_ROLES.includes(profile.role) : false;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('competency_frameworks')
        .select('*, areas:competency_areas(*, competencies:competencies(*))')
        .order('created_at', { ascending: false });
      if (err) throw err;
      setFrameworks((data || []) as (CompetencyFramework & { areas?: CompetencyArea[] })[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load frameworks');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Load student competency submissions
  const loadStudentComps = useCallback(async () => {
    const { data } = await supabase
      .from('student_competencies')
      .select('*, competency:competencies(name, description, level), beneficiary:beneficiaries(first_name, last_name)')
      .order('created_at', { ascending: false });
    setStudentComps((data || []) as unknown as StudentCompetency[]);
  }, []);

  useEffect(() => {
    if (activeTab === 'submissions') loadStudentComps();
  }, [activeTab, loadStudentComps]);

  // Real-time subscription for student competencies
  useEffect(() => {
    if (activeTab !== 'submissions') return;
    const channel = supabase
      .channel('student-comps-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_competencies' }, () => loadStudentComps())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeTab, loadStudentComps]);

  const handleCompReview = async (sc: StudentCompetency, status: string, notes: string) => {
    await supabase.from('student_competencies').update({
      submission_status: status,
      reviewed_by: profile?.id,
      reviewed_at: new Date().toISOString(),
      review_notes: notes || null,
    }).eq('id', sc.id);
    await logAction({ userId: profile?.id, action: 'update', entityType: 'student_competencies', entityId: sc.id, details: { review_status: status, notes } });
    setReviewingComp(null);
    loadStudentComps();
  };

  const handleExportComps = () => {
    trackClick('Export Competency Submissions CSV');
    downloadCSV(
      studentComps.map((sc) => ({
        student: sc.beneficiary ? `${sc.beneficiary.first_name} ${sc.beneficiary.last_name}` : 'Unknown',
        competency: sc.competency?.name || '',
        level: sc.competency?.level || '',
        status: sc.submission_status || 'pending',
        reviewed: sc.reviewed_at ? new Date(sc.reviewed_at).toLocaleDateString() : '',
        notes: sc.review_notes || '',
      })),
      `competency-submissions-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { key: 'student', label: 'Student' },
        { key: 'competency', label: 'Competency' },
        { key: 'level', label: 'Level' },
        { key: 'status', label: 'Status' },
        { key: 'reviewed', label: 'Reviewed' },
        { key: 'notes', label: 'Review Notes' },
      ]
    );
  };

  const handleDelete = async () => {
    if (!deleteTarget || !profile) return;
    const table = deleteTarget.type === 'framework' ? 'competency_frameworks' : deleteTarget.type === 'area' ? 'competency_areas' : 'competencies';
    await supabase.from(table).delete().eq('id', deleteTarget.id);
    await logAction({ userId: profile.id, action: 'delete', entityType: table, entityId: deleteTarget.id, details: { name: deleteTarget.name } });
    setDeleteTarget(null);
    load();
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const filtered = frameworks.filter((f) => {
    if (!search.trim()) return true;
    return f.name.toLowerCase().includes(search.toLowerCase()) || (f.description || '').toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Competency Framework</h1>
          <p className="text-earth-500 text-sm mt-0.5">Define and track competencies across all programme tracks</p>
        </div>
        {canAdd && activeTab === 'framework' && (
          <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary">
            <Plus className="w-4 h-4" /> New Framework
          </button>
        )}
        {activeTab === 'submissions' && canReview && (
          <button onClick={handleExportComps} className="btn-secondary"><Download className="w-4 h-4" /> Export CSV</button>
        )}
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 border-b border-earth-200">
        <button onClick={() => setActiveTab('framework')} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'framework' ? 'border-brand-500 text-brand-700' : 'border-transparent text-earth-500 hover:text-earth-700'}`}>Framework</button>
        <button onClick={() => setActiveTab('submissions')} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'submissions' ? 'border-brand-500 text-brand-700' : 'border-transparent text-earth-500 hover:text-earth-700'}`}>Student Submissions</button>
      </div>

      {activeTab === 'framework' && (<>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(['software_development', 'catering_hospitality', 'hair_beauty', 'digital_marketing', 'business_entrepreneurship', 'photography', 'graphic_design', 'other'] as LearningTrack[]).map((track) => {
          const count = frameworks.filter((f) => f.track === track).length;
          return (
            <div key={track} className="card p-4">
              <p className="text-sm text-earth-500">{TRACK_LABELS[track]}</p>
              <p className="text-2xl font-bold text-earth-800">{count}</p>
            </div>
          );
        })}
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
        <input type="text" placeholder="Search frameworks..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
      </div>

      {filtered.length === 0 ? (
        <div className="card"><EmptyState icon={<Target className="w-8 h-8" />} title="No competency frameworks" message={canAdd ? "Create a framework to define competencies for a programme track." : "No frameworks available."} /></div>
      ) : (
        <div className="space-y-3">
          {filtered.map((fw) => (
            <div key={fw.id} className="card overflow-hidden">
              <div className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3 flex-1">
                  <button onClick={() => setExpandedId(expandedId === fw.id ? null : fw.id)} className="p-1 rounded-lg hover:bg-earth-100">
                    {expandedId === fw.id ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                  <div className="p-2.5 bg-brand-50 rounded-lg"><Target className="w-5 h-5 text-brand-600" /></div>
                  <div className="flex-1">
                    <h3 className="font-bold text-earth-800">{fw.name}</h3>
                    <p className="text-sm text-earth-500">{TRACK_LABELS[fw.track]} · {fw.areas?.length || 0} areas</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {canEdit && <button onClick={() => { setEditing(fw); setShowForm(true); }} className="p-1.5 rounded-lg hover:bg-earth-100"><Edit3 className="w-4 h-4 text-earth-500" /></button>}
                  {canDel && <button onClick={() => setDeleteTarget({ id: fw.id, name: fw.name, type: 'framework' })} className="p-1.5 rounded-lg hover:bg-error-50"><Trash2 className="w-4 h-4 text-error-500" /></button>}
                </div>
              </div>

              {expandedId === fw.id && (
                <div className="border-t border-earth-100 p-4 space-y-3 bg-earth-50/50">
                  {fw.description && <p className="text-sm text-earth-600 mb-2">{fw.description}</p>}
                  {fw.areas?.map((area) => (
                    <div key={area.id} className="bg-white rounded-lg border border-earth-100 p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4 text-brand-500" />
                          <span className="font-medium text-earth-700">{area.name}</span>
                          <span className="text-xs text-earth-400">({area.competencies?.length || 0} competencies)</span>
                        </div>
                        <div className="flex items-center gap-1">
                          {canAdd && <button onClick={() => setShowCompForm(area.id)} className="text-xs text-brand-600 hover:text-brand-700 px-2 py-1 rounded hover:bg-brand-50"><Plus className="w-3 h-3 inline" /> Competency</button>}
                          {canDel && <button onClick={() => setDeleteTarget({ id: area.id, name: area.name, type: 'area' })} className="p-1 rounded hover:bg-error-50"><Trash2 className="w-3 h-3 text-error-500" /></button>}
                        </div>
                      </div>
                      {area.competencies && area.competencies.length > 0 && (
                        <div className="ml-6 space-y-1">
                          {area.competencies.map((comp) => (
                            <div key={comp.id} className="flex items-center justify-between text-sm py-1">
                              <div className="flex items-center gap-2">
                                <span className="text-earth-600">{comp.name}</span>
                                <span className={`badge ${comp.level === 'beginner' ? 'bg-earth-100 text-earth-600' : comp.level === 'intermediate' ? 'bg-info-100 text-info-700' : 'bg-accent-100 text-accent-700'}`}>{comp.level}</span>
                              </div>
                              {canDel && <button onClick={() => setDeleteTarget({ id: comp.id, name: comp.name, type: 'competency' })} className="p-1 rounded hover:bg-error-50 opacity-0 group-hover:opacity-100"><Trash2 className="w-3 h-3 text-error-500" /></button>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {canAdd && (
                    <button onClick={() => setShowAreaForm(fw.id)} className="text-sm text-brand-600 hover:text-brand-700 flex items-center gap-1 px-3 py-2 rounded-lg hover:bg-brand-50">
                      <Plus className="w-4 h-4" /> Add Area
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <FrameworkForm framework={editing} onClose={() => { setShowForm(false); setEditing(null); }} onSaved={() => { setShowForm(false); setEditing(null); load(); }} userId={profile?.id} />
      )}
      {showAreaForm && (
        <AreaForm frameworkId={showAreaForm} onClose={() => setShowAreaForm(null)} onSaved={() => { setShowAreaForm(null); load(); }} userId={profile?.id} />
      )}
      {showCompForm && (
        <CompetencyForm areaId={showCompForm} onClose={() => setShowCompForm(null)} onSaved={() => { setShowCompForm(null); load(); }} userId={profile?.id} />
      )}
      {deleteTarget && (
        <Modal open onClose={() => setDeleteTarget(null)} title="Confirm Delete" size="sm">
          <p className="text-earth-600">Delete <span className="font-semibold text-earth-800">{deleteTarget.name}</span>? This will also delete all nested items.</p>
          <div className="flex justify-end gap-3 mt-6">
            <button onClick={() => setDeleteTarget(null)} className="btn-secondary">Cancel</button>
            <button onClick={handleDelete} className="btn-danger">Delete</button>
          </div>
        </Modal>
      )}
      </>)}

      {/* Student Submissions Tab */}
      {activeTab === 'submissions' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <select value={compFilter} onChange={(e) => setCompFilter(e.target.value)} className="input sm:w-56">
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          {studentComps.length === 0 ? (
            <div className="card"><EmptyState icon={<ClipboardList className="w-8 h-8" />} title="No competency submissions" message="Students have not submitted any competency assessments yet." /></div>
          ) : (
            <div className="space-y-3">
              {studentComps.filter((sc) => compFilter === 'all' || (sc.submission_status || 'pending') === compFilter).map((sc) => {
                const status = (sc.submission_status || 'pending') as string;
                const StatusIcon = status === 'approved' ? CheckCircle2 : status === 'rejected' ? XCircle : Clock;
                const statusClass = status === 'approved' ? 'bg-success-100 text-success-700' : status === 'rejected' ? 'bg-error-100 text-error-700' : 'bg-warning-100 text-warning-700';
                return (
                  <div key={sc.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className="p-2.5 bg-brand-50 rounded-lg shrink-0"><Target className="w-5 h-5 text-brand-600" /></div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-earth-800 truncate">{sc.competency?.name || 'Unknown Competency'}</p>
                          <div className="flex items-center gap-3 mt-1 text-sm text-earth-500">
                            <span className="flex items-center gap-1"><User className="w-3.5 h-3.5" /> {sc.beneficiary ? `${sc.beneficiary.first_name} ${sc.beneficiary.last_name}` : 'Unknown'}</span>
                            <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {new Date(sc.created_at).toLocaleDateString()}</span>
                            {sc.competency?.level && <span className={`badge ${sc.competency.level === 'beginner' ? 'bg-earth-100 text-earth-600' : sc.competency.level === 'intermediate' ? 'bg-info-100 text-info-700' : 'bg-accent-100 text-accent-700'}`}>{sc.competency.level}</span>}
                          </div>
                          {sc.review_notes && <p className="text-xs text-earth-500 mt-1 italic">Review: {sc.review_notes}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`badge ${statusClass} flex items-center gap-1`}><StatusIcon className="w-3 h-3" /> {status}</span>
                        <button onClick={() => setViewingComp(sc)} className="p-1.5 rounded-lg hover:bg-earth-100" title="View Details"><ClipboardList className="w-4 h-4 text-earth-500" /></button>
                        {canReview && status === 'pending' && (
                          <button onClick={() => setReviewingComp(sc)} className="btn-primary text-xs px-3 py-1.5">Review</button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {reviewingComp && (
        <CompReviewModal sc={reviewingComp} onClose={() => setReviewingComp(null)} onReview={handleCompReview} />
      )}
      {viewingComp && (
        <CompViewModal sc={viewingComp} canReview={canReview} onClose={() => setViewingComp(null)} onReview={() => { setViewingComp(null); setReviewingComp(viewingComp); }} />
      )}
    </div>
  );
}

function CompReviewModal({ sc, onClose, onReview }: { sc: StudentCompetency; onClose: () => void; onReview: (sc: StudentCompetency, status: string, notes: string) => void }) {
  const [notes, setNotes] = useState(sc.review_notes || '');
  const [saving, setSaving] = useState(false);
  const handleAction = async (status: string) => { setSaving(true); await onReview(sc, status, notes); setSaving(false); };
  return (
    <Modal open onClose={onClose} title={`Review — ${sc.competency?.name || 'Competency'}`} size="md">
      <div className="space-y-4">
        <div className="p-3 bg-earth-50 rounded-lg">
          <p className="text-sm font-medium text-earth-700">{sc.beneficiary ? `${sc.beneficiary.first_name} ${sc.beneficiary.last_name}` : 'Unknown Student'}</p>
          {sc.competency?.description && <p className="text-sm text-earth-600 mt-1">{sc.competency.description}</p>}
        </div>
        <div>
          <label className="label">Review Notes / Feedback</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="input" rows={4} placeholder="Provide feedback to the student..." />
        </div>
        <div className="flex justify-end gap-3 pt-2 border-t border-earth-100">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={() => handleAction('rejected')} disabled={saving} className="btn-danger"><XCircle className="w-4 h-4" /> Reject</button>
          <button onClick={() => handleAction('approved')} disabled={saving} className="btn-primary"><CheckCircle2 className="w-4 h-4" /> Approve</button>
        </div>
      </div>
    </Modal>
  );
}

function CompViewModal({ sc, canReview, onClose, onReview }: { sc: StudentCompetency; canReview: boolean; onClose: () => void; onReview: () => void }) {
  const status = (sc.submission_status || 'pending') as string;
  const StatusIcon = status === 'approved' ? CheckCircle2 : status === 'rejected' ? XCircle : Clock;
  const statusClass = status === 'approved' ? 'bg-success-100 text-success-700' : status === 'rejected' ? 'bg-error-100 text-error-700' : 'bg-warning-100 text-warning-700';
  return (
    <Modal open onClose={onClose} title={sc.competency?.name || 'Competency'} size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-earth-50 rounded-lg"><p className="text-xs text-earth-500">Student</p><p className="text-sm font-medium text-earth-700">{sc.beneficiary ? `${sc.beneficiary.first_name} ${sc.beneficiary.last_name}` : 'Unknown'}</p></div>
          <div className="p-3 bg-earth-50 rounded-lg"><p className="text-xs text-earth-500">Level</p><p className="text-sm font-medium text-earth-700">{sc.competency?.level || '-'}</p></div>
          <div className="p-3 bg-earth-50 rounded-lg"><p className="text-xs text-earth-500">Submitted</p><p className="text-sm font-medium text-earth-700">{new Date(sc.created_at).toLocaleString()}</p></div>
          <div className="p-3 bg-earth-50 rounded-lg"><p className="text-xs text-earth-500">Status</p><span className={`badge ${statusClass} flex items-center gap-1 w-fit`}><StatusIcon className="w-3 h-3" /> {status}</span></div>
        </div>
        {sc.competency?.description && <div className="p-3 bg-earth-50 rounded-lg"><p className="text-sm font-medium text-earth-700 mb-1">Description</p><p className="text-sm text-earth-600">{sc.competency.description}</p></div>}
        {sc.review_notes && <div className="p-3 bg-accent-50 rounded-lg"><p className="text-sm font-medium text-earth-700 mb-1">Review Notes</p><p className="text-sm text-earth-600">{sc.review_notes}</p></div>}
        <div className="border-t border-earth-100 pt-4"><FileAttachments entityType="submission_competency" entityId={sc.id} /></div>
        {canReview && status === 'pending' && (
          <div className="flex justify-end pt-2 border-t border-earth-100">
            <button onClick={onReview} className="btn-primary"><ClipboardList className="w-4 h-4" /> Review Submission</button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function FrameworkForm({ framework, onClose, onSaved, userId }: { framework: CompetencyFramework | null; onClose: () => void; onSaved: () => void; userId?: string }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: framework?.name || '', description: framework?.description || '', track: framework?.track || 'software_development', status: framework?.status || 'active' });
  const isEditing = !!framework;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = { name: form.name, description: form.description || null, track: form.track, status: form.status };
    const result = isEditing
      ? await supabase.from('competency_frameworks').update(payload).eq('id', framework!.id)
      : await supabase.from('competency_frameworks').insert(payload);
    if (result.error) { setError(result.error.message); setSaving(false); }
    else { await logAction({ userId, action: isEditing ? 'update' : 'create', entityType: 'competency_frameworks', entityId: framework?.id, details: { name: form.name } }); onSaved(); }
  };

  return (
    <Modal open onClose={onClose} title={isEditing ? 'Edit Framework' : 'New Competency Framework'} size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Framework Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" /></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div>
          <label className="label">Track *</label>
          <select value={form.track} onChange={(e) => setForm({ ...form, track: e.target.value as LearningTrack })} className="input">
            {Object.entries(TRACK_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div><label className="label">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input"><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create'}</button></div>
      </form>
    </Modal>
  );
}

function AreaForm({ frameworkId, onClose, onSaved, userId }: { frameworkId: string; onClose: () => void; onSaved: () => void; userId?: string }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', description: '', display_order: '0' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error: err } = await supabase.from('competency_areas').insert({ framework_id: frameworkId, name: form.name, description: form.description || null, display_order: parseInt(form.display_order) || 0 });
    if (err) { setError(err.message); setSaving(false); }
    else { await logAction({ userId, action: 'create', entityType: 'competency_areas', details: { name: form.name } }); onSaved(); }
  };

  return (
    <Modal open onClose={onClose} title="New Competency Area" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Area Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" /></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div><label className="label">Display Order</label><input type="number" value={form.display_order} onChange={(e) => setForm({ ...form, display_order: e.target.value })} className="input" /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Create'}</button></div>
      </form>
    </Modal>
  );
}

function CompetencyForm({ areaId, onClose, onSaved, userId }: { areaId: string; onClose: () => void; onSaved: () => void; userId?: string }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', description: '', level: 'beginner', criteria: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error: err } = await supabase.from('competencies').insert({ area_id: areaId, name: form.name, description: form.description || null, level: form.level, criteria: form.criteria || null });
    if (err) { setError(err.message); setSaving(false); }
    else { await logAction({ userId, action: 'create', entityType: 'competencies', details: { name: form.name } }); onSaved(); }
  };

  return (
    <Modal open onClose={onClose} title="New Competency" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Competency Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" /></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div><label className="label">Level</label><select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className="input"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></div>
        <div><label className="label">Assessment Criteria</label><textarea value={form.criteria} onChange={(e) => setForm({ ...form, criteria: e.target.value })} className="input" rows={3} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Create'}</button></div>
      </form>
    </Modal>
  );
}
