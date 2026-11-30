import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { FileAttachments } from '../components/FileAttachments';
import { logAction } from '../lib/audit';
import { downloadCSV } from '../lib/export';
import { useTracking } from '../lib/tracking';
import {
  ClipboardList, CheckCircle2, XCircle, Clock, Download, Search,
  FileText, FolderKanban, BookOpen, Lightbulb, Target, Paperclip,
  User, Calendar, AlertCircle, RefreshCw, Printer, Briefcase,
} from 'lucide-react';
import type { Beneficiary, Profile } from '../types';

type SubmissionType = 'reflection' | 'project' | 'competency' | 'evidence' | 'innovation' | 'staff_report' | 'org_report';
type SubmissionStatus = 'pending' | 'approved' | 'rejected' | 'changes_requested' | 'draft' | 'submitted' | 'under_review' | 'archived';

interface Submission {
  id: string;
  type: SubmissionType;
  title: string;
  description: string;
  status: SubmissionStatus;
  submitter_name: string;
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  raw: Record<string, unknown>;
}

const TYPE_ICONS: Record<SubmissionType, typeof FileText> = {
  reflection: BookOpen,
  project: FolderKanban,
  competency: Target,
  evidence: Paperclip,
  innovation: Lightbulb,
  staff_report: FileText,
  org_report: Briefcase,
};

const TYPE_LABELS: Record<SubmissionType, string> = {
  reflection: 'Daily Reflection',
  project: 'Student Project',
  competency: 'Competency',
  evidence: 'Evidence',
  innovation: 'Innovation',
  staff_report: 'Staff Report',
  org_report: 'Organizational Report',
};

const STATUS_STYLES: Record<string, { label: string; class: string; icon: typeof Clock }> = {
  pending: { label: 'Pending', class: 'bg-warning-100 text-warning-700', icon: Clock },
  draft: { label: 'Draft', class: 'bg-earth-100 text-earth-600', icon: FileText },
  submitted: { label: 'Submitted', class: 'bg-info-100 text-info-700', icon: Clock },
  under_review: { label: 'Under Review', class: 'bg-info-100 text-info-700', icon: AlertCircle },
  approved: { label: 'Approved', class: 'bg-success-100 text-success-700', icon: CheckCircle2 },
  rejected: { label: 'Rejected', class: 'bg-error-100 text-error-700', icon: XCircle },
  changes_requested: { label: 'Changes Requested', class: 'bg-accent-100 text-accent-700', icon: AlertCircle },
  archived: { label: 'Archived', class: 'bg-earth-100 text-earth-500', icon: ClipboardList },
};

const CAN_REVIEW_ROLES = ['super_admin', 'executive', 'admin_manager', 'program_manager', 'field_officer', 'mentor', 'community_manager', 'director_programs', 'operations_manager', 'me_officer'];

function normalizeStatus(raw: string | undefined): SubmissionStatus {
  if (!raw) return 'pending';
  const r = raw.toLowerCase();
  if (['approved', 'rejected', 'pending', 'draft', 'submitted', 'under_review', 'archived', 'changes_requested'].includes(r)) return r as SubmissionStatus;
  if (r === 'reviewed') return 'approved';
  if (r === 'in_progress') return 'submitted';
  return 'pending';
}

export function SubmissionsPage() {
  const { profile } = useAuth();
  const { trackClick } = useTracking();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<SubmissionType | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [reviewing, setReviewing] = useState<Submission | null>(null);
  const [viewing, setViewing] = useState<Submission | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const canReview = profile ? CAN_REVIEW_ROLES.includes(profile.role) : false;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: bens } = await supabase.from('beneficiaries').select('*').order('first_name');
      const { data: profs } = await supabase.from('profiles').select('id, full_name').order('full_name');
      const nameMap = new Map<string, string>();
      (bens || []).forEach((b: Beneficiary) => nameMap.set(b.id, `${b.first_name} ${b.last_name}`));
      (profs || []).forEach((p: { id: string; full_name: string }) => nameMap.set(p.id, p.full_name));

      const [reflections, projects, competencies, evidence, innovations, staffReports, orgReports] = await Promise.all([
        supabase.from('daily_reflections').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('student_projects').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('student_competencies').select('*, competency:competencies(*)').order('created_at', { ascending: false }).limit(200),
        supabase.from('evidence_library').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('innovation_ideas').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('staff_reports').select('*, assignment:staff_assignments(title), submitter:profiles!staff_reports_submitted_by_fkey(full_name)').order('created_at', { ascending: false }).limit(200),
        supabase.from('reports').select('*, author:profiles!submitted_by(full_name)').order('created_at', { ascending: false }).limit(200),
      ]);

      const all: Submission[] = [];

      (reflections.data || []).forEach((r: Record<string, unknown>) => {
        all.push({
          id: r.id as string, type: 'reflection', title: `Reflection — ${r.reflection_date || ''}`, description: (r.learned_today as string) || '',
          status: normalizeStatus(r.status as string), submitter_name: nameMap.get(r.beneficiary_id as string) || 'Unknown',
          submitted_at: r.created_at as string, reviewed_by: (r.trainer_id as string) || null,
          reviewed_at: (r.feedback_at as string) || null, review_notes: (r.trainer_feedback as string) || null, raw: r,
        });
      });

      (projects.data || []).forEach((p: Record<string, unknown>) => {
        all.push({
          id: p.id as string, type: 'project', title: (p.title as string) || 'Untitled Project', description: (p.description as string) || '',
          status: normalizeStatus(p.submission_status as string), submitter_name: nameMap.get(p.beneficiary_id as string) || 'Unknown',
          submitted_at: p.created_at as string, reviewed_by: (p.reviewed_by as string) || null,
          reviewed_at: (p.reviewed_at as string) || null, review_notes: (p.review_notes as string) || null, raw: p,
        });
      });

      (competencies.data || []).forEach((c: Record<string, unknown>) => {
        const comp = c.competency as Record<string, unknown> | null;
        all.push({
          id: c.id as string, type: 'competency', title: comp?.name as string || 'Competency', description: comp?.description as string || '',
          status: normalizeStatus(c.submission_status as string), submitter_name: nameMap.get(c.beneficiary_id as string) || 'Unknown',
          submitted_at: c.created_at as string, reviewed_by: (c.reviewed_by as string) || null,
          reviewed_at: (c.reviewed_at as string) || null, review_notes: (c.review_notes as string) || null, raw: c,
        });
      });

      (evidence.data || []).forEach((e: Record<string, unknown>) => {
        all.push({
          id: e.id as string, type: 'evidence', title: (e.file_name as string) || 'Evidence', description: (e.description as string) || '',
          status: 'pending', submitter_name: nameMap.get(e.beneficiary_id as string) || 'Unknown',
          submitted_at: e.created_at as string, reviewed_by: null, reviewed_at: null, review_notes: null, raw: e,
        });
      });

      (innovations.data || []).forEach((i: Record<string, unknown>) => {
        all.push({
          id: i.id as string, type: 'innovation', title: (i.title as string) || 'Innovation', description: (i.description as string) || '',
          status: 'pending', submitter_name: nameMap.get(i.beneficiary_id as string) || 'Unknown',
          submitted_at: i.created_at as string, reviewed_by: null, reviewed_at: null, review_notes: null, raw: i,
        });
      });

      (staffReports.data || []).forEach((r: Record<string, unknown>) => {
        const assignment = r.assignment as Record<string, unknown> | null;
        const submitter = r.submitter as Record<string, unknown> | null;
        all.push({
          id: r.id as string, type: 'staff_report', title: assignment?.title as string || 'Staff Report', description: (r.report_content as string) || '',
          status: normalizeStatus(r.status as string), submitter_name: submitter?.full_name as string || 'Unknown Staff',
          submitted_at: r.created_at as string, reviewed_by: (r.reviewed_by as string) || null,
          reviewed_at: (r.reviewed_at as string) || null, review_notes: (r.manager_feedback as string) || null, raw: r,
        });
      });

      (orgReports.data || []).forEach((r: Record<string, unknown>) => {
        const author = r.author as Record<string, unknown> | null;
        all.push({
          id: r.id as string, type: 'org_report', title: (r.title as string) || 'Report', description: (r.summary as string) || '',
          status: normalizeStatus(r.status as string), submitter_name: author?.full_name as string || 'Unknown',
          submitted_at: r.created_at as string, reviewed_by: (r.reviewed_by as string) || null,
          reviewed_at: (r.reviewed_at as string) || null, review_notes: (r.review_notes as string) || null, raw: r,
        });
      });

      all.sort((a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime());
      setSubmissions(all);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load submissions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const channel = supabase
      .channel('submissions-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_reflections' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_projects' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_competencies' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'evidence_library' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'innovation_ideas' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_reports' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, () => load())
      .subscribe((status) => setRealtimeConnected(status === 'SUBSCRIBED'));

    return () => { supabase.removeChannel(channel); };
  }, [load]);

  const filtered = submissions.filter((s) => {
    if (filterType !== 'all' && s.type !== filterType) return false;
    if (filterStatus !== 'all' && s.status !== filterStatus) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return s.title.toLowerCase().includes(q) || s.submitter_name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
    }
    return true;
  });

  const handleExport = () => {
    trackClick('Export Submissions CSV');
    downloadCSV(
      filtered.map((s) => ({
        type: TYPE_LABELS[s.type],
        title: s.title,
        submitted_by: s.submitter_name,
        status: STATUS_STYLES[s.status]?.label || s.status,
        submitted: new Date(s.submitted_at).toLocaleDateString(),
        reviewed: s.reviewed_at ? new Date(s.reviewed_at).toLocaleDateString() : '',
        review_notes: s.review_notes || '',
      })),
      `submissions-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { key: 'type', label: 'Type' },
        { key: 'title', label: 'Title' },
        { key: 'submitted_by', label: 'Submitted By' },
        { key: 'status', label: 'Status' },
        { key: 'submitted', label: 'Submitted' },
        { key: 'reviewed', label: 'Reviewed' },
        { key: 'review_notes', label: 'Review Notes' },
      ]
    );
  };

  const handleReview = async (submission: Submission, status: SubmissionStatus, notes: string) => {
    const tableMap: Record<SubmissionType, string> = {
      reflection: 'daily_reflections',
      project: 'student_projects',
      competency: 'student_competencies',
      evidence: 'evidence_library',
      innovation: 'innovation_ideas',
      staff_report: 'staff_reports',
      org_report: 'reports',
    };
    const table = tableMap[submission.type];
    const updatePayload: Record<string, unknown> = {
      reviewed_by: profile?.id,
      reviewed_at: new Date().toISOString(),
      review_notes: notes || null,
    };

    if (submission.type === 'reflection') {
      updatePayload.trainer_id = profile?.id;
      updatePayload.feedback_at = new Date().toISOString();
      updatePayload.trainer_feedback = notes || null;
      updatePayload.status = status === 'approved' ? 'reviewed' : 'submitted';
    } else if (submission.type === 'project' || submission.type === 'competency') {
      updatePayload.submission_status = status;
    } else if (submission.type === 'staff_report') {
      updatePayload.status = status;
      updatePayload.manager_feedback = notes || null;
    } else if (submission.type === 'org_report') {
      updatePayload.status = status;
      updatePayload.review_notes = notes || null;
    }

    await supabase.from(table).update(updatePayload).eq('id', submission.id);
    await logAction({ userId: profile?.id, action: 'update', entityType: table, entityId: submission.id, details: { review_status: status, notes } });
    setReviewing(null);
    load();
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const pendingCount = submissions.filter((s) => s.status === 'pending' || s.status === 'submitted' || s.status === 'under_review').length;
  const approvedCount = submissions.filter((s) => s.status === 'approved').length;
  const rejectedCount = submissions.filter((s) => s.status === 'rejected').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Submissions Tracker</h1>
          <p className="text-earth-500 text-sm mt-0.5 flex items-center gap-2">
            All submissions — student, staff, and organizational — review, approve, reject, and download
            {realtimeConnected && <span className="flex items-center gap-1 text-success-600"><span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success-400 opacity-75" /><span className="relative inline-flex rounded-full h-2 w-2 bg-success-500" /></span> Live</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { trackClick('Refresh Submissions'); load(); }} className="btn-secondary"><RefreshCw className="w-4 h-4" /> Refresh</button>
          <button onClick={handleExport} className="btn-secondary"><Download className="w-4 h-4" /> Export CSV</button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-brand-50 rounded-lg"><ClipboardList className="w-5 h-5 text-brand-600" /></div><div><p className="text-sm text-earth-500">Total</p><p className="text-xl font-bold text-earth-800">{submissions.length}</p></div></div>
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-warning-50 rounded-lg"><Clock className="w-5 h-5 text-warning-600" /></div><div><p className="text-sm text-earth-500">Pending Review</p><p className="text-xl font-bold text-earth-800">{pendingCount}</p></div></div>
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-success-50 rounded-lg"><CheckCircle2 className="w-5 h-5 text-success-600" /></div><div><p className="text-sm text-earth-500">Approved</p><p className="text-xl font-bold text-earth-800">{approvedCount}</p></div></div>
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-error-50 rounded-lg"><XCircle className="w-5 h-5 text-error-600" /></div><div><p className="text-sm text-earth-500">Rejected</p><p className="text-xl font-bold text-earth-800">{rejectedCount}</p></div></div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
          <input type="text" placeholder="Search submissions..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
        </div>
        <select value={filterType} onChange={(e) => setFilterType(e.target.value as SubmissionType | 'all')} className="input sm:w-52">
          <option value="all">All Types</option>
          <option value="reflection">Reflections</option>
          <option value="project">Projects</option>
          <option value="competency">Competencies</option>
          <option value="evidence">Evidence</option>
          <option value="innovation">Innovations</option>
          <option value="staff_report">Staff Reports</option>
          <option value="org_report">Org Reports</option>
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="input sm:w-48">
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card"><EmptyState icon={<ClipboardList className="w-8 h-8" />} title="No submissions found" message="Try adjusting your filters or search." /></div>
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => {
            const Icon = TYPE_ICONS[s.type];
            const statusInfo = STATUS_STYLES[s.status] || STATUS_STYLES.pending;
            const StatusIcon = statusInfo.icon;
            const isReviewable = canReview && (s.status === 'pending' || s.status === 'submitted' || s.status === 'under_review');
            return (
              <div key={`${s.type}-${s.id}`} className="card p-4 hover:shadow-md transition-all">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="p-2.5 bg-brand-50 rounded-lg shrink-0"><Icon className="w-5 h-5 text-brand-600" /></div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-earth-800 truncate">{s.title}</p>
                      <div className="flex items-center gap-3 mt-1 text-sm text-earth-500">
                        <span className="flex items-center gap-1"><User className="w-3.5 h-3.5" /> {s.submitter_name}</span>
                        <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {new Date(s.submitted_at).toLocaleDateString()}</span>
                        <span className="text-earth-400">{TYPE_LABELS[s.type]}</span>
                      </div>
                      {s.description && <p className="text-sm text-earth-600 mt-1 line-clamp-2">{s.description}</p>}
                      {s.review_notes && <p className="text-xs text-earth-500 mt-1 italic">Review: {s.review_notes}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`badge ${statusInfo.class} flex items-center gap-1`}><StatusIcon className="w-3 h-3" /> {statusInfo.label}</span>
                    <button onClick={() => { trackClick(`View ${s.type}`); setViewing(s); }} className="p-1.5 rounded-lg hover:bg-earth-100" title="View Details"><FileText className="w-4 h-4 text-earth-500" /></button>
                    {isReviewable && (
                      <button onClick={() => { trackClick(`Review ${s.type}`); setReviewing(s); }} className="btn-primary text-xs px-3 py-1.5">Review</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {reviewing && (
        <ReviewModal submission={reviewing} onClose={() => setReviewing(null)} onReview={handleReview} />
      )}
      {viewing && (
        <ViewModal submission={viewing} canReview={canReview} onClose={() => setViewing(null)} onReview={() => { setViewing(null); setReviewing(viewing); }} />
      )}
    </div>
  );
}

function ReviewModal({ submission, onClose, onReview }: {
  submission: Submission;
  onClose: () => void;
  onReview: (s: Submission, status: SubmissionStatus, notes: string) => void;
}) {
  const [notes, setNotes] = useState(submission.review_notes || '');
  const [saving, setSaving] = useState(false);

  const handleAction = async (status: SubmissionStatus) => {
    setSaving(true);
    await onReview(submission, status, notes);
    setSaving(false);
  };

  return (
    <Modal open onClose={onClose} title={`Review — ${submission.title}`} size="md">
      <div className="space-y-4">
        <div className="p-3 bg-earth-50 rounded-lg">
          <p className="text-sm font-medium text-earth-700">{submission.submitter_name}</p>
          <p className="text-sm text-earth-600 mt-1">{submission.description || 'No description provided.'}</p>
        </div>
        <div>
          <label className="label">Review Notes / Feedback</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="input" rows={4} placeholder="Provide feedback..." />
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

function ViewModal({ submission, canReview, onClose, onReview }: {
  submission: Submission;
  canReview: boolean;
  onClose: () => void;
  onReview: () => void;
}) {
  const entries = Object.entries(submission.raw).filter(([, v]) => v !== null && v !== undefined && v !== '');
  const statusInfo = STATUS_STYLES[submission.status] || STATUS_STYLES.pending;
  const isReviewable = canReview && (submission.status === 'pending' || submission.status === 'submitted' || submission.status === 'under_review');

  const handlePrint = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const rows = entries.filter(([k]) => !['id', 'beneficiary_id', 'created_at', 'updated_at'].includes(k))
      .map(([k, v]) => `<tr><td style="font-weight:bold;padding:4px 12px 4px 0;vertical-align:top;color:#666;">${k.replace(/_/g, ' ')}</td><td style="padding:4px 0;">${typeof v === 'object' ? JSON.stringify(v) : String(v)}</td></tr>`).join('');
    win.document.write(`<html><head><title>${submission.title}</title><style>body{font-family:Georgia,serif;max-width:800px;margin:40px auto;padding:20px;color:#1a1a1a;line-height:1.6;}h1{font-size:24px;margin-bottom:4px;}.meta{color:#666;font-size:13px;margin-bottom:20px;padding-bottom:10px;border-bottom:1px solid #ddd;}table{width:100%;border-collapse:collapse;font-size:14px;}.badge{display:inline-block;padding:2px 10px;border-radius:4px;font-size:12px;font-weight:bold;background:#e0f2fe;color:#0369a1;}</style></head><body><h1>${submission.title}</h1><div class="meta"><span class="badge">${TYPE_LABELS[submission.type]}</span> Status: ${statusInfo.label}<br/>Submitted by: ${submission.submitter_name}<br/>Date: ${new Date(submission.submitted_at).toLocaleString()}${submission.reviewed_at ? '<br/>Reviewed: ' + new Date(submission.reviewed_at).toLocaleDateString() : ''}</div><table>${rows}</table>${submission.review_notes ? '<h3>Review Notes</h3><p>' + submission.review_notes + '</p>' : ''}</body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 500);
  };

  return (
    <Modal open onClose={onClose} title={submission.title} size="lg">
      <div className="space-y-4">
        <div className="flex items-center justify-end gap-2">
          <button onClick={handlePrint} className="btn-secondary text-sm"><Printer className="w-4 h-4" /> Print</button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-earth-50 rounded-lg"><p className="text-xs text-earth-500">Submitted By</p><p className="text-sm font-medium text-earth-700">{submission.submitter_name}</p></div>
          <div className="p-3 bg-earth-50 rounded-lg"><p className="text-xs text-earth-500">Type</p><p className="text-sm font-medium text-earth-700">{TYPE_LABELS[submission.type]}</p></div>
          <div className="p-3 bg-earth-50 rounded-lg"><p className="text-xs text-earth-500">Submitted</p><p className="text-sm font-medium text-earth-700">{new Date(submission.submitted_at).toLocaleString()}</p></div>
          <div className="p-3 bg-earth-50 rounded-lg"><p className="text-xs text-earth-500">Status</p><span className={`badge ${statusInfo.class}`}>{statusInfo.label}</span></div>
        </div>

        {entries.length > 0 && (
          <div className="border border-earth-100 rounded-lg overflow-hidden">
            <div className="bg-earth-50 px-3 py-2 text-sm font-medium text-earth-700">Submission Details</div>
            <div className="divide-y divide-earth-100 max-h-[40vh] overflow-y-auto">
              {entries.filter(([k]) => !['id', 'beneficiary_id', 'created_at', 'updated_at'].includes(k)).slice(0, 15).map(([key, value]) => (
                <div key={key} className="px-3 py-2 flex gap-3">
                  <span className="text-xs text-earth-400 w-40 shrink-0 capitalize">{key.replace(/_/g, ' ')}</span>
                  <span className="text-sm text-earth-700 flex-1 break-words">{typeof value === 'object' ? JSON.stringify(value) : String(value)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-earth-100 pt-4">
          <FileAttachments entityType={`submission_${submission.type}`} entityId={submission.id} />
        </div>

        {submission.review_notes && (
          <div className="p-3 bg-accent-50 rounded-lg">
            <p className="text-sm font-medium text-earth-700 mb-1">Review Notes</p>
            <p className="text-sm text-earth-600">{submission.review_notes}</p>
          </div>
        )}

        {isReviewable && (
          <div className="flex justify-end pt-2 border-t border-earth-100">
            <button onClick={onReview} className="btn-primary"><ClipboardList className="w-4 h-4" /> Review Submission</button>
          </div>
        )}
      </div>
    </Modal>
  );
}
