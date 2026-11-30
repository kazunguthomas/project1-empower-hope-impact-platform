import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import {
  Plus, Search, Award, DollarSign, Users, ChevronRight, Calendar,
  FileText, CheckCircle2, Clock, XCircle, TrendingUp, Download,
  ClipboardCheck, Banknote, BarChart3, Paperclip, Edit3, Trash2,
} from 'lucide-react';
import { FileAttachments } from '../components/FileAttachments';
import { logAction } from '../lib/audit';
import { canCreate, canUpdate, canDelete } from '../lib/permissions';
import type {
  Scholarship, ScholarshipApplication, ScholarshipPayment,
  Beneficiary, Donor, ApplicationStatus,
} from '../types';

type Tab = 'scholarships' | 'applications' | 'payments' | 'reports';

export function ScholarshipsPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<Tab>('scholarships');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [applications, setApplications] = useState<(ScholarshipApplication & { scholarship?: Scholarship; beneficiary?: Beneficiary })[]>([]);
  const [payments, setPayments] = useState<(ScholarshipPayment & { application?: ScholarshipApplication & { beneficiary?: Beneficiary; scholarship?: Scholarship } })[]>([]);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);

  const [showScholarshipForm, setShowScholarshipForm] = useState(false);
  const [editingScholarship, setEditingScholarship] = useState<Scholarship | null>(null);
  const [showApplicationForm, setShowApplicationForm] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState<ScholarshipApplication | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string; type: 'scholarship' | 'application' | 'payment' } | null>(null);

  const canCreateScholarship = canCreate(profile, 'scholarships');
  const canEditScholarship = canUpdate(profile, 'scholarships');
  const canDeleteScholarship = canDelete(profile, 'scholarships');
  const canCreateApp = canCreate(profile, 'scholarship_applications');
  const canEditApp = canUpdate(profile, 'scholarship_applications');
  const canDeleteApp = canDelete(profile, 'scholarship_applications');
  const canCreatePay = canCreate(profile, 'scholarship_payments');
  const canDeletePay = canDelete(profile, 'scholarship_payments');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [scholRes, appRes, payRes, donorRes, benRes] = await Promise.all([
        supabase.from('scholarships').select('*, sponsor:donors(*)').order('created_at', { ascending: false }),
        supabase.from('scholarship_applications').select('*, scholarship:scholarships(*), beneficiary:beneficiaries(*), reviewer:profiles!reviewed_by(*)').order('application_date', { ascending: false }),
        supabase.from('scholarship_payments').select('*, application:scholarship_applications(*, beneficiary:beneficiaries(*), scholarship:scholarships(*))').order('payment_date', { ascending: false }),
        supabase.from('donors').select('*').order('name'),
        supabase.from('beneficiaries').select('*').order('first_name'),
      ]);
      if (scholRes.error) throw scholRes.error;
      if (appRes.error) throw appRes.error;
      if (payRes.error) throw payRes.error;
      setScholarships((scholRes.data || []) as Scholarship[]);
      setApplications((appRes.data || []) as (ScholarshipApplication & { scholarship?: Scholarship; beneficiary?: Beneficiary })[]);
      setPayments((payRes.data || []) as (ScholarshipPayment & { application?: ScholarshipApplication & { beneficiary?: Beneficiary; scholarship?: Scholarship } })[]);
      setDonors((donorRes.data || []) as Donor[]);
      setBeneficiaries((benRes.data || []) as Beneficiary[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load scholarship data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleDelete = async () => {
    if (!deleteTarget || !profile) return;
    const tableMap = { scholarship: 'scholarships', application: 'scholarship_applications', payment: 'scholarship_payments' };
    const table = tableMap[deleteTarget.type];
    const { error: delErr } = await supabase.from(table).delete().eq('id', deleteTarget.id);
    if (delErr) {
      setError(delErr.message);
    } else {
      await logAction({ userId: profile.id, action: 'delete', entityType: table, entityId: deleteTarget.id, details: { name: deleteTarget.name } });
      loadData();
    }
    setDeleteTarget(null);
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const totalBudget = scholarships.reduce((s, sc) => s + Number(sc.amount), 0);
  const totalAwarded = applications.filter((a) => a.status === 'approved').reduce((s, a) => s + Number(a.awarded_amount || 0), 0);
  const totalPaid = payments.filter((p) => p.status === 'completed').reduce((s, p) => s + Number(p.amount), 0);
  const pendingReview = applications.filter((a) => a.status === 'pending' || a.status === 'under_review').length;

  const tabs: { key: Tab; label: string; icon: typeof Users; count?: number }[] = [
    { key: 'scholarships', label: 'Scholarships', icon: Award, count: scholarships.length },
    { key: 'applications', label: 'Applications', icon: FileText, count: applications.length },
    { key: 'payments', label: 'Payments', icon: Banknote, count: payments.length },
    { key: 'reports', label: 'Reports', icon: BarChart3 },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Scholarship Management</h1>
          <p className="text-earth-500 text-sm mt-0.5">End-to-end scholarship administration</p>
        </div>
        {canCreateScholarship && (
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { setEditingScholarship(null); setShowScholarshipForm(true); }} className="btn-primary">
              <Plus className="w-4 h-4" /> New Scholarship
            </button>
            {canCreateApp && (
              <button onClick={() => setShowApplicationForm(true)} className="btn-secondary">
                <FileText className="w-4 h-4" /> New Application
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatBox icon={<Award className="w-5 h-5" />} label="Total Budget" value={`KSh ${totalBudget.toLocaleString()}`} color="bg-brand-50 text-brand-600" />
        <StatBox icon={<CheckCircle2 className="w-5 h-5" />} label="Total Awarded" value={`KSh ${totalAwarded.toLocaleString()}`} color="bg-accent-50 text-accent-600" />
        <StatBox icon={<Banknote className="w-5 h-5" />} label="Total Disbursed" value={`KSh ${totalPaid.toLocaleString()}`} color="bg-info-50 text-info-600" />
        <StatBox icon={<Clock className="w-5 h-5" />} label="Pending Review" value={pendingReview} color="bg-warning-50 text-warning-600" />
      </div>

      <div className="flex flex-wrap gap-1 border-b border-earth-200">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 transition-colors ${active ? 'border-brand-500 text-brand-700' : 'border-transparent text-earth-500 hover:text-earth-700'}`}>
              <Icon className="w-4 h-4" /> {t.label}
              {t.count !== undefined && <span className="text-xs text-earth-400">({t.count})</span>}
            </button>
          );
        })}
      </div>

      {tab !== 'reports' && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
          <input type="text" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
        </div>
      )}

      {tab === 'scholarships' && (
        <ScholarshipsTab
          scholarships={scholarships}
          search={search}
          canEdit={canEditScholarship}
          canDelete={canDeleteScholarship}
          onEdit={(s) => { setEditingScholarship(s); setShowScholarshipForm(true); }}
          onDelete={(s) => setDeleteTarget({ id: s.id, name: s.name, type: 'scholarship' })}
          onAdd={() => { setEditingScholarship(null); setShowScholarshipForm(true); }}
        />
      )}
      {tab === 'applications' && (
        <ApplicationsTab
          applications={applications}
          search={search}
          canReview={canEditApp}
          canDelete={canDeleteApp}
          onReview={(app) => { setSelectedApplication(app); setShowReviewModal(true); }}
          onAdd={() => setShowApplicationForm(true)}
          canAdd={canCreateApp}
          onDelete={(app) => setDeleteTarget({ id: app.id, name: `${app.beneficiary?.first_name} ${app.beneficiary?.last_name}`, type: 'application' })}
        />
      )}
      {tab === 'payments' && (
        <PaymentsTab
          payments={payments}
          search={search}
          canAdd={canCreatePay}
          canDelete={canDeletePay}
          onAdd={() => setShowPaymentForm(true)}
          onDelete={(p) => setDeleteTarget({ id: p.id, name: p.reference_number || 'Payment', type: 'payment' })}
        />
      )}
      {tab === 'reports' && (
        <ReportsTab scholarships={scholarships} applications={applications} payments={payments} />
      )}

      {showScholarshipForm && (
        <ScholarshipFormModal
          scholarship={editingScholarship}
          donors={donors}
          userId={profile?.id}
          onClose={() => { setShowScholarshipForm(false); setEditingScholarship(null); }}
          onSaved={() => { setShowScholarshipForm(false); setEditingScholarship(null); loadData(); }}
        />
      )}
      {showApplicationForm && (
        <ApplicationFormModal
          scholarships={scholarships}
          beneficiaries={beneficiaries}
          userId={profile?.id}
          onClose={() => setShowApplicationForm(false)}
          onSaved={() => { setShowApplicationForm(false); loadData(); }}
        />
      )}
      {showPaymentForm && (
        <PaymentFormModal
          applications={applications.filter((a) => a.status === 'approved')}
          recordedBy={profile?.id}
          onClose={() => setShowPaymentForm(false)}
          onSaved={() => { setShowPaymentForm(false); loadData(); }}
        />
      )}
      {showReviewModal && selectedApplication && (
        <ReviewModal
          application={selectedApplication}
          reviewerId={profile?.id}
          onClose={() => { setShowReviewModal(false); setSelectedApplication(null); }}
          onSaved={() => { setShowReviewModal(false); setSelectedApplication(null); loadData(); }}
        />
      )}
      {deleteTarget && (
        <Modal open onClose={() => setDeleteTarget(null)} title="Confirm Delete" size="sm">
          <p className="text-earth-600">Are you sure you want to delete <span className="font-semibold text-earth-800">{deleteTarget.name}</span>? This action cannot be undone.</p>
          <div className="flex justify-end gap-3 mt-6">
            <button onClick={() => setDeleteTarget(null)} className="btn-secondary">Cancel</button>
            <button onClick={handleDelete} className="btn-danger">Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function StatBox({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string | number; color: string }) {
  return (
    <div className="card p-4 flex items-center gap-3">
      <div className={`p-2.5 rounded-lg ${color}`}>{icon}</div>
      <div>
        <p className="text-sm text-earth-500">{label}</p>
        <p className="text-xl font-bold text-earth-800">{value}</p>
      </div>
    </div>
  );
}

function ScholarshipsTab({ scholarships, search, canEdit, canDelete, onEdit, onDelete, onAdd }: {
  scholarships: Scholarship[];
  search: string;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (s: Scholarship) => void;
  onDelete: (s: Scholarship) => void;
  onAdd: () => void;
}) {
  const filtered = scholarships.filter((s) => {
    if (!search.trim()) return true;
    return s.name.toLowerCase().includes(search.toLowerCase()) || (s.description || '').toLowerCase().includes(search.toLowerCase());
  });

  if (filtered.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={<Award className="w-8 h-8" />} title="No scholarships found"
          message={canEdit ? "Create a scholarship program to get started." : "No scholarships available."} />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {filtered.map((s) => (
        <div key={s.id} className="card p-5 hover:shadow-md transition-all group">
          <div className="flex items-start justify-between mb-3">
            <div className="p-2.5 bg-brand-50 rounded-lg"><Award className="w-5 h-5 text-brand-600" /></div>
            <div className="flex items-center gap-2">
              <StatusBadge status={s.status} />
              {canEdit && (
                <button onClick={() => onEdit(s)} className="p-1.5 rounded-lg hover:bg-earth-100 transition-colors opacity-0 group-hover:opacity-100">
                  <Edit3 className="w-4 h-4 text-earth-500" />
                </button>
              )}
              {canDelete && (
                <button onClick={() => onDelete(s)} className="p-1.5 rounded-lg hover:bg-error-50 transition-colors opacity-0 group-hover:opacity-100">
                  <Trash2 className="w-4 h-4 text-error-500" />
                </button>
              )}
            </div>
          </div>
          <h3 className="font-bold text-earth-800">{s.name}</h3>
          {s.description && <p className="text-sm text-earth-600 mt-1 line-clamp-2">{s.description}</p>}
          <div className="flex items-center justify-between mt-4 pt-3 border-t border-earth-100">
            <span className="text-lg font-bold text-earth-700">KSh {Number(s.amount).toLocaleString()}</span>
            {s.application_deadline && (
              <span className="flex items-center gap-1 text-xs text-earth-500"><Calendar className="w-3 h-3" /> {s.application_deadline}</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function ApplicationsTab({ applications, search, canReview, canDelete, onReview, onAdd, canAdd, onDelete }: {
  applications: (ScholarshipApplication & { scholarship?: Scholarship; beneficiary?: Beneficiary })[];
  search: string;
  canReview: boolean;
  canDelete: boolean;
  onReview: (app: ScholarshipApplication) => void;
  onAdd: () => void;
  canAdd: boolean;
  onDelete: (app: ScholarshipApplication) => void;
}) {
  const filtered = applications.filter((a) => {
    if (!search.trim()) return true;
    const name = `${a.beneficiary?.first_name || ''} ${a.beneficiary?.last_name || ''}`;
    const schol = a.scholarship?.name || '';
    return name.toLowerCase().includes(search.toLowerCase()) || schol.toLowerCase().includes(search.toLowerCase());
  });

  if (filtered.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={<FileText className="w-8 h-8" />} title="No applications found"
          message={canAdd ? "Submit a new application to get started." : "No applications available."} />
      </div>
    );
  }

  return (
    <DataTable
      data={filtered}
      columns={[
        {
          key: 'beneficiary',
          label: 'Applicant',
          sortable: true,
          sortValue: (a) => `${a.beneficiary?.first_name || ''} ${a.beneficiary?.last_name || ''}`,
          render: (a) => (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">
                {a.beneficiary?.first_name?.charAt(0)}{a.beneficiary?.last_name?.charAt(0)}
              </div>
              <span className="font-medium">{a.beneficiary?.first_name} {a.beneficiary?.last_name}</span>
            </div>
          ),
        },
        { key: 'scholarship', label: 'Scholarship', render: (a) => a.scholarship?.name || '—' },
        { key: 'application_date', label: 'Applied', sortable: true, render: (a) => a.application_date },
        { key: 'awarded_amount', label: 'Awarded', sortable: true, sortValue: (a) => Number(a.awarded_amount) || 0, render: (a) => a.awarded_amount ? `KSh ${Number(a.awarded_amount).toLocaleString()}` : '—' },
        { key: 'status', label: 'Status', render: (a) => <StatusBadge status={a.status} /> },
        {
          key: 'action',
          label: '',
          render: (a) => (
            <div className="flex items-center gap-2">
              {canReview && (a.status === 'pending' || a.status === 'under_review') && (
                <button onClick={(e) => { e.stopPropagation(); onReview(a); }} className="text-brand-600 hover:text-brand-700 text-sm font-medium flex items-center gap-1">
                  <ClipboardCheck className="w-4 h-4" /> Review
                </button>
              )}
              {canDelete && (
                <button onClick={(e) => { e.stopPropagation(); onDelete(a); }} className="p-1.5 rounded-lg hover:bg-error-50 transition-colors">
                  <Trash2 className="w-4 h-4 text-error-500" />
                </button>
              )}
              {!canReview && !canDelete && <ChevronRight className="w-4 h-4 text-earth-400" />}
            </div>
          ),
        },
      ]}
      onRowClick={(a) => onReview(a)}
      emptyMessage="No applications found"
    />
  );
}

function PaymentsTab({ payments, search, canAdd, canDelete, onAdd, onDelete }: {
  payments: (ScholarshipPayment & { application?: ScholarshipApplication & { beneficiary?: Beneficiary; scholarship?: Scholarship } })[];
  search: string;
  canAdd: boolean;
  canDelete: boolean;
  onAdd: () => void;
  onDelete: (p: ScholarshipPayment) => void;
}) {
  const filtered = payments.filter((p) => {
    if (!search.trim()) return true;
    const name = `${p.application?.beneficiary?.first_name || ''} ${p.application?.beneficiary?.last_name || ''}`;
    return name.toLowerCase().includes(search.toLowerCase()) || (p.reference_number || '').toLowerCase().includes(search.toLowerCase());
  });

  if (filtered.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={<Banknote className="w-8 h-8" />} title="No payments recorded"
          message={canAdd ? "Record a payment for an approved scholarship." : "No payment records available."} />
      </div>
    );
  }

  return (
    <DataTable
      data={filtered}
      columns={[
        {
          key: 'beneficiary',
          label: 'Beneficiary',
          sortable: true,
          sortValue: (p) => `${p.application?.beneficiary?.first_name || ''} ${p.application?.beneficiary?.last_name || ''}`,
          render: (p) => `${p.application?.beneficiary?.first_name || ''} ${p.application?.beneficiary?.last_name || ''}`,
        },
        { key: 'scholarship', label: 'Scholarship', render: (p) => p.application?.scholarship?.name || '—' },
        { key: 'amount', label: 'Amount', sortable: true, sortValue: (p) => Number(p.amount), render: (p) => `KSh ${Number(p.amount).toLocaleString()}` },
        { key: 'payment_date', label: 'Date', sortable: true },
        { key: 'payment_method', label: 'Method', render: (p) => p.payment_method || '—' },
        { key: 'reference_number', label: 'Reference', render: (p) => p.reference_number || '—' },
        { key: 'status', label: 'Status', render: (p) => {
          const colors: Record<string, string> = {
            completed: 'bg-success-100 text-success-700 border-success-200',
            pending: 'bg-warning-100 text-warning-700 border-warning-200',
            failed: 'bg-error-100 text-error-700 border-error-200',
          };
          return <span className={`badge ${colors[p.status] || colors.pending}`}>{p.status}</span>;
        }},
        {
          key: 'action',
          label: '',
          render: (p) => canDelete ? (
            <button onClick={(e) => { e.stopPropagation(); onDelete(p); }} className="p-1.5 rounded-lg hover:bg-error-50 transition-colors">
              <Trash2 className="w-4 h-4 text-error-500" />
            </button>
          ) : null,
        },
      ]}
      emptyMessage="No payments found"
    />
  );
}

function ReportsTab({ scholarships, applications, payments }: {
  scholarships: Scholarship[];
  applications: (ScholarshipApplication & { scholarship?: Scholarship; beneficiary?: Beneficiary })[];
  payments: (ScholarshipPayment & { application?: ScholarshipApplication & { beneficiary?: Beneficiary; scholarship?: Scholarship } })[];
}) {
  const totalBudget = scholarships.reduce((s, sc) => s + Number(sc.amount), 0);
  const totalAwarded = applications.filter((a) => a.status === 'approved').reduce((s, a) => s + Number(a.awarded_amount || 0), 0);
  const totalPaid = payments.filter((p) => p.status === 'completed').reduce((s, p) => s + Number(p.amount), 0);
  const totalPending = payments.filter((p) => p.status === 'pending').reduce((s, p) => s + Number(p.amount), 0);

  const byStatus = {
    pending: applications.filter((a) => a.status === 'pending').length,
    under_review: applications.filter((a) => a.status === 'under_review').length,
    approved: applications.filter((a) => a.status === 'approved').length,
    rejected: applications.filter((a) => a.status === 'rejected').length,
    withdrawn: applications.filter((a) => a.status === 'withdrawn').length,
  };

  const utilizationRate = totalBudget > 0 ? Math.round((totalPaid / totalBudget) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-earth-800">Scholarship Reports</h3>
        <button onClick={() => window.print()} className="btn-secondary"><Download className="w-4 h-4" /> Export</button>
      </div>

      <div className="card p-6">
        <h4 className="font-semibold text-earth-800 mb-4">Financial Summary</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 bg-brand-50 rounded-lg">
            <p className="text-xs text-earth-500">Total Budget</p>
            <p className="text-xl font-bold text-earth-800">KSh {totalBudget.toLocaleString()}</p>
          </div>
          <div className="p-4 bg-accent-50 rounded-lg">
            <p className="text-xs text-earth-500">Total Awarded</p>
            <p className="text-xl font-bold text-earth-800">KSh {totalAwarded.toLocaleString()}</p>
          </div>
          <div className="p-4 bg-info-50 rounded-lg">
            <p className="text-xs text-earth-500">Total Disbursed</p>
            <p className="text-xl font-bold text-earth-800">KSh {totalPaid.toLocaleString()}</p>
          </div>
          <div className="p-4 bg-warning-50 rounded-lg">
            <p className="text-xs text-earth-500">Pending Payments</p>
            <p className="text-xl font-bold text-earth-800">KSh {totalPending.toLocaleString()}</p>
          </div>
        </div>
        <div className="mt-4">
          <div className="flex items-center justify-between text-sm mb-1">
            <span className="text-earth-600 font-medium">Budget Utilization</span>
            <span className="text-earth-700 font-bold">{utilizationRate}%</span>
          </div>
          <div className="h-3 bg-earth-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-brand-500 to-brand-600 rounded-full transition-all duration-500" style={{ width: `${utilizationRate}%` }} />
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h4 className="font-semibold text-earth-800 mb-4">Application Status Breakdown</h4>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <ReportStat label="Pending" value={byStatus.pending} color="bg-warning-50 text-warning-700" icon={<Clock className="w-4 h-4" />} />
          <ReportStat label="Under Review" value={byStatus.under_review} color="bg-info-50 text-info-700" icon={<ClipboardCheck className="w-4 h-4" />} />
          <ReportStat label="Approved" value={byStatus.approved} color="bg-success-50 text-success-700" icon={<CheckCircle2 className="w-4 h-4" />} />
          <ReportStat label="Rejected" value={byStatus.rejected} color="bg-error-50 text-error-700" icon={<XCircle className="w-4 h-4" />} />
          <ReportStat label="Withdrawn" value={byStatus.withdrawn} color="bg-earth-50 text-earth-700" icon={<XCircle className="w-4 h-4" />} />
        </div>
      </div>

      <div className="card p-6">
        <h4 className="font-semibold text-earth-800 mb-4">Per-Scholarship Summary</h4>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-earth-100">
              <tr>
                <th className="text-left py-2 px-3 table-header">Scholarship</th>
                <th className="text-left py-2 px-3 table-header">Budget</th>
                <th className="text-left py-2 px-3 table-header">Applications</th>
                <th className="text-left py-2 px-3 table-header">Approved</th>
                <th className="text-left py-2 px-3 table-header">Awarded</th>
                <th className="text-left py-2 px-3 table-header">Disbursed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-earth-100">
              {scholarships.map((s) => {
                const sApps = applications.filter((a) => a.scholarship_id === s.id);
                const sApproved = sApps.filter((a) => a.status === 'approved');
                const sAwarded = sApproved.reduce((sum, a) => sum + Number(a.awarded_amount || 0), 0);
                const sPaid = payments.filter((p) => p.application?.scholarship_id === s.id && p.status === 'completed').reduce((sum, p) => sum + Number(p.amount), 0);
                return (
                  <tr key={s.id} className="hover:bg-earth-50">
                    <td className="py-3 px-3 text-sm font-medium text-earth-700">{s.name}</td>
                    <td className="py-3 px-3 text-sm text-earth-600">KSh {Number(s.amount).toLocaleString()}</td>
                    <td className="py-3 px-3 text-sm text-earth-600">{sApps.length}</td>
                    <td className="py-3 px-3 text-sm text-earth-600">{sApproved.length}</td>
                    <td className="py-3 px-3 text-sm text-earth-600">KSh {sAwarded.toLocaleString()}</td>
                    <td className="py-3 px-3 text-sm text-earth-600">KSh {sPaid.toLocaleString()}</td>
                  </tr>
                );
              })}
              {scholarships.length === 0 && (
                <tr><td colSpan={6} className="py-6 text-center text-earth-400 text-sm">No scholarships to report on.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ReportStat({ label, value, color, icon }: { label: string; value: number; color: string; icon: React.ReactNode }) {
  return (
    <div className={`p-3 rounded-lg ${color}`}>
      <div className="flex items-center gap-1.5 mb-1">{icon}<p className="text-xs font-medium">{label}</p></div>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

function ScholarshipFormModal({ scholarship, donors, userId, onClose, onSaved }: {
  scholarship: Scholarship | null;
  donors: Donor[];
  userId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: scholarship?.name || '',
    description: scholarship?.description || '',
    sponsor_id: scholarship?.sponsor_id || '',
    amount: String(scholarship?.amount || '0'),
    eligibility_criteria: scholarship?.eligibility_criteria || '',
    application_deadline: scholarship?.application_deadline || '',
    status: scholarship?.status || 'open',
  });

  const isEditing = !!scholarship;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      name: form.name,
      description: form.description || null,
      sponsor_id: form.sponsor_id || null,
      amount: parseFloat(form.amount) || 0,
      eligibility_criteria: form.eligibility_criteria || null,
      application_deadline: form.application_deadline || null,
      status: form.status,
    };

    let result;
    if (isEditing) {
      result = await supabase.from('scholarships').update(payload).eq('id', scholarship!.id);
    } else {
      result = await supabase.from('scholarships').insert(payload);
    }
    if (result.error) { setError(result.error.message); setSaving(false); }
    else {
      await logAction({ userId, action: isEditing ? 'update' : 'create', entityType: 'scholarships', entityId: scholarship?.id, details: { name: form.name } });
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title={isEditing ? 'Edit Scholarship' : 'Create Scholarship'} size="lg">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Scholarship Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" /></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Sponsor</label>
            <select value={form.sponsor_id} onChange={(e) => setForm({ ...form, sponsor_id: e.target.value })} className="input">
              <option value="">Select sponsor (optional)</option>
              {donors.map((d) => <option key={d.id} value={d.id}>{d.organization_name || d.contact_person || 'Unknown'}{d.donor_type ? ` (${d.donor_type})` : ''}</option>)}
            </select>
          </div>
          <div><label className="label">Amount (KSh) *</label><input type="number" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input" /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Application Deadline</label><input type="date" value={form.application_deadline} onChange={(e) => setForm({ ...form, application_deadline: e.target.value })} className="input" /></div>
          <div>
            <label className="label">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input">
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </div>
        <div><label className="label">Eligibility Criteria</label><textarea value={form.eligibility_criteria} onChange={(e) => setForm({ ...form, eligibility_criteria: e.target.value })} className="input" rows={3} /></div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Scholarship'}</button>
        </div>
      </form>
    </Modal>
  );
}

function ApplicationFormModal({ scholarships, beneficiaries, userId, onClose, onSaved }: {
  scholarships: Scholarship[];
  beneficiaries: Beneficiary[];
  userId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ scholarship_id: '', beneficiary_id: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('scholarship_applications').insert({
      scholarship_id: form.scholarship_id,
      beneficiary_id: form.beneficiary_id,
      status: 'pending',
      application_date: new Date().toISOString().slice(0, 10),
    });
    if (error) { setError(error.message); setSaving(false); }
    else {
      await logAction({ userId, action: 'create', entityType: 'scholarship_applications', details: { scholarship_id: form.scholarship_id, beneficiary_id: form.beneficiary_id } });
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="New Scholarship Application" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Scholarship *</label>
          <select required value={form.scholarship_id} onChange={(e) => setForm({ ...form, scholarship_id: e.target.value })} className="input">
            <option value="">Select scholarship</option>
            {scholarships.filter((s) => s.status === 'open').map((s) => <option key={s.id} value={s.id}>{s.name} (KSh {Number(s.amount).toLocaleString()})</option>)}
          </select>
        </div>
        <div>
          <label className="label">Applicant *</label>
          <select required value={form.beneficiary_id} onChange={(e) => setForm({ ...form, beneficiary_id: e.target.value })} className="input">
            <option value="">Select beneficiary</option>
            {beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.first_name} {b.last_name}</option>)}
          </select>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Submitting...' : 'Submit Application'}</button>
        </div>
      </form>
    </Modal>
  );
}

function ReviewModal({ application, reviewerId, onClose, onSaved }: {
  application: ScholarshipApplication & { scholarship?: Scholarship; beneficiary?: Beneficiary };
  reviewerId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<'under_review' | 'approved' | 'rejected'>('under_review');
  const [reviewNotes, setReviewNotes] = useState(application.review_notes || '');
  const [awardedAmount, setAwardedAmount] = useState(String(application.awarded_amount || application.scholarship?.amount || ''));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const updates: Record<string, unknown> = {
      status: action,
      review_notes: reviewNotes || null,
      reviewed_by: reviewerId || null,
    };

    if (action === 'approved') {
      updates.awarded_amount = parseFloat(awardedAmount) || 0;
      updates.award_date = new Date().toISOString().slice(0, 10);
    }

    const { error } = await supabase.from('scholarship_applications').update(updates).eq('id', application.id);
    if (error) { setError(error.message); setSaving(false); }
    else {
      await logAction({ userId: reviewerId, action: 'update', entityType: 'scholarship_applications', entityId: application.id, details: { status: action, awarded_amount: action === 'approved' ? awardedAmount : null } });
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="Review Application" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}

      <div className="space-y-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-bold">
            {application.beneficiary?.first_name?.charAt(0)}{application.beneficiary?.last_name?.charAt(0)}
          </div>
          <div>
            <p className="font-medium text-earth-800">{application.beneficiary?.first_name} {application.beneficiary?.last_name}</p>
            <p className="text-sm text-earth-500">{application.scholarship?.name}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><span className="text-earth-400">Applied:</span> <span className="font-medium text-earth-700">{application.application_date}</span></div>
          <div><span className="text-earth-400">Scholarship Amount:</span> <span className="font-medium text-earth-700">KSh {Number(application.scholarship?.amount || 0).toLocaleString()}</span></div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FileAttachments entityType="scholarship_application" entityId={application.id} />
        <div>
          <label className="label">Decision *</label>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => setAction('under_review')}
              className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${action === 'under_review' ? 'bg-info-600 text-white border-blue-600' : 'bg-white text-earth-600 border-earth-200 hover:bg-earth-50'}`}>
              Under Review
            </button>
            <button type="button" onClick={() => setAction('approved')}
              className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${action === 'approved' ? 'bg-success-600 text-white border-emerald-600' : 'bg-white text-earth-600 border-earth-200 hover:bg-earth-50'}`}>
              Approve
            </button>
            <button type="button" onClick={() => setAction('rejected')}
              className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${action === 'rejected' ? 'bg-error-600 text-white border-red-600' : 'bg-white text-earth-600 border-earth-200 hover:bg-earth-50'}`}>
              Reject
            </button>
          </div>
        </div>

        {action === 'approved' && (
          <div>
            <label className="label">Awarded Amount (KSh) *</label>
            <input type="number" required value={awardedAmount} onChange={(e) => setAwardedAmount(e.target.value)} className="input" />
          </div>
        )}

        <div>
          <label className="label">Review Notes</label>
          <textarea value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} className="input" rows={3} placeholder="Enter review comments..." />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Submit Review'}</button>
        </div>
      </form>
    </Modal>
  );
}

function PaymentFormModal({ applications, recordedBy, onClose, onSaved }: {
  applications: (ScholarshipApplication & { scholarship?: Scholarship; beneficiary?: Beneficiary })[];
  recordedBy?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    application_id: '', amount: '', payment_date: new Date().toISOString().slice(0, 10),
    payment_method: 'bank_transfer', reference_number: '', status: 'completed',
  });

  const selectedApp = applications.find((a) => a.id === form.application_id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('scholarship_payments').insert({
      application_id: form.application_id,
      amount: parseFloat(form.amount) || 0,
      payment_date: form.payment_date,
      payment_method: form.payment_method || null,
      reference_number: form.reference_number || null,
      status: form.status,
      recorded_by: recordedBy || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else {
      await logAction({ userId: recordedBy, action: 'create', entityType: 'scholarship_payments', details: { application_id: form.application_id, amount: form.amount } });
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="Record Payment" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Approved Application *</label>
          <select required value={form.application_id} onChange={(e) => {
            const app = applications.find((a) => a.id === e.target.value);
            setForm({ ...form, application_id: e.target.value, amount: String(app?.awarded_amount || '') });
          }} className="input">
            <option value="">Select application</option>
            {applications.map((a) => <option key={a.id} value={a.id}>{a.beneficiary?.first_name} {a.beneficiary?.last_name} — {a.scholarship?.name}</option>)}
          </select>
        </div>
        {selectedApp && (
          <div className="p-3 bg-earth-50 rounded-lg text-sm">
            <p className="text-earth-500">Awarded: <span className="font-bold text-earth-700">KSh {Number(selectedApp.awarded_amount || 0).toLocaleString()}</span></p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Amount (KSh) *</label><input type="number" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input" /></div>
          <div><label className="label">Payment Date *</label><input type="date" required value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} className="input" /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Payment Method</label>
            <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input">
              <option value="bank_transfer">Bank Transfer</option>
              <option value="mpesa">M-Pesa</option>
              <option value="cheque">Cheque</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div><label className="label">Reference Number</label><input value={form.reference_number} onChange={(e) => setForm({ ...form, reference_number: e.target.value })} className="input" /></div>
        </div>
        <div>
          <label className="label">Payment Status</label>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input">
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Recording...' : 'Record Payment'}</button>
        </div>
      </form>
    </Modal>
  );
}
