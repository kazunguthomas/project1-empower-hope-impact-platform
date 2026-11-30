import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/Badges';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { Plus, Search, Building2, Handshake, Wallet, Users, Mail, Phone, Calendar, FileText, ChevronRight } from 'lucide-react';
import type { Partner, PartnerType, VocationalCourse } from '../types';
import { PARTNER_TYPE_LABELS, KNOWN_PARTNERS } from '../types';

const STAFF_ROLES = ['super_admin', 'executive', 'program_manager', 'field_officer', 'community_manager', 'finance_manager', 'admin_manager', 'operations_manager'];

export function PartnersPage() {
  const { profile } = useAuth();
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const loadPartners = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from('partners').select('*').order('created_at', { ascending: false });

      if (typeFilter !== 'all') query = query.eq('partner_type', typeFilter);
      if (statusFilter !== 'all') query = query.eq('status', statusFilter);
      if (search.trim()) {
        query = query.or(`name.ilike.%${search}%,contact_person.ilike.%${search}%,email.ilike.%${search}%`);
      }

      const { data, error: queryError } = await query;
      if (queryError) throw queryError;
      setPartners((data || []) as Partner[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load partners');
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter]);

  useEffect(() => { loadPartners(); }, [loadPartners]);

  const handleRowClick = (p: Partner) => {
    setSelectedPartner(p);
    setShowDetail(true);
  };

  const isStaff = profile && STAFF_ROLES.includes(profile.role);

  const activePartners = partners.filter((p) => p.status === 'active').length;
  const totalContributions = partners.reduce((s, p) => s + (p.total_contribution || 0), 0);
  const partnerTypesCount = new Set(partners.map((p) => p.partner_type)).size;

  if (loading && partners.length === 0) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadPartners} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Partner Management</h1>
          <p className="text-earth-500 text-sm mt-0.5">{partners.length} partners, KSh {totalContributions.toLocaleString()} total contributions</p>
        </div>
        {isStaff && (
          <button onClick={() => setShowForm(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Partner
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Partners" value={partners.length} icon={<Building2 className="w-5 h-5" />} color="brand" />
        <StatCard label="Active Partners" value={activePartners} icon={<Handshake className="w-5 h-5" />} color="accent" />
        <StatCard label="Total Contributions" value={`KSh ${totalContributions.toLocaleString()}`} icon={<Wallet className="w-5 h-5" />} color="info" />
        <StatCard label="Partner Types" value={partnerTypesCount} icon={<Users className="w-5 h-5" />} color="accent" />
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
          <input
            type="text"
            placeholder="Search by name, contact, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input md:w-48">
          <option value="all">All Types</option>
          {Object.entries(PARTNER_TYPE_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input md:w-40">
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="pending">Pending</option>
          <option value="suspended">Suspended</option>
          <option value="terminated">Terminated</option>
        </select>
      </div>

      {partners.length === 0 && !loading ? (
        <div className="card">
          <EmptyState
            icon={<Building2 className="w-8 h-8" />}
            title="No partners found"
            message="Try adjusting your filters or add a new partner to get started."
          />
        </div>
      ) : (
        <DataTable
          data={partners}
          columns={[
            { key: 'name', label: 'Partner', sortable: true, sortValue: (p) => p.name, render: (p) => (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-medium text-earth-800">{p.name}</p>
                  {p.contact_person && <p className="text-xs text-earth-500">{p.contact_person}</p>}
                </div>
              </div>
            )},
            { key: 'partner_type', label: 'Type', render: (p) => (
              <span className="badge bg-brand-50 text-brand-700 border-brand-200">
                {PARTNER_TYPE_LABELS[p.partner_type] || p.partner_type}
              </span>
            )},
            { key: 'category', label: 'Category', render: (p) => p.category || '—' },
            { key: 'contact', label: 'Contact', render: (p) => (
              <div className="space-y-0.5">
                {p.email && <p className="text-xs text-earth-600 flex items-center gap-1"><Mail className="w-3 h-3" />{p.email}</p>}
                {p.phone && <p className="text-xs text-earth-600 flex items-center gap-1"><Phone className="w-3 h-3" />{p.phone}</p>}
                {!p.email && !p.phone && <span className="text-earth-400">—</span>}
              </div>
            )},
            { key: 'status', label: 'Status', render: (p) => <StatusBadge status={p.status} /> },
            { key: 'dates', label: 'Partnership', render: (p) => (
              <div className="text-xs text-earth-600">
                <p>{p.partnership_start_date || '—'}</p>
                {p.partnership_end_date && <p className="text-earth-400">to {p.partnership_end_date}</p>}
              </div>
            )},
            { key: 'action', label: '', render: () => <ChevronRight className="w-4 h-4 text-earth-400" /> },
          ]}
          onRowClick={handleRowClick}
          loading={loading}
          emptyMessage="No partners match your filters"
        />
      )}

      {showForm && (
        <PartnerFormModal
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); loadPartners(); }}
        />
      )}

      {showDetail && selectedPartner && (
        <PartnerDetailModal
          partner={selectedPartner}
          onClose={() => { setShowDetail(false); setSelectedPartner(null); }}
        />
      )}
    </div>
  );
}

function PartnerFormModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '', partner_type: 'ngo' as PartnerType, category: '', contact_person: '',
    email: '', phone: '', address: '', partnership_start_date: '', partnership_end_date: '',
    status: 'active', focus_areas: '', total_contribution: '', notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { error: insertError } = await supabase.from('partners').insert({
      name: form.name,
      partner_type: form.partner_type,
      category: form.category || null,
      contact_person: form.contact_person || null,
      email: form.email || null,
      phone: form.phone || null,
      address: form.address || null,
      partnership_start_date: form.partnership_start_date || null,
      partnership_end_date: form.partnership_end_date || null,
      status: form.status,
      focus_areas: form.focus_areas || null,
      total_contribution: form.total_contribution ? parseFloat(form.total_contribution) : 0,
      notes: form.notes || null,
    });

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
    } else {
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="Add Partner" size="lg">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Name *</label>
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Partner Type</label>
            <select value={form.partner_type} onChange={(e) => setForm({ ...form, partner_type: e.target.value as PartnerType })} className="input">
              {Object.entries(PARTNER_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Category</label>
            <input list="known-partners-list" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input" placeholder="Select or type a category" />
            <datalist id="known-partners-list">
              {KNOWN_PARTNERS.map((p) => <option key={p} value={p} />)}
            </datalist>
          </div>
        </div>
        <div>
          <label className="label">Contact Person</label>
          <input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} className="input" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input" placeholder="+254..." />
          </div>
        </div>
        <div>
          <label className="label">Address</label>
          <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="input" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Partnership Start Date</label>
            <input type="date" value={form.partnership_start_date} onChange={(e) => setForm({ ...form, partnership_start_date: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Partnership End Date</label>
            <input type="date" value={form.partnership_end_date} onChange={(e) => setForm({ ...form, partnership_end_date: e.target.value })} className="input" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="pending">Pending</option>
              <option value="suspended">Suspended</option>
              <option value="terminated">Terminated</option>
            </select>
          </div>
          <div>
            <label className="label">Total Contribution (KSh)</label>
            <input type="number" value={form.total_contribution} onChange={(e) => setForm({ ...form, total_contribution: e.target.value })} className="input" />
          </div>
        </div>
        <div>
          <label className="label">Focus Areas</label>
          <input value={form.focus_areas} onChange={(e) => setForm({ ...form, focus_areas: e.target.value })} className="input" placeholder="e.g. Education, Health, Livelihoods" />
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Add Partner'}</button>
        </div>
      </form>
    </Modal>
  );
}

function PartnerDetailModal({ partner, onClose }: { partner: Partner; onClose: () => void }) {
  const [courses, setCourses] = useState<VocationalCourse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDetail() {
      const { data } = await supabase
        .from('vocational_courses')
        .select('*')
        .eq('partner_id', partner.id)
        .order('name');
      setCourses((data || []) as VocationalCourse[]);
      setLoading(false);
    }
    loadDetail();
  }, [partner.id]);

  return (
    <Modal open onClose={onClose} title="Partner Details" size="lg">
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center">
            <Building2 className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-earth-800">{partner.name}</h3>
            <div className="flex items-center gap-2 mt-1">
              <span className="badge bg-brand-50 text-brand-700 border-brand-200">
                {PARTNER_TYPE_LABELS[partner.partner_type] || partner.partner_type}
              </span>
              <StatusBadge status={partner.status} />
            </div>
          </div>
        </div>

        {/* Info grid */}
        <div className="grid grid-cols-2 gap-4">
          <InfoItem icon={<Users className="w-4 h-4" />} label="Contact Person" value={partner.contact_person || '—'} />
          <InfoItem icon={<Mail className="w-4 h-4" />} label="Email" value={partner.email || '—'} />
          <InfoItem icon={<Phone className="w-4 h-4" />} label="Phone" value={partner.phone || '—'} />
          <InfoItem icon={<FileText className="w-4 h-4" />} label="Category" value={partner.category || '—'} />
          <InfoItem icon={<Calendar className="w-4 h-4" />} label="Partnership Start" value={partner.partnership_start_date || '—'} />
          <InfoItem icon={<Calendar className="w-4 h-4" />} label="Partnership End" value={partner.partnership_end_date || '—'} />
          <InfoItem icon={<Wallet className="w-4 h-4" />} label="Total Contribution" value={`KSh ${(partner.total_contribution || 0).toLocaleString()}`} />
          <InfoItem icon={<FileText className="w-4 h-4" />} label="Address" value={partner.address || '—'} />
        </div>

        {partner.focus_areas && (
          <div className="card p-4 bg-earth-50">
            <h4 className="text-sm font-semibold text-earth-700 mb-1">Focus Areas</h4>
            <p className="text-sm text-earth-600">{partner.focus_areas}</p>
          </div>
        )}

        {partner.notes && (
          <div className="card p-4 bg-earth-50">
            <h4 className="text-sm font-semibold text-earth-700 mb-1">Notes</h4>
            <p className="text-sm text-earth-600">{partner.notes}</p>
          </div>
        )}

        {/* Linked Vocational Courses */}
        <div>
          <h4 className="text-sm font-semibold text-earth-700 mb-2">Linked Vocational Courses ({courses.length})</h4>
          {loading ? (
            <div className="flex justify-center py-4"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-600" /></div>
          ) : courses.length === 0 ? (
            <p className="text-sm text-earth-400">No vocational courses linked to this partner.</p>
          ) : (
            <div className="space-y-2">
              {courses.map((c) => (
                <div key={c.id} className="card p-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-earth-700">{c.name}</p>
                    <p className="text-xs text-earth-500">{c.category || 'Uncategorized'}</p>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="text-earth-400 mt-0.5">{icon}</div>
      <div>
        <p className="text-xs text-earth-500">{label}</p>
        <p className="text-sm font-medium text-earth-700">{value}</p>
      </div>
    </div>
  );
}
