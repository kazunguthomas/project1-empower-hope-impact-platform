import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { StatCard } from '../components/StatCard';
import { FileAttachments } from '../components/FileAttachments';
import { downloadCSV } from '../lib/export';
import { useTracking } from '../lib/tracking';
import { ClipboardList, FileText, Plus, Pencil, Check, X, User, Download, Printer } from 'lucide-react';
import type { StaffAssignment, StaffReport, Profile } from '../types';
import { DEPARTMENTS, DEPARTMENT_LABELS, ROLE_LABELS, type Department } from '../types';

const MANAGER_ROLES = ['super_admin', 'executive', 'program_manager', 'community_manager', 'finance_manager', 'admin_manager', 'operations_manager'];

export function StaffPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<'assignments' | 'reports'>('assignments');
  const [assignments, setAssignments] = useState<StaffAssignment[]>([]);
  const [reports, setReports] = useState<StaffReport[]>([]);
  const [staff, setStaff] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffAssignment | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportForAssignment, setReportForAssignment] = useState<StaffAssignment | null>(null);
  const [reviewModal, setReviewModal] = useState<StaffReport | null>(null);

  const isManager = profile && MANAGER_ROLES.includes(profile.role);
  const { trackClick } = useTracking();

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(false);
    try {
      const [assignRes, reportRes, staffRes] = await Promise.all([
        supabase.from('staff_assignments').select('*, assignee:profiles!staff_assignments_assigned_to_fkey(*), assigner:profiles!staff_assignments_assigned_by_fkey(*)').order('created_at', { ascending: false }),
        supabase.from('staff_reports').select('*, assignment:staff_assignments(*), submitter:profiles!staff_reports_submitted_by_fkey(*)').order('created_at', { ascending: false }),
        supabase.from('profiles').select('*').in('role', ['field_officer', 'mentor', 'program_manager', 'community_manager', 'finance_manager', 'admin_manager']).eq('is_active', true).order('full_name'),
      ]);
      if (assignRes.error) throw assignRes.error;
      setAssignments((assignRes.data || []) as unknown as StaffAssignment[]);
      setReports((reportRes.data || []) as unknown as StaffReport[]);
      setStaff((staffRes.data || []) as Profile[]);
    } catch {
      setError(true);
    }
    setLoading(false);
  }, [profile]);

  useEffect(() => { loadData(); }, [loadData]);

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel('staff-reports-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_reports' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_assignments' }, () => loadData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadData]);

  const handleExportReports = () => {
    trackClick('Export Staff Reports CSV');
    downloadCSV(
      reports.map((r) => ({
        assignment: r.assignment?.title || '',
        submitted_by: r.submitter?.full_name || '',
        type: r.report_type,
        status: r.status,
        submitted: new Date(r.created_at).toLocaleDateString(),
        reviewed: r.reviewed_at ? new Date(r.reviewed_at).toLocaleDateString() : '',
        feedback: r.manager_feedback || '',
        content: r.report_content,
      })),
      `staff-reports-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { key: 'assignment', label: 'Assignment' },
        { key: 'submitted_by', label: 'Submitted By' },
        { key: 'type', label: 'Report Type' },
        { key: 'status', label: 'Status' },
        { key: 'submitted', label: 'Submitted' },
        { key: 'reviewed', label: 'Reviewed' },
        { key: 'feedback', label: 'Manager Feedback' },
        { key: 'content', label: 'Report Content' },
      ]
    );
  };

  const [form, setForm] = useState({
    title: '', description: '', department: 'program', assigned_to: '',
    priority: 'medium', due_date: '', status: 'pending',
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ title: '', description: '', department: profile?.department || 'program', assigned_to: '', priority: 'medium', due_date: '', status: 'pending' });
    setModalOpen(true);
  };

  const openEdit = (a: StaffAssignment) => {
    setEditing(a);
    setForm({ title: a.title, description: a.description || '', department: a.department, assigned_to: a.assigned_to, priority: a.priority, due_date: a.due_date || '', status: a.status });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.title || !form.assigned_to || !profile) return;
    const payload = {
      title: form.title, description: form.description || null,
      department: form.department, assigned_to: form.assigned_to,
      assigned_by: profile.id, priority: form.priority,
      status: form.status, due_date: form.due_date || null,
    };
    if (editing) {
      await supabase.from('staff_assignments').update(payload).eq('id', editing.id);
    } else {
      await supabase.from('staff_assignments').insert(payload);
    }
    setModalOpen(false);
    loadData();
  };

  const updateStatus = async (a: StaffAssignment, status: string) => {
    const updates: Record<string, unknown> = { status };
    if (status === 'completed') updates.completed_at = new Date().toISOString();
    await supabase.from('staff_assignments').update(updates).eq('id', a.id);
    loadData();
  };

  const [reportForm, setReportForm] = useState({ report_content: '', report_type: 'daily' });

  const openReport = (a: StaffAssignment) => {
    setReportForAssignment(a);
    setReportForm({ report_content: '', report_type: 'daily' });
    setReportModalOpen(true);
  };

  const submitReport = async () => {
    if (!reportForm.report_content || !reportForAssignment || !profile) return;
    await supabase.from('staff_reports').insert({
      assignment_id: reportForAssignment.id,
      submitted_by: profile.id,
      report_content: reportForm.report_content,
      report_type: reportForm.report_type,
      status: 'submitted',
    });
    setReportModalOpen(false);
    loadData();
  };

  const reviewReport = async (r: StaffReport, status: 'approved' | 'rejected', feedback: string) => {
    if (!profile) return;
    await supabase.from('staff_reports').update({
      status, reviewed_by: profile.id, reviewed_at: new Date().toISOString(), manager_feedback: feedback || null,
    }).eq('id', r.id);
    setReviewModal(null);
    loadData();
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message="Failed to load staff data" onRetry={loadData} />;

  const myAssignments = assignments.filter(a => a.assigned_to === profile?.id);
  const pendingReports = reports.filter(r => r.status === 'submitted');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Staff Management</h1>
          <p className="text-sm text-earth-500 mt-1">Assign duties and review staff reports across all departments</p>
        </div>
        <div className="flex items-center gap-2">
          {isManager && reports.length > 0 && (
            <button onClick={handleExportReports} className="btn-secondary"><Download className="w-4 h-4" /> Export Reports</button>
          )}
          {isManager && (
            <button onClick={openCreate} className="btn-primary"><Plus className="w-4 h-4" /> Assign Duty</button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard label="Total Assignments" value={assignments.length} icon={<ClipboardList className="w-6 h-6" />} color="brand" />
        <StatCard label="My Assignments" value={myAssignments.length} icon={<User className="w-6 h-6" />} color="info" />
        <StatCard label="Pending Reports" value={pendingReports.length} icon={<FileText className="w-6 h-6" />} color="error" />
        <StatCard label="Staff Members" value={staff.length} icon={<User className="w-6 h-6" />} color="accent" />
      </div>

      <div className="flex gap-2 border-b border-earth-100">
        <button onClick={() => setTab('assignments')} className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'assignments' ? 'border-brand-600 text-brand-700' : 'border-transparent text-earth-500 hover:text-earth-700'}`}>Assignments</button>
        <button onClick={() => setTab('reports')} className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'reports' ? 'border-brand-600 text-brand-700' : 'border-transparent text-earth-500 hover:text-earth-700'}`}>Reports {pendingReports.length > 0 && <span className="ml-1 px-1.5 py-0.5 bg-error-100 text-error-700 rounded-full text-xs">{pendingReports.length}</span>}</button>
      </div>

      {tab === 'assignments' ? (
        <DataTable
          data={assignments}
          columns={[
            { key: 'title', label: 'Title', sortable: true, sortValue: (a) => a.title, render: (a) => (
              <div>
                <p className="font-medium text-earth-800">{a.title}</p>
                {a.description && <p className="text-xs text-earth-400 truncate max-w-xs">{a.description}</p>}
              </div>
            ) },
            { key: 'department', label: 'Department', sortable: true, sortValue: (a) => a.department, render: (a) => (
              <span className="badge bg-earth-100 text-earth-700 border-earth-200">{DEPARTMENT_LABELS[a.department as Department] || a.department}</span>
            ) },
            { key: 'assigned_to', label: 'Assigned To', render: (a) => a.assignee?.full_name || '—' },
            { key: 'priority', label: 'Priority', sortable: true, sortValue: (a) => a.priority, render: (a) => {
              const colors: Record<string, string> = { low: 'bg-success-50 text-success-700 border-success-200', medium: 'bg-warning-50 text-warning-700 border-warning-200', high: 'bg-orange-50 text-orange-700 border-orange-200', critical: 'bg-error-50 text-error-700 border-error-200' };
              return <span className={`badge ${colors[a.priority]}`}>{a.priority}</span>;
            } },
            { key: 'due_date', label: 'Due Date', sortable: true, sortValue: (a) => a.due_date || '', render: (a) => a.due_date || '—' },
            { key: 'status', label: 'Status', sortable: true, sortValue: (a) => a.status, render: (a) => <StatusBadge status={a.status} /> },
            { key: 'actions', label: 'Actions', render: (a) => (
              <div className="flex items-center gap-1">
                {a.assigned_to === profile?.id && a.status !== 'completed' && (
                  <>
                    {a.status === 'pending' && <button onClick={() => updateStatus(a, 'in_progress')} className="p-1.5 hover:bg-info-50 rounded text-info-600" title="Start"><Check className="w-4 h-4" /></button>}
                    <button onClick={() => updateStatus(a, 'completed')} className="p-1.5 hover:bg-success-50 rounded text-success-600" title="Complete"><Check className="w-4 h-4" /></button>
                    <button onClick={() => openReport(a)} className="p-1.5 hover:bg-brand-50 rounded text-brand-600" title="Submit Report"><FileText className="w-4 h-4" /></button>
                  </>
                )}
                {isManager && <button onClick={() => openEdit(a)} className="p-1.5 hover:bg-earth-100 rounded text-earth-500"><Pencil className="w-4 h-4" /></button>}
              </div>
            ) },
          ]}
          emptyMessage="No assignments yet"
        />
      ) : reports.length === 0 ? (
          <EmptyState icon={<FileText className="w-12 h-12" />} title="No reports submitted" message="Staff reports will appear here once submitted" />
        ) : (
          <div className="space-y-3">
            {reports.map(r => (
              <div key={r.id} className="card">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="font-medium text-earth-800">{r.assignment?.title || 'Assignment'}</h4>
                    <p className="text-xs text-earth-400">By {r.submitter?.full_name || 'Unknown'} · {r.report_type} report · {new Date(r.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={r.status} />
                    <button onClick={() => setReviewModal(r)} className="p-1.5 rounded-lg hover:bg-earth-100" title="View / Review"><FileText className="w-4 h-4 text-earth-500" /></button>
                  </div>
                </div>
                <p className="text-sm text-earth-600 mb-2 line-clamp-2">{r.report_content}</p>
                {r.manager_feedback && <div className="mt-2 p-2 bg-earth-50 rounded text-xs text-earth-600"><strong>Manager feedback:</strong> {r.manager_feedback}</div>}
                {isManager && r.status === 'submitted' && (
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => setReviewModal(r)} className="btn-primary text-xs px-3 py-1.5">Review Report</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

      {/* Assignment Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Assignment' : 'New Duty Assignment'} size="lg">
        <div className="space-y-4">
          <div><label className="label">Title</label><input className="input" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Duty title" /></div>
          <div><label className="label">Description</label><textarea className="input" rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Describe the duty..." /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Department</label><select className="input" value={form.department} onChange={e => setForm({ ...form, department: e.target.value })}>{DEPARTMENTS.map(d => <option key={d} value={d}>{DEPARTMENT_LABELS[d]}</option>)}</select></div>
            <div><label className="label">Assign To</label><select className="input" value={form.assigned_to} onChange={e => setForm({ ...form, assigned_to: e.target.value })}><option value="">Select staff...</option>{staff.map(s => <option key={s.id} value={s.id}>{s.full_name} ({ROLE_LABELS[s.role]})</option>)}</select></div>
            <div><label className="label">Priority</label><select className="input" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div>
            <div><label className="label">Due Date</label><input type="date" className="input" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} /></div>
          </div>
          {editing && (
            <div><label className="label">Status</label><select className="input" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}><option value="pending">Pending</option><option value="in_progress">In Progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleSave} className="btn-primary">{editing ? 'Update' : 'Create'} Assignment</button>
          </div>
        </div>
      </Modal>

      {/* Report Modal */}
      <Modal open={reportModalOpen} onClose={() => setReportModalOpen(false)} title="Submit Report" size="lg">
        <div className="space-y-4">
          {reportForAssignment && (
            <div className="p-3 bg-earth-50 rounded-lg">
              <p className="text-sm font-medium text-earth-800">{reportForAssignment.title}</p>
              <p className="text-xs text-earth-500">{DEPARTMENT_LABELS[reportForAssignment.department as Department] || reportForAssignment.department}</p>
            </div>
          )}
          <div><label className="label">Report Type</label><select className="input" value={reportForm.report_type} onChange={e => setReportForm({ ...reportForm, report_type: e.target.value })}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="completion">Completion</option><option value="incident">Incident</option></select></div>
          <div><label className="label">Report Content</label><textarea className="input" rows={6} value={reportForm.report_content} onChange={e => setReportForm({ ...reportForm, report_content: e.target.value })} placeholder="Write your report..." /></div>
          {reportForAssignment && <FileAttachments entityType="staff_report" entityId={reportForAssignment.id} />}
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setReportModalOpen(false)} className="btn-secondary">Cancel</button>
            <button onClick={submitReport} className="btn-primary">Submit Report</button>
          </div>
        </div>
      </Modal>

      {/* Review Modal */}
      {reviewModal && (
        <ReviewModal report={reviewModal} onReview={reviewReport} onClose={() => setReviewModal(null)} />
      )}
    </div>
  );
}

function ReviewModal({ report, onReview, onClose }: { report: StaffReport; onReview: (r: StaffReport, status: 'approved' | 'rejected', feedback: string) => void; onClose: () => void }) {
  const [feedback, setFeedback] = useState('');

  const handlePrint = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`<html><head><title>${report.assignment?.title || 'Staff Report'}</title><style>body{font-family:Georgia,serif;max-width:800px;margin:40px auto;padding:20px;color:#1a1a1a;line-height:1.6;}h1{font-size:24px;margin-bottom:4px;}.meta{color:#666;font-size:13px;margin-bottom:20px;padding-bottom:10px;border-bottom:1px solid #ddd;}.badge{display:inline-block;padding:2px 10px;border-radius:4px;font-size:12px;font-weight:bold;background:#e0f2fe;color:#0369a1;}h3{font-size:16px;margin-top:24px;margin-bottom:6px;}p{margin:4px 0 12px;white-space:pre-wrap;}</style></head><body><h1>${report.assignment?.title || 'Staff Report'}</h1><div class="meta"><span class="badge">${report.report_type}</span> Status: ${report.status}<br/>By: ${report.submitter?.full_name || 'Unknown'}<br/>Date: ${new Date(report.created_at).toLocaleDateString()}</div><h3>Report Content</h3><p>${report.report_content}</p>${report.manager_feedback ? '<h3>Manager Feedback</h3><p>' + report.manager_feedback + '</p>' : ''}</body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 500);
  };

  return (
    <Modal open={true} onClose={onClose} title="Review Report" size="lg">
      <div className="space-y-4">
        <div className="flex items-center justify-end gap-2">
          <button onClick={handlePrint} className="btn-secondary text-sm"><Printer className="w-4 h-4" /> Print Report</button>
        </div>
        <div className="p-3 bg-earth-50 rounded-lg">
          <p className="text-sm font-medium text-earth-800">{report.assignment?.title || 'Assignment'}</p>
          <p className="text-xs text-earth-500">By {report.submitter?.full_name} · {report.report_type}</p>
        </div>
        <div><label className="label">Report Content</label><div className="p-3 bg-white border border-earth-200 rounded-lg text-sm text-earth-700 whitespace-pre-wrap max-h-40 overflow-y-auto">{report.report_content}</div></div>
        <div><label className="label">Manager Feedback</label><textarea className="input" rows={3} value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="Provide feedback..." /></div>
        <div className="border-t border-earth-100 pt-3"><FileAttachments entityType="staff_report" entityId={report.id} /></div>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={() => onReview(report, 'rejected', feedback)} className="btn-danger"><X className="w-4 h-4" /> Reject</button>
          <button onClick={() => onReview(report, 'approved', feedback)} className="btn-primary"><Check className="w-4 h-4" /> Approve</button>
        </div>
      </div>
    </Modal>
  );
}
