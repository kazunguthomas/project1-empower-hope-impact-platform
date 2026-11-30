import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { StatCard } from '../components/StatCard';
import { Package, Plus, Pencil, Check, X, Activity, Boxes, DollarSign, Building } from 'lucide-react';
import type { ResourceAllocation, DepartmentActivity } from '../types';
import { DEPARTMENTS, DEPARTMENT_LABELS, RESOURCE_TYPE_LABELS, type Department, type ResourceType } from '../types';
import { canAllocateResources, canManageFinance, canManageAdministration, isDepartmentManager } from '../lib/permissions';

export function OperationsPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<'resources' | 'activities'>('resources');
  const [allocations, setAllocations] = useState<ResourceAllocation[]>([]);
  const [activities, setActivities] = useState<DepartmentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ResourceAllocation | null>(null);
  const [form, setForm] = useState({
    resource_name: '', resource_type: 'material', quantity: '1', unit: 'units',
    unit_cost: '0', department: 'operations', priority: 'medium', needed_by_date: '', notes: '',
  });

  const isManager = isDepartmentManager(profile);
  const canAllocate =
    canAllocateResources(profile) || canManageFinance(profile) || canManageAdministration(profile);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [allocRes, actRes] = await Promise.all([
        supabase.from('resource_allocations').select('*, requester:profiles!resource_allocations_requested_by_fkey(*), approver:profiles!resource_allocations_approved_by_fkey(*)').order('created_at', { ascending: false }),
        supabase.from('department_activities').select('*, performer:profiles!department_activities_performed_by_fkey(*)').order('created_at', { ascending: false }).limit(50),
      ]);
      if (allocRes.error) throw allocRes.error;
      setAllocations((allocRes.data || []) as unknown as ResourceAllocation[]);
      setActivities((actRes.data || []) as unknown as DepartmentActivity[]);
    } catch {
      setError(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ resource_name: '', resource_type: 'material', quantity: '1', unit: 'units', unit_cost: '0', department: profile?.department || 'operations', priority: 'medium', needed_by_date: '', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (a: ResourceAllocation) => {
    setEditing(a);
    setForm({
      resource_name: a.resource_name, resource_type: a.resource_type, quantity: String(a.quantity),
      unit: a.unit || "", unit_cost: String(a.unit_cost), department: a.department || "", priority: a.priority || "",
      needed_by_date: (((a.needed_by_date || ''))) || '', notes: ((a.notes || '')),
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.resource_name || !profile) return;
    const qty = Number(form.quantity);
    const unitCost = Number(form.unit_cost);
    const payload = {
      resource_name: form.resource_name, resource_type: form.resource_type,
      quantity: qty, unit: form.unit, unit_cost: unitCost, total_cost: qty * unitCost,
      department: form.department, priority: form.priority,
      needed_by_date: form.needed_by_date || null, notes: form.notes || null,
    };
    if (editing) {
      await supabase.from('resource_allocations').update(payload).eq('id', editing.id);
    } else {
      await supabase.from('resource_allocations').insert({ ...payload, requested_by: profile.id });
      await supabase.from('department_activities').insert({
        department: form.department, activity_type: 'resource_request',
        description: `Requested ${qty} ${form.unit} of ${form.resource_name}`, performed_by: profile.id,
      });
    }
    setModalOpen(false);
    loadData();
  };

  const approveAllocation = async (a: ResourceAllocation) => {
    if (!profile) return;
    await supabase.from('resource_allocations').update({ status: 'approved', approved_by: profile.id }).eq('id', a.id);
    await supabase.from('department_activities').insert({
      department: a.department, activity_type: 'resource_approved',
      description: `Approved resource: ${a.resource_name}`, performed_by: profile.id,
    });
    loadData();
  };

  const denyAllocation = async (a: ResourceAllocation) => {
    if (!profile) return;
    await supabase.from('resource_allocations').update({ status: 'denied', approved_by: profile.id }).eq('id', a.id);
    await supabase.from('department_activities').insert({
      department: a.department, activity_type: 'resource_denied',
      description: `Denied resource: ${a.resource_name}`, performed_by: profile.id,
    });
    loadData();
  };

  const markAllocated = async (a: ResourceAllocation) => {
    await supabase.from('resource_allocations').update({ status: 'allocated' }).eq('id', a.id);
    loadData();
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message="Failed to load operations data" onRetry={loadData} />;

  const pendingCount = allocations.filter(a => a.status === 'pending').length;
  const totalValue = allocations.filter(a => a.status === 'allocated').reduce((s, a) => s + (a.total_cost || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Operations & Resource Allocation</h1>
          <p className="text-sm text-earth-500 mt-1">Manage resource requests and track department activities</p>
        </div>
        {isManager && <button onClick={openCreate} className="btn-primary"><Plus className="w-4 h-4" /> Request Resource</button>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard label="Total Requests" value={allocations.length} icon={<Package className="w-6 h-6" />} color="brand" />
        <StatCard label="Pending Approval" value={pendingCount} icon={<Activity className="w-6 h-6" />} color="error" />
        <StatCard label="Allocated Value" value={`KSh ${totalValue.toLocaleString()}`} icon={<DollarSign className="w-6 h-6" />} color="accent" />
        <StatCard label="Departments Active" value={new Set(allocations.map(a => a.department)).size} icon={<Building className="w-6 h-6" />} color="info" />
      </div>

      <div className="flex gap-2 border-b border-earth-100">
        <button onClick={() => setTab('resources')} className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'resources' ? 'border-brand-600 text-brand-700' : 'border-transparent text-earth-500 hover:text-earth-700'}`}>Resource Allocations</button>
        <button onClick={() => setTab('activities')} className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'activities' ? 'border-brand-600 text-brand-700' : 'border-transparent text-earth-500 hover:text-earth-700'}`}>Department Activities</button>
      </div>

      {tab === 'resources' ? (
        <DataTable
          data={allocations}
          columns={[
            { key: 'resource_name', label: 'Resource', sortable: true, sortValue: (a) => a.resource_name, render: (a) => (
              <div><p className="font-medium text-earth-800">{a.resource_name}</p><p className="text-xs text-earth-400">{RESOURCE_TYPE_LABELS[a.resource_type as ResourceType]}</p></div>
            ) },
            { key: 'department', label: 'Department', sortable: true, sortValue: (a) => a.department, render: (a) => (
              <span className="badge bg-earth-100 text-earth-700 border-earth-200">{DEPARTMENT_LABELS[a.department as Department] || a.department}</span>
            ) },
            { key: 'quantity', label: 'Qty / Cost', render: (a) => (
              <div><p className="text-sm text-earth-700">{a.quantity} {a.unit}</p><p className="text-xs text-earth-400">KSh {(a.total_cost || 0).toLocaleString()}</p></div>
            ) },
            { key: 'priority', label: 'Priority', sortable: true, sortValue: (a) => a.priority, render: (a) => {
              const colors: Record<string, string> = { low: 'bg-success-50 text-success-700 border-success-200', medium: 'bg-warning-50 text-warning-700 border-warning-200', high: 'bg-orange-50 text-orange-700 border-orange-200', critical: 'bg-error-50 text-error-700 border-error-200' };
              return <span className={`badge ${colors[a.priority || ""]}`}>{a.priority}</span>;
            } },
            { key: 'needed_by_date', label: 'Needed By', sortable: true, sortValue: (a) => (((a.needed_by_date || ''))) || '', render: (a) => (((a.needed_by_date || ''))) || '—' },
            { key: 'status', label: 'Status', sortable: true, sortValue: (a) => a.status, render: (a) => <StatusBadge status={a.status} /> },
            { key: 'actions', label: 'Actions', render: (a) => (
              <div className="flex items-center gap-1">
                {canAllocate && a.status === 'pending' && (
                  <>
                    <button onClick={() => approveAllocation(a)} className="p-1.5 hover:bg-success-50 rounded text-success-600" title="Approve"><Check className="w-4 h-4" /></button>
                    <button onClick={() => denyAllocation(a)} className="p-1.5 hover:bg-error-50 rounded text-error-600" title="Deny"><X className="w-4 h-4" /></button>
                  </>
                )}
                {canAllocate && a.status === 'approved' && (
                  <button onClick={() => markAllocated(a)} className="p-1.5 hover:bg-info-50 rounded text-info-600" title="Mark Allocated"><Boxes className="w-4 h-4" /></button>
                )}
                {isManager && <button onClick={() => openEdit(a)} className="p-1.5 hover:bg-earth-100 rounded text-earth-500"><Pencil className="w-4 h-4" /></button>}
              </div>
            ) },
          ]}
          emptyMessage="No resource allocations yet"
        />
      ) : activities.length === 0 ? (
        <EmptyState icon={<Activity className="w-12 h-12" />} title="No activities logged" message="Department activities will appear here" />
      ) : (
        <div className="space-y-2">
          {activities.map(act => (
            <div key={act.id} className="card flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-brand-50 flex items-center justify-center flex-shrink-0">
                <Activity className="w-5 h-5 text-brand-600" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-earth-800">{act.description}</p>
                <p className="text-xs text-earth-400">{DEPARTMENT_LABELS[act.department as Department] || act.department} · {act.performer?.full_name || 'Unknown'} · {new Date(act.created_at).toLocaleString()}</p>
              </div>
              <span className="badge bg-earth-50 text-earth-600 border-earth-200 text-xs">{act.activity_type}</span>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Resource Request' : 'New Resource Request'} size="lg">
        <div className="space-y-4">
          <div><label className="label">Resource Name</label><input className="input" value={form.resource_name} onChange={e => setForm({ ...form, resource_name: e.target.value })} placeholder="e.g. Laptops for training" /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Resource Type</label><select className="input" value={form.resource_type} onChange={e => setForm({ ...form, resource_type: e.target.value })}>{Object.entries(RESOURCE_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
            <div><label className="label">Department</label><select className="input" value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} disabled={!canAllocate}>{DEPARTMENTS.map(d => <option key={d} value={d}>{DEPARTMENT_LABELS[d]}</option>)}</select></div>
            <div><label className="label">Quantity</label><input type="number" className="input" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} /></div>
            <div><label className="label">Unit</label><input className="input" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} placeholder="e.g. pieces, kg, hours" /></div>
            <div><label className="label">Unit Cost (KSh)</label><input type="number" className="input" value={form.unit_cost} onChange={e => setForm({ ...form, unit_cost: e.target.value })} /></div>
            <div><label className="label">Priority</label><select className="input" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div>
            <div><label className="label">Needed By</label><input type="date" className="input" value={form.needed_by_date} onChange={e => setForm({ ...form, needed_by_date: e.target.value })} /></div>
          </div>
          <div><label className="label">Notes</label><textarea className="input" rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Additional details..." /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleSave} className="btn-primary">{editing ? 'Update' : 'Submit'} Request</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
