import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { StatCard } from '../components/StatCard';
import {
  Plus, FileText, Search, Clock, CheckCircle, AlertCircle,
  Calendar, User, Building2, ChevronRight, Send,
  Eye, ThumbsUp, ThumbsDown, Archive, Download, Printer,
} from 'lucide-react';
import { FileAttachments } from '../components/FileAttachments';
import type { Report, ReportType, ReportStatus, Program, PriorityLevel } from '../types';
import { REPORT_TYPE_LABELS } from '../types';

const REPORT_TYPES: ReportType[] = ['beneficiary', 'program', 'financial', 'donor', 'impact', 'incident', 'monthly', 'quarterly', 'annual', 'other'];
const REPORT_STATUSES: ReportStatus[] = ['draft', 'submitted', 'under_review', 'approved', 'rejected', 'archived'];

const STATUS_ICONS: Record<string, React.ReactNode> = {
  draft: <FileText className="w-4 h-4" />,
  submitted: <Send className="w-4 h-4" />,
  under_review: <Eye className="w-4 h-4" />,
  approved: <CheckCircle className="w-4 h-4" />,
  rejected: <AlertCircle className="w-4 h-4" />,
  archived: <Archive className="w-4 h-4" />,
};

export function ReportsPage() {
  const { profile } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    let query = supabase
      .from('reports')
      .select('*, author:profiles!submitted_by(*), reviewer:profiles!reviewed_by(*), program:programs(*)')
      .order('created_at', { ascending: false });

    if (statusFilter !== 'all') query = query.eq('status', statusFilter);
    if (typeFilter !== 'all') query = query.eq('report_type', typeFilter);
    if (search.trim()) {
      query = query.or(`title.ilike.%${search}%,summary.ilike.%${search}%`);
    }

    const { data, error: qError } = await query;
    if (qError) {
      setError(qError.message);
    } else {
      setReports((data || []) as Report[]);
    }
    setLoading(false);
  }, [search, statusFilter, typeFilter]);

  const loadPrograms = useCallback(async () => {
    const { data } = await supabase.from('programs').select('*').order('name');
    setPrograms((data || []) as Program[]);
  }, []);

  useEffect(() => { loadReports(); loadPrograms(); }, [loadReports, loadPrograms]);

  if (loading && reports.length === 0) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadReports} />;

  const isAdmin = profile && (profile.role === 'super_admin' || profile.role === 'executive' || profile.role === 'admin_manager' || profile.role === 'director_programs' || profile.role === 'program_manager' || profile.role === 'operations_manager');
  const draftCount = reports.filter((r) => r.status === 'draft').length;
  const submittedCount = reports.filter((r) => r.status === 'submitted' || r.status === 'under_review').length;
  const approvedCount = reports.filter((r) => r.status === 'approved').length;

  const handleRowClick = (r: Report) => {
    setSelectedReport(r);
    setShowDetail(true);
  };

  const handleExportCSV = () => {
    const rows: string[][] = [
      ['Title', 'Type', 'Status', 'Priority', 'Author', 'Program', 'Period Start', 'Period End', 'Due Date', 'Summary', 'Key Findings', 'Recommendations', 'Created At'],
      ...reports.map((r) => [
        r.title, r.report_type, r.status, r.priority || '',
        r.author?.full_name || '', r.program?.name || '',
        r.reporting_period_start || '', r.reporting_period_end || '',
        r.due_date || '', (r.summary || '').slice(0, 200),
        (r.key_findings || '').slice(0, 200), (r.recommendations || '').slice(0, 200),
        new Date(r.created_at).toLocaleDateString(),
      ]),
    ];
    const csv = rows.map((row) => row.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reports_export.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const columns = [
    {
      key: 'title',
      label: 'Report',
      sortable: true,
      sortValue: (r: Report) => r.title,
      render: (r: Report) => (
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 p-2 bg-brand-50 rounded-lg text-brand-600">
            {STATUS_ICONS[r.status]}
          </div>
          <div>
            <p className="font-medium text-earth-800">{r.title}</p>
            <p className="text-xs text-earth-500">{REPORT_TYPE_LABELS[r.report_type]}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      render: (r: Report) => <PriorityBadge level={r.priority as any} />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (r: Report) => <StatusBadge status={r.status} />,
    },
    {
      key: 'author',
      label: 'Submitted By',
      render: (r: Report) => r.author?.full_name || '—',
    },
    {
      key: 'due_date',
      label: 'Due Date',
      sortable: true,
      sortValue: (r: Report) => r.due_date || '',
      render: (r: Report) => r.due_date || '—',
    },
    {
      key: 'action',
      label: '',
      render: () => <ChevronRight className="w-4 h-4 text-earth-400" />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Reports</h1>
          <p className="text-earth-500 text-sm mt-0.5">Submit and review reports for decision-making</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExportCSV} className="btn-secondary">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={() => setShowForm(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> New Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Reports" value={reports.length} icon={<FileText className="w-6 h-6" />} color="brand" />
        <StatCard label="Drafts" value={draftCount} icon={<Clock className="w-6 h-6" />} color="info" />
        <StatCard label="Pending Review" value={submittedCount} icon={<AlertCircle className="w-6 h-6" />} color="accent" />
        <StatCard label="Approved" value={approvedCount} icon={<CheckCircle className="w-6 h-6" />} color="brand" />
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
          <input
            type="text"
            placeholder="Search reports..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input md:w-40">
          <option value="all">All Status</option>
          {REPORT_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input md:w-44">
          <option value="all">All Types</option>
          {REPORT_TYPES.map((t) => <option key={t} value={t}>{REPORT_TYPE_LABELS[t]}</option>)}
        </select>
      </div>

      {reports.length === 0 && !loading ? (
        <div className="card">
          <EmptyState
            icon={<FileText className="w-8 h-8" />}
            title="No reports found"
            message="Create a new report to start tracking and reviewing organizational data for decision-making."
          />
        </div>
      ) : (
        <DataTable
          data={reports}
          columns={columns}
          onRowClick={handleRowClick}
          loading={loading}
          emptyMessage="No reports match your filters"
        />
      )}

      {showForm && (
        <ReportFormModal
          programs={programs}
          authorId={profile?.id}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); loadReports(); }}
        />
      )}

      {showDetail && selectedReport && (
        <ReportDetailModal
          report={selectedReport}
          isAdmin={!!isAdmin}
          currentUserId={profile?.id}
          onClose={() => { setShowDetail(false); setSelectedReport(null); }}
          onUpdated={() => { setShowDetail(false); setSelectedReport(null); loadReports(); }}
        />
      )}
    </div>
  );
}

function ReportFormModal({ programs, authorId, onClose, onSaved }: {
  programs: Program[]; authorId?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '', report_type: 'program' as ReportType, priority: 'medium' as PriorityLevel,
    program_id: '', reporting_period_start: '', reporting_period_end: '',
    summary: '', body: '', key_findings: '', recommendations: '', budget_implications: '',
    due_date: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { error: insertError } = await supabase.from('reports').insert({
      title: form.title,
      report_type: form.report_type,
      priority: form.priority,
      program_id: form.program_id || null,
      reporting_period_start: form.reporting_period_start || null,
      reporting_period_end: form.reporting_period_end || null,
      summary: form.summary || null,
      body: form.body || null,
      key_findings: form.key_findings || null,
      recommendations: form.recommendations || null,
      budget_implications: form.budget_implications || null,
      due_date: form.due_date || null,
      submitted_by: authorId,
      status: 'draft',
    });

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
    } else {
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="Create New Report" size="lg">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Report Title *</label>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" placeholder="e.g. Q3 2024 Program Impact Report" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Report Type *</label>
            <select value={form.report_type} onChange={(e) => setForm({ ...form, report_type: e.target.value as ReportType })} className="input">
              {REPORT_TYPES.map((t) => <option key={t} value={t}>{REPORT_TYPE_LABELS[t]}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Priority</label>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as PriorityLevel })} className="input">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Reporting Period Start</label>
            <input type="date" value={form.reporting_period_start} onChange={(e) => setForm({ ...form, reporting_period_start: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Reporting Period End</label>
            <input type="date" value={form.reporting_period_end} onChange={(e) => setForm({ ...form, reporting_period_end: e.target.value })} className="input" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Linked Program</label>
            <select value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })} className="input">
              <option value="">No specific program</option>
              {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Due Date</label>
            <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="input" />
          </div>
        </div>
        <div>
          <label className="label">Executive Summary</label>
          <textarea value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="input" rows={2} placeholder="Brief overview of the report..." />
        </div>
        <div>
          <label className="label">Report Body</label>
          <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="input" rows={5} placeholder="Full report content..." />
        </div>
        <div>
          <label className="label">Key Findings</label>
          <textarea value={form.key_findings} onChange={(e) => setForm({ ...form, key_findings: e.target.value })} className="input" rows={3} placeholder="Key findings, one per line..." />
        </div>
        <div>
          <label className="label">Recommendations</label>
          <textarea value={form.recommendations} onChange={(e) => setForm({ ...form, recommendations: e.target.value })} className="input" rows={3} placeholder="Recommended actions..." />
        </div>
        <div>
          <label className="label">Budget Implications</label>
          <textarea value={form.budget_implications} onChange={(e) => setForm({ ...form, budget_implications: e.target.value })} className="input" rows={2} placeholder="Financial impact notes..." />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Create Report'}</button>
        </div>
      </form>
    </Modal>
  );
}

function ReportDetailModal({ report, isAdmin, currentUserId, onClose, onUpdated }: {
  report: Report; isAdmin: boolean; currentUserId?: string; onClose: () => void; onUpdated: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'details' | 'files' | 'review'>('details');
  const [reviewNotes, setReviewNotes] = useState(report.review_notes || '');
  const [saving, setSaving] = useState(false);
  const [actionError, setError] = useState<string | null>(null);

  const handlePrintReport = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const content = `
      <html><head><title>${report.title}</title>
      <style>
        body{font-family:Georgia,serif;max-width:800px;margin:40px auto;padding:20px;color:#1a1a1a;line-height:1.6;}
        h1{font-size:24px;margin-bottom:4px;}
        .meta{color:#666;font-size:13px;margin-bottom:20px;padding-bottom:10px;border-bottom:1px solid #ddd;}
        h3{font-size:16px;margin-top:24px;margin-bottom:6px;}
        p{margin:4px 0 12px;white-space:pre-wrap;}
        .badge{display:inline-block;padding:2px 10px;border-radius:4px;font-size:12px;font-weight:bold;background:#e0f2fe;color:#0369a1;}
      </style></head><body>
        <h1>${report.title}</h1>
        <div class="meta">
          <span class="badge">${report.report_type.replace(/_/g, ' ')}</span>
          &nbsp;Status: ${report.status.replace(/_/g, ' ')}&nbsp;|&nbsp;Priority: ${report.priority || 'normal'}<br/>
          Author: ${report.author?.full_name || 'Unknown'}<br/>
          Created: ${new Date(report.created_at).toLocaleDateString()}${report.due_date ? '<br/>Due: ' + report.due_date : ''}
          ${report.program ? '<br/>Program: ' + report.program.name : ''}
          ${report.reporting_period_start && report.reporting_period_end ? '<br/>Period: ' + report.reporting_period_start + ' to ' + report.reporting_period_end : ''}
        </div>
        ${report.summary ? '<h3>Executive Summary</h3><p>' + report.summary + '</p>' : ''}
        ${report.body ? '<h3>Report Body</h3><p>' + report.body + '</p>' : ''}
        ${report.key_findings ? '<h3>Key Findings</h3><p>' + report.key_findings + '</p>' : ''}
        ${report.recommendations ? '<h3>Recommendations</h3><p>' + report.recommendations + '</p>' : ''}
        ${report.budget_implications ? '<h3>Budget Implications</h3><p>' + report.budget_implications + '</p>' : ''}
        ${report.review_notes ? '<h3>Review Notes</h3><p>' + report.review_notes + '</p>' : ''}
      </body></html>
    `;
    win.document.write(content);
    win.document.close();
    setTimeout(() => win.print(), 500);
  };

  const isOwner = currentUserId === report.submitted_by;
  const canSubmit = isOwner && report.status === 'draft';
  const canReview = isAdmin && (report.status === 'submitted' || report.status === 'under_review');

  const handleAction = async (action: 'submit' | 'approve' | 'reject' | 'archive') => {
    setSaving(true);
    setError(null);

    const updates: Record<string, unknown> = {};

    if (action === 'submit') {
      updates.status = 'submitted';
      updates.submitted_at = new Date().toISOString();
    } else if (action === 'approve') {
      updates.status = 'approved';
      updates.reviewed_by = currentUserId;
      updates.reviewed_at = new Date().toISOString();
      updates.review_notes = reviewNotes || null;
    } else if (action === 'reject') {
      updates.status = 'rejected';
      updates.reviewed_by = currentUserId;
      updates.reviewed_at = new Date().toISOString();
      updates.review_notes = reviewNotes || null;
    } else if (action === 'archive') {
      updates.status = 'archived';
    }

    const { error: updateError } = await supabase.from('reports').update(updates).eq('id', report.id);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
    } else {
      onUpdated();
    }
  };

  return (
    <Modal open onClose={onClose} title={report.title} size="xl">
      {actionError && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{actionError}</div>}

      {/* Status header */}
      <div className="flex items-center gap-3 mb-4 pb-4 border-b border-earth-100">
        <div className="flex items-center gap-2">
          <StatusBadge status={report.status} />
          <PriorityBadge level={report.priority} />
        </div>
        <span className="text-xs text-earth-500 ml-auto">{REPORT_TYPE_LABELS[report.report_type]}</span>
      </div>

      {/* Action bar */}
      <div className="flex items-center justify-end gap-2 mb-4 pb-4 border-b border-earth-100">
        <button onClick={handlePrintReport} className="btn-secondary text-sm">
          <Printer className="w-4 h-4" /> Print Report
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 border-b border-earth-100">
        {(['details', 'files', 'review'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium capitalize transition-colors ${
              activeTab === tab ? 'text-brand-700 border-b-2 border-brand-600' : 'text-earth-500 hover:text-earth-700'
            }`}
          >
            {tab === 'review' ? 'Review & Actions' : tab === 'files' ? 'Files & Attachments' : 'Report Details'}
          </button>
        ))}
      </div>

      {activeTab === 'files' ? (
        <FileAttachments entityType="report" entityId={report.id} />
      ) : activeTab === 'details' ? (
        <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-2">
          {/* Meta info */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex items-center gap-2 text-earth-600">
              <User className="w-4 h-4 text-earth-400" />
              <span>By <strong>{report.author?.full_name || 'Unknown'}</strong></span>
            </div>
            <div className="flex items-center gap-2 text-earth-600">
              <Calendar className="w-4 h-4 text-earth-400" />
              <span>Created {new Date(report.created_at).toLocaleDateString()}</span>
            </div>
            {report.program && (
              <div className="flex items-center gap-2 text-earth-600">
                <Building2 className="w-4 h-4 text-earth-400" />
                <span>{report.program.name}</span>
              </div>
            )}
            {report.due_date && (
              <div className="flex items-center gap-2 text-earth-600">
                <Clock className="w-4 h-4 text-earth-400" />
                <span>Due: {report.due_date}</span>
              </div>
            )}
          </div>

          {report.reporting_period_start && report.reporting_period_end && (
            <div className="card p-3 bg-earth-50">
              <p className="text-xs text-earth-500">Reporting Period</p>
              <p className="text-sm font-medium text-earth-700">
                {report.reporting_period_start} to {report.reporting_period_end}
              </p>
            </div>
          )}

          {report.summary && (
            <div>
              <p className="text-sm font-semibold text-earth-700 mb-1">Executive Summary</p>
              <p className="text-sm text-earth-600 whitespace-pre-wrap">{report.summary}</p>
            </div>
          )}

          {report.body && (
            <div>
              <p className="text-sm font-semibold text-earth-700 mb-1">Report Body</p>
              <p className="text-sm text-earth-600 whitespace-pre-wrap">{report.body}</p>
            </div>
          )}

          {report.key_findings && (
            <div>
              <p className="text-sm font-semibold text-earth-700 mb-1">Key Findings</p>
              <p className="text-sm text-earth-600 whitespace-pre-wrap">{report.key_findings}</p>
            </div>
          )}

          {report.recommendations && (
            <div>
              <p className="text-sm font-semibold text-earth-700 mb-1">Recommendations</p>
              <p className="text-sm text-earth-600 whitespace-pre-wrap">{report.recommendations}</p>
            </div>
          )}

          {report.budget_implications && (
            <div>
              <p className="text-sm font-semibold text-earth-700 mb-1">Budget Implications</p>
              <p className="text-sm text-earth-600 whitespace-pre-wrap">{report.budget_implications}</p>
            </div>
          )}

          {report.review_notes && (
            <div className="card p-3 bg-brand-50">
              <p className="text-sm font-semibold text-brand-800 mb-1">Review Notes</p>
              <p className="text-sm text-brand-700 whitespace-pre-wrap">{report.review_notes}</p>
              {report.reviewer && (
                <p className="text-xs text-brand-600 mt-2">
                  Reviewed by {report.reviewer.full_name} on {report.reviewed_at ? new Date(report.reviewed_at).toLocaleDateString() : '—'}
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Workflow status */}
          <div className="card p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold text-earth-700">Report Workflow</h4>
              <StatusBadge status={report.status} />
            </div>
            <div className="flex items-center gap-2 text-xs text-earth-500">
              <span className={`px-2 py-1 rounded ${report.status === 'draft' ? 'bg-warning-100 text-warning-700' : 'bg-earth-100'}`}>Draft</span>
              <ChevronRight className="w-3 h-3" />
              <span className={`px-2 py-1 rounded ${report.status === 'submitted' ? 'bg-info-100 text-info-700' : 'bg-earth-100'}`}>Submitted</span>
              <ChevronRight className="w-3 h-3" />
              <span className={`px-2 py-1 rounded ${report.status === 'under_review' ? 'bg-info-100 text-info-700' : 'bg-earth-100'}`}>Under Review</span>
              <ChevronRight className="w-3 h-3" />
              <span className={`px-2 py-1 rounded ${report.status === 'approved' ? 'bg-success-100 text-success-700' : report.status === 'rejected' ? 'bg-error-100 text-error-700' : 'bg-earth-100'}`}>{report.status === 'rejected' ? 'Rejected' : 'Approved'}</span>
            </div>
          </div>

          {/* Review notes */}
          {(canReview || report.review_notes) && (
            <div>
              <label className="label">Review Notes</label>
              <textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                disabled={!canReview}
                className="input"
                rows={3}
                placeholder={canReview ? "Add feedback for the report author..." : "No review notes yet."}
              />
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap gap-3 pt-2">
            {canSubmit && (
              <button onClick={() => handleAction('submit')} disabled={saving} className="btn-primary">
                <Send className="w-4 h-4" /> Submit for Review
              </button>
            )}
            {canReview && (
              <>
                <button onClick={() => handleAction('approve')} disabled={saving} className="btn-primary bg-success-600 hover:bg-success-700">
                  <ThumbsUp className="w-4 h-4" /> Approve
                </button>
                <button onClick={() => handleAction('reject')} disabled={saving} className="btn-danger">
                  <ThumbsDown className="w-4 h-4" /> Reject
                </button>
              </>
            )}
            {isAdmin && report.status !== 'archived' && report.status !== 'draft' && (
              <button onClick={() => handleAction('archive')} disabled={saving} className="btn-secondary">
                <Archive className="w-4 h-4" /> Archive
              </button>
            )}
            {!canSubmit && !canReview && report.status !== 'archived' && (
              <p className="text-sm text-earth-500 italic">No actions available for this report in its current state.</p>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
