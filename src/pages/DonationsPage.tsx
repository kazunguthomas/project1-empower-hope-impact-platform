import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { ErrorState, EmptyState } from '../components/Loading';
import { Plus, DollarSign, Calendar, TrendingUp } from 'lucide-react';
import type { Donation, Donor, Program, DonationType } from '../types';

export function DonationsPage() {
  const { profile } = useAuth();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [dRes, donorRes, progRes] = await Promise.all([
      supabase.from('donations').select('*, donor:donors(*), program:programs(*)').order('donation_date', { ascending: false }),
      supabase.from('donors').select('*').order('organization_name'),
      supabase.from('programs').select('*').order('name'),
    ]);
    if (dRes.error) { setError(dRes.error.message); setLoading(false); return; }
    if (donorRes.error) { setError(donorRes.error.message); setLoading(false); return; }
    if (progRes.error) { setError(progRes.error.message); setLoading(false); return; }
    setDonations((dRes.data || []) as Donation[]);
    setDonors((donorRes.data || []) as Donor[]);
    setPrograms((progRes.data || []) as Program[]);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const isStaff = profile && profile.role !== 'donor' && profile.role !== 'beneficiary';
  const totalAmount = donations.reduce((s, d) => s + d.amount, 0);
  const monthlyAmount = donations.filter(d => d.donation_type === 'recurring').reduce((s, d) => s + d.amount, 0);

  if (error) return <ErrorState message={error} onRetry={loadData} />;
  if (loading) return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold text-earth-800">Donations</h1></div>
      <div className="card p-6"><div className="animate-pulse space-y-3"><div className="h-4 bg-earth-100 rounded w-1/4" /><div className="h-10 bg-earth-100 rounded" /><div className="h-10 bg-earth-100 rounded" /></div></div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-earth-800">Donations</h1><p className="text-earth-500 text-sm mt-0.5">{donations.length} donations recorded</p></div>
        {isStaff && <button onClick={() => setShowForm(true)} className="btn-primary"><Plus className="w-4 h-4" /> Record Donation</button>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-brand-50 rounded-lg"><DollarSign className="w-5 h-5 text-brand-600" /></div><div><p className="text-sm text-earth-500">Total Donations</p><p className="text-xl font-bold text-earth-800">KSh {totalAmount.toLocaleString()}</p></div></div>
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-accent-50 rounded-lg"><TrendingUp className="w-5 h-5 text-accent-600" /></div><div><p className="text-sm text-earth-500">Recurring</p><p className="text-xl font-bold text-earth-800">KSh {monthlyAmount.toLocaleString()}</p></div></div>
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-info-50 rounded-lg"><Calendar className="w-5 h-5 text-info-600" /></div><div><p className="text-sm text-earth-500">Total Donors</p><p className="text-xl font-bold text-earth-800">{new Set(donations.map(d => d.donor_id)).size}</p></div></div>
      </div>

      {donations.length === 0 ? (
        <div className="card"><EmptyState icon={<DollarSign className="w-8 h-8" />} title="No donations recorded" message="Record your first donation to start tracking contributions." /></div>
      ) : (
        <DataTable
          data={donations}
          columns={[
            { key: 'donor', label: 'Donor', sortable: true, sortValue: (d) => d.donor?.organization_name || d.donor?.contact_person || '', render: (d) => d.donor?.organization_name || d.donor?.contact_person || '—' },
            { key: 'amount', label: 'Amount', sortable: true, sortValue: (d) => d.amount, render: (d) => <span className="font-semibold text-brand-700">KSh {d.amount.toLocaleString()}</span> },
            { key: 'type', label: 'Type', render: (d) => <span className="badge bg-earth-100 text-earth-700 border-earth-200">{d.donation_type.replace(/_/g, ' ')}</span> },
            { key: 'program', label: 'Program', render: (d) => d.program?.name || 'General' },
            { key: 'date', label: 'Date', sortable: true, sortValue: (d) => d.donation_date, render: (d) => d.donation_date },
            { key: 'status', label: 'Status', render: (d) => <StatusBadge status={d.status} /> },
          ]}
          emptyMessage="No donations recorded"
        />
      )}

      {showForm && <DonationFormModal donors={donors} programs={programs} recordedBy={profile?.id} onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); loadData(); }} />}
    </div>
  );
}

function DonationFormModal({ donors, programs, recordedBy, onClose, onSaved }: {
  donors: Donor[]; programs: Program[]; recordedBy?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ donor_id: '', program_id: '', amount: '', donation_type: 'one_time' as DonationType, donation_date: '', payment_method: '', reference_number: '', purpose: '', status: 'completed' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase.from('donations').insert({
      donor_id: form.donor_id, program_id: form.program_id || null, amount: parseFloat(form.amount) || 0,
      donation_type: form.donation_type, donation_date: form.donation_date || null, payment_method: form.payment_method || null,
      reference_number: form.reference_number || null, purpose: form.purpose || null, status: form.status, recorded_by: recordedBy || null,
    });
    if (error) { setError(error.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Record Donation">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Donor *</label><select required value={form.donor_id} onChange={(e) => setForm({ ...form, donor_id: e.target.value })} className="input"><option value="">Select donor</option>{donors.map((d) => <option key={d.id} value={d.id}>{d.organization_name || d.contact_person}</option>)}</select></div>
        <div><label className="label">Program</label><select value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })} className="input"><option value="">General (no specific program)</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Amount (KSh) *</label><input type="number" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input" /></div>
          <div><label className="label">Donation Type</label><select value={form.donation_type} onChange={(e) => setForm({ ...form, donation_type: e.target.value as DonationType })} className="input"><option value="one_time">One-time</option><option value="recurring">Recurring</option><option value="in_kind">In-kind</option><option value="grant">Grant</option></select></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Donation Date</label><input type="date" value={form.donation_date} onChange={(e) => setForm({ ...form, donation_date: e.target.value })} className="input" /></div>
          <div><label className="label">Payment Method</label><input value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input" placeholder="e.g. M-Pesa, Bank" /></div>
        </div>
        <div><label className="label">Reference Number</label><input value={form.reference_number} onChange={(e) => setForm({ ...form, reference_number: e.target.value })} className="input" /></div>
        <div><label className="label">Purpose</label><input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="input" /></div>
        <div><label className="label">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input"><option value="completed">Completed</option><option value="pending">Pending</option><option value="failed">Failed</option></select></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Record Donation'}</button></div>
      </form>
    </Modal>
  );
}
