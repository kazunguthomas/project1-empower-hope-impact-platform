import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { StatCard } from '../components/StatCard';
import { Users, Shield, Activity, UserCog, FileText, TrendingUp, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import type { Profile, AuditLog, UserRole, Department } from '../types';
import { ROLE_LABELS, ROLE_HIERARCHY, DEPARTMENT_LABELS, DEPARTMENTS } from '../types';

const ROLE_OPTIONS: { value: UserRole; label: string; level: number }[] = [
  { value: 'super_admin', label: 'Super Admin', level: 10 },
  { value: 'executive', label: 'Executive Management', level: 9 },
  { value: 'program_manager', label: 'Program Manager', level: 7 },
  { value: 'community_manager', label: 'Community Manager', level: 7 },
  { value: 'finance_manager', label: 'Finance Manager', level: 7 },
  { value: 'admin_manager', label: 'Admin Manager', level: 7 },
  { value: 'operations_manager', label: 'Operations Manager', level: 7 },
  { value: 'field_officer', label: 'Field Officer', level: 5 },
  { value: 'mentor', label: 'Mentor', level: 4 },
  { value: 'donor', label: 'Donor', level: 3 },
  { value: 'beneficiary', label: 'Beneficiary', level: 1 },
];

export function AdminPage() {
  const { profile } = useAuth();
  const { navigate } = useRouter();
  const [users, setUsers] = useState<Profile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [reportCounts, setReportCounts] = useState({ total: 0, pending: 0, approved: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'users' | 'audit' | 'reports'>('users');
  const [editingUser, setEditingUser] = useState<Profile | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, aRes, rRes] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
        supabase.from('reports').select('status'),
      ]);
      if (uRes.error) throw new Error(uRes.error.message);
      if (aRes.error) throw new Error(aRes.error.message);
      setUsers((uRes.data || []) as Profile[]);
      setAuditLogs((aRes.data || []) as AuditLog[]);
      const statuses = (rRes.data || []).map((r: { status: string }) => r.status);
      setReportCounts({
        total: statuses.length,
        pending: statuses.filter((s) => s === 'submitted' || s === 'under_review').length,
        approved: statuses.filter((s) => s === 'approved').length,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const activeUsers = users.filter((u) => u.is_active).length;
  const adminCount = users.filter((u) => u.role === 'super_admin' || u.role === 'executive').length;
  const myLevel = profile ? ROLE_HIERARCHY[profile.role] : 0;
  const isSuperAdmin = profile?.role === 'super_admin';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-earth-800">Administration</h1>
        <p className="text-earth-500 text-sm mt-0.5">
          {isSuperAdmin ? 'Full system control — user management, audit logs, and report oversight' : 'Manage staff roles, review reports, and monitor system activity'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Users" value={users.length} icon={<Users className="w-6 h-6" />} color="brand" />
        <StatCard label="Active Users" value={activeUsers} icon={<Activity className="w-6 h-6" />} color="info" />
        <StatCard label="Admins & Executives" value={adminCount} icon={<Shield className="w-6 h-6" />} color="accent" />
        <StatCard label="Pending Reports" value={reportCounts.pending} icon={<FileText className="w-6 h-6" />} color="error" />
      </div>

      <div className="flex gap-1 border-b border-earth-100 overflow-x-auto">
        {(['users', 'reports', 'audit'] as const).map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium capitalize transition-colors whitespace-nowrap ${activeTab === tab ? 'text-brand-700 border-b-2 border-brand-600' : 'text-earth-500 hover:text-earth-700'}`}>
            {tab === 'audit' ? 'Audit Logs' : tab === 'reports' ? 'Reports Overview' : 'User Management'}
          </button>
        ))}
      </div>

      {activeTab === 'users' && (
        users.length === 0 ? (
          <div className="card"><EmptyState icon={<Users className="w-8 h-8" />} title="No users" message="No users have registered yet." /></div>
        ) : (
          <>
            <div className="card p-3 flex items-start gap-2 text-sm text-earth-600 bg-brand-50/50 border-brand-200">
              <Shield className="w-4 h-4 text-brand-600 mt-0.5 flex-shrink-0" />
              <p>You can assign roles to users at or below your level ({ROLE_LABELS[profile?.role || 'beneficiary']}). You cannot promote someone above your own role.</p>
            </div>
            <DataTable
              data={users}
              columns={[
                { key: 'name', label: 'Name', sortable: true, sortValue: (u) => u.full_name, render: (u) => (
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">{u.full_name.charAt(0)}</div>
                    <div><p className="font-medium">{u.full_name}</p><p className="text-xs text-earth-500">{u.email}</p></div>
                  </div>
                )},
                { key: 'role', label: 'Role', sortable: true, sortValue: (u) => ROLE_HIERARCHY[u.role], render: (u) => (
                  <div className="flex flex-col gap-1">
                    <span className="badge bg-brand-50 text-brand-700 border-brand-200 w-fit">{ROLE_LABELS[u.role]}</span>
                    {Boolean((u as unknown as Record<string, unknown>).department) && <span className="text-xs text-accent-700">{String(DEPARTMENT_LABELS[(u as unknown as Record<string, unknown>).department as Department] || "")}</span>}
                  </div>
                ) },
                { key: 'status', label: 'Status', render: (u) => <span className={`badge ${u.is_active ? 'bg-success-100 text-success-700 border-success-200' : 'bg-error-100 text-error-700 border-error-200'}`}>{u.is_active ? 'Active' : 'Inactive'}</span> },
                { key: 'joined', label: 'Joined', sortable: true, sortValue: (u) => u.created_at, render: (u) => new Date(u.created_at).toLocaleDateString() },
                { key: 'actions', label: '', render: (u) => {
                  const canEdit = ROLE_HIERARCHY[u.role] <= myLevel && u.id !== profile?.id;
                  return canEdit ? (
                    <button onClick={(e) => { e.stopPropagation(); setEditingUser(u); }} className="p-1.5 text-earth-500 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors">
                      <UserCog className="w-4 h-4" />
                    </button>
                  ) : <span className="text-xs text-earth-300">—</span>;
                }},
              ]}
              onRowClick={(u) => {
                if (ROLE_HIERARCHY[u.role] <= myLevel && u.id !== profile?.id) setEditingUser(u);
              }}
              emptyMessage="No users found"
            />
          </>
        )
      )}

      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <div><p className="text-sm text-earth-500">Total Reports</p><p className="text-2xl font-bold text-earth-800 mt-1">{reportCounts.total}</p></div>
                <FileText className="w-8 h-8 text-brand-300" />
              </div>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <div><p className="text-sm text-earth-500">Pending Review</p><p className="text-2xl font-bold text-warning-600 mt-1">{reportCounts.pending}</p></div>
                <Activity className="w-8 h-8 text-amber-300" />
              </div>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <div><p className="text-sm text-earth-500">Approved</p><p className="text-2xl font-bold text-success-600 mt-1">{reportCounts.approved}</p></div>
                <TrendingUp className="w-8 h-8 text-emerald-300" />
              </div>
            </div>
          </div>
          <div className="card p-5 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-earth-800">Manage Reports</h3>
              <p className="text-sm text-earth-500 mt-0.5">Review submitted reports, approve or reject them, and track decision-making data.</p>
            </div>
            <button onClick={() => navigate('/reports')} className="btn-primary whitespace-nowrap">
              Go to Reports <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'audit' && (
        <DataTable
          data={auditLogs}
          columns={[
            { key: 'action', label: 'Action', sortable: true },
            { key: 'entity_type', label: 'Entity', render: (l) => l.entity_type || '—' },
            { key: 'details', label: 'Details', render: (l) => l.details ? JSON.stringify(l.details).slice(0, 60) : '—' },
            { key: 'created_at', label: 'Timestamp', sortable: true, sortValue: (l) => l.created_at, render: (l) => new Date(l.created_at).toLocaleString() },
          ]}
          emptyMessage="No audit logs recorded"
        />
      )}

      {editingUser && (
        <EditUserModal
          user={editingUser}
          editorRole={profile?.role || 'beneficiary'}
          editorId={profile?.id}
          onClose={() => setEditingUser(null)}
          onSaved={() => { setEditingUser(null); loadData(); }}
        />
      )}
    </div>
  );
}

function EditUserModal({ user, editorRole, editorId, onClose, onSaved }: {
  user: Profile; editorRole: UserRole; editorId?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ role: user.role, is_active: user.is_active, full_name: user.full_name, phone: user.phone || '', department: (user as unknown as Record<string, unknown>).department as string || '' });

  const editorLevel = ROLE_HIERARCHY[editorRole];
  const userLevel = ROLE_HIERARCHY[user.role];
  const canChangeRole = userLevel <= editorLevel;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const oldRole = user.role;
    const { error: updateError } = await supabase.from('profiles').update({
      role: form.role, is_active: form.is_active, full_name: form.full_name, phone: form.phone || null,
      department: form.department || null,
    }).eq('id', user.id);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    if (oldRole !== form.role && editorId) {
      await supabase.from('audit_logs').insert({
        user_id: editorId,
        action: 'role_change',
        entity_type: 'profile',
        entity_id: user.id,
        details: { from: oldRole, to: form.role, target_user: user.email, changed_by: editorId },
      });
    }

    onSaved();
  };

  const availableRoles = ROLE_OPTIONS.filter((r) => r.level <= editorLevel);

  return (
    <Modal open onClose={onClose} title="Edit User">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Full Name</label><input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input" /></div>
        <div><label className="label">Email</label><input value={user.email} disabled className="input bg-earth-50 text-earth-500" /></div>
        <div><label className="label">Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input" /></div>
        <div>
          <label className="label">Role {canChangeRole ? '' : '(cannot change — user is above your level)'}</label>
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
            disabled={!canChangeRole}
            className={`input ${!canChangeRole ? 'bg-earth-50 text-earth-500 cursor-not-allowed' : ''}`}
          >
            {availableRoles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Department</label>
          <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="input">
            <option value="">No department</option>
            {DEPARTMENTS.map((d) => <option key={d} value={d}>{DEPARTMENT_LABELS[d]}</option>)}
          </select>
        </div>
        <div><label className="label">Account Status</label><select value={form.is_active ? 'active' : 'inactive'} onChange={(e) => setForm({ ...form, is_active: e.target.value === 'active' })} className="input"><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Changes'}</button></div>
      </form>
    </Modal>
  );
}
