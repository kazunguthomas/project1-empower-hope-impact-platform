import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { StatCard } from '../components/StatCard';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import {
  Plus, Building2, DollarSign, Download, Eye, Pencil, Trash2,
  Megaphone as CampaignIcon, TrendingUp, Target, X,
} from 'lucide-react';
import type { Donor, Donation, Campaign, Profile, Program } from '../types';
import { logAction } from '../lib/audit';
import { canCreate, canUpdate, canDelete } from '../lib/permissions';

type TabKey = 'donors' | 'donations' | 'campaigns';

export function DonorsPage() {
  const { profile } = useAuth();
  const [donors, setDonors] = useState<Donor[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('donors');
  const [showDonorForm, setShowDonorForm] = useState(false);
  const [showDonationForm, setShowDonationForm] = useState(false);
  const [showCampaignForm, setShowCampaignForm] = useState(false);
  const [editingDonor, setEditingDonor] = useState<Donor | null>(null);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [viewDonor, setViewDonor] = useState<Donor | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const results = await Promise.allSettled([
      supabase.from('donors').select('*, profile:profiles(*)').order('created_at', { ascending: false }),
      supabase.from('donations').select('*, donor:donors(*), program:programs(*), campaign:campaigns(*)').order('donation_date', { ascending: false }),
      supabase.from('campaigns').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').order('full_name'),
      supabase.from('programs').select('*').order('name'),
    ]);
    const [dRes, donRes, campRes, pRes, progRes] = results;
    setDonors((dRes.status === 'fulfilled' ? dRes.value.data : []) as Donor[]);
    setDonations((donRes.status === 'fulfilled' ? donRes.value.data : []) as Donation[]);
    setCampaigns((campRes.status === 'fulfilled' ? campRes.value.data : []) as Campaign[]);
    setProfiles((pRes.status === 'fulfilled' ? pRes.value.data : []) as Profile[]);
    setPrograms((progRes.status === 'fulfilled' ? progRes.value.data : []) as Program[]);
    if (results.some(r => r.status === 'rejected')) setError('Failed to load some donor data');
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleDeleteDonor = async (id: string) => {
    if (!confirm('Delete this donor?')) return;
    await supabase.from('donors').delete().eq('id', id);
    await logAction({ userId: profile?.id, action: 'delete', entityType: 'donors', entityId: id });
    loadData();
  };

  const handleDeleteCampaign = async (id: string) => {
    if (!confirm('Delete this campaign?')) return;
    await supabase.from('campaigns').delete().eq('id', id);
    await logAction({ userId: profile?.id, action: 'delete', entityType: 'campaigns', entityId: id });
    loadData();
  };

  const handleExportCSV = () => {
    const rows: string[][] = [
      ['Donor', 'Type', 'Email', 'Phone', 'Total Donated', 'Created At'],
      ...donors.map((d) => [d.organization_name || d.contact_person || '', d.donor_type || '', d.email || '', d.phone || '', String(d.total_donated || 0), new Date(d.created_at).toLocaleDateString()]),
    ];
    downloadCSV(rows, 'donors_export.csv');
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const isStaff = profile && profile.role !== 'donor' && profile.role !== 'beneficiary';
  const canAddDonor = canCreate(profile, 'donors');
  const canEditDonor = canUpdate(profile, 'donors');
  const canDelDonor = canDelete(profile, 'donors');
  const canAddDonation = canCreate(profile, 'donations');
  const canAddCampaign = canCreate(profile, 'campaigns');
  const canEditCampaign = canUpdate(profile, 'campaigns');
  const canDelCampaign = canDelete(profile, 'campaigns');
  const totalDonated = donors.reduce((s, d) => s + (d.total_donated || 0), 0);
  const totalDonations = donations.reduce((s, d) => s + d.amount, 0);
  const activeCampaigns = campaigns.filter((c) => c.status === 'active').length;
  const totalCampaignTarget = campaigns.reduce((s, c) => s + c.target_amount, 0);
  const totalCampaignRaised = campaigns.reduce((s, c) => s + c.raised_amount, 0);

  const tabs: { key: TabKey; label: string; icon: typeof Building2 }[] = [
    { key: 'donors', label: 'Donor Profiles', icon: Building2 },
    { key: 'donations', label: 'Donation Tracking', icon: DollarSign },
    { key: 'campaigns', label: 'Campaigns', icon: CampaignIcon },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Donor Management</h1>
          <p className="text-earth-500 text-sm mt-0.5">{donors.length} donors, KSh {totalDonated.toLocaleString()} total contributed</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExportCSV} className="btn-secondary"><Download className="w-4 h-4" /> Export</button>
          {canAddDonor && <button onClick={() => { setEditingDonor(null); setShowDonorForm(true); }} className="btn-primary"><Plus className="w-4 h-4" /> Add Donor</button>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Donors" value={donors.length} icon={<Building2 className="w-6 h-6" />} color="brand" />
        <StatCard label="Total Donations" value={`KSh ${(totalDonations / 1000).toFixed(0)}K`} icon={<DollarSign className="w-6 h-6" />} color="accent" />
        <StatCard label="Active Campaigns" value={activeCampaigns} icon={<CampaignIcon className="w-6 h-6" />} color="info" />
        <StatCard label="Campaign Progress" value={`${totalCampaignTarget > 0 ? Math.round((totalCampaignRaised / totalCampaignTarget) * 100) : 0}%`} icon={<Target className="w-6 h-6" />} color="brand" />
      </div>

      <div className="flex gap-1 border-b border-earth-100 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${activeTab === tab.key ? 'text-brand-700 border-b-2 border-brand-600' : 'text-earth-500 hover:text-earth-700'}`}>
              <Icon className="w-4 h-4" /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* Donors Tab */}
      {activeTab === 'donors' && (
        <>
          {donors.length === 0 ? (
            <div className="card"><EmptyState icon={<Building2 className="w-8 h-8" />} title="No donors yet" message="Add your first donor to start tracking donations and campaigns." /></div>
          ) : (
            <DataTable
              data={donors}
              columns={[
                { key: 'name', label: 'Donor', sortable: true, sortValue: (d) => d.organization_name || d.contact_person || '', render: (d) => (
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">{(d.organization_name || d.contact_person || '?').charAt(0)}</div>
                    <div><p className="font-medium text-earth-800">{d.organization_name || d.contact_person}</p>{d.contact_person && d.organization_name && <p className="text-xs text-earth-500">{d.contact_person}</p>}</div>
                  </div>
                )},
                { key: 'type', label: 'Type', render: (d) => <span className="badge bg-earth-100 text-earth-700 border-earth-200 capitalize">{d.donor_type}</span> },
                { key: 'email', label: 'Email', render: (d) => d.email || '—' },
                { key: 'phone', label: 'Phone', render: (d) => d.phone || '—' },
                { key: 'total', label: 'Total Donated', sortable: true, sortValue: (d) => d.total_donated || 0, render: (d) => <span className="font-bold text-earth-800">KSh {(d.total_donated || 0).toLocaleString()}</span> },
                { key: 'actions', label: '', render: (d) => (
                  <div className="flex items-center gap-1">
                    <button onClick={(e) => { e.stopPropagation(); setViewDonor(d); }} className="p-1.5 text-earth-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"><Eye className="w-4 h-4" /></button>
                    {canEditDonor && <button onClick={(e) => { e.stopPropagation(); setEditingDonor(d); setShowDonorForm(true); }} className="p-1.5 text-earth-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"><Pencil className="w-4 h-4" /></button>}
                    {canDelDonor && <button onClick={(e) => { e.stopPropagation(); handleDeleteDonor(d.id); }} className="p-1.5 text-earth-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>}
                  </div>
                )},
              ]}
              onRowClick={(d) => setViewDonor(d)}
              emptyMessage="No donors found"
            />
          )}
        </>
      )}

      {/* Donations Tab */}
      {activeTab === 'donations' && (
        <>
          {canAddDonation && <button onClick={() => setShowDonationForm(true)} className="btn-secondary"><Plus className="w-4 h-4" /> Record Donation</button>}
          <DataTable
            data={donations}
            columns={[
              { key: 'donor', label: 'Donor', render: (d) => d.donor?.organization_name || d.donor?.contact_person || 'Anonymous' },
              { key: 'amount', label: 'Amount', sortable: true, sortValue: (d) => d.amount, render: (d) => <span className="font-bold text-earth-800">KSh {d.amount.toLocaleString()}</span> },
              { key: 'type', label: 'Type', render: (d) => <span className="badge bg-earth-100 text-earth-700 border-earth-200 capitalize">{d.donation_type}</span> },
              { key: 'date', label: 'Date', sortable: true, sortValue: (d) => d.donation_date || '', render: (d) => d.donation_date ? new Date(d.donation_date).toLocaleDateString() : '—' },
              { key: 'campaign', label: 'Campaign', render: (d) => d.campaign?.name || '—' },
              { key: 'program', label: 'Program', render: (d) => d.program?.name || '—' },
              { key: 'status', label: 'Status', render: (d) => <StatusBadge status={d.status} /> },
            ]}
            emptyMessage="No donations recorded"
          />
        </>
      )}

      {/* Campaigns Tab */}
      {activeTab === 'campaigns' && (
        <>
          {canAddCampaign && <button onClick={() => { setEditingCampaign(null); setShowCampaignForm(true); }} className="btn-secondary"><Plus className="w-4 h-4" /> New Campaign</button>}
          {campaigns.length === 0 ? (
            <div className="card"><EmptyState icon={<CampaignIcon className="w-8 h-8" />} title="No campaigns yet" message="Create fundraising campaigns to track targets and progress." /></div>
          ) : (
            <div className="space-y-3">
              {campaigns.map((camp) => {
                const progress = camp.target_amount > 0 ? Math.min(100, Math.round((camp.raised_amount / camp.target_amount) * 100)) : 0;
                const campDonations = donations.filter((d) => d.campaign_id === camp.id);
                return (
                  <div key={camp.id} className="card p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="font-bold text-earth-800">{camp.name}</h3>
                        {camp.description && <p className="text-sm text-earth-500 mt-0.5">{camp.description}</p>}
                        <p className="text-xs text-earth-400 mt-1">
                          {camp.campaign_type && <span className="capitalize">{camp.campaign_type}</span>}
                          {camp.start_date && ` · ${new Date(camp.start_date).toLocaleDateString()}`}
                          {camp.end_date && ` → ${new Date(camp.end_date).toLocaleDateString()}`}
                          {campDonations.length > 0 && ` · ${campDonations.length} donations`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={camp.status} />
                        {isStaff && (
                          <div className="flex items-center gap-1">
                            {canEditCampaign && <button onClick={() => { setEditingCampaign(camp); setShowCampaignForm(true); }} className="p-1.5 text-earth-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"><Pencil className="w-3.5 h-3.5" /></button>}
                            {canDelCampaign && <button onClick={() => handleDeleteCampaign(camp.id)} className="p-1.5 text-earth-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-earth-500">Progress</span>
                          <span className="font-medium text-earth-700">KSh {camp.raised_amount.toLocaleString()} / {camp.target_amount.toLocaleString()} ({progress}%)</span>
                        </div>
                        <div className="h-2.5 bg-earth-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-500 ${progress >= 100 ? 'bg-success-500' : progress >= 50 ? 'bg-brand-500' : 'bg-warning-500'}`} style={{ width: `${Math.max(progress, 2)}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Modals */}
      {showDonorForm && <DonorFormModal donor={editingDonor} profiles={profiles} onClose={() => { setShowDonorForm(false); setEditingDonor(null); }} onSaved={() => { setShowDonorForm(false); setEditingDonor(null); loadData(); }} />}
      {showDonationForm && <DonationFormModal donors={donors} campaigns={campaigns} programs={programs} recordedBy={profile?.id} onClose={() => setShowDonationForm(false)} onSaved={() => { setShowDonationForm(false); loadData(); }} />}
      {showCampaignForm && <CampaignFormModal campaign={editingCampaign} managedBy={profile?.id} onClose={() => { setShowCampaignForm(false); setEditingCampaign(null); }} onSaved={() => { setShowCampaignForm(false); setEditingCampaign(null); loadData(); }} />}
      {viewDonor && <DonorDetailModal donor={viewDonor} donations={donations.filter((d) => d.donor_id === viewDonor.id)} onClose={() => setViewDonor(null)} />}
    </div>
  );
}

function downloadCSV(rows: string[][], filename: string) {
  const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.click();
  URL.revokeObjectURL(url);
}

function DonorFormModal({ donor, profiles, onClose, onSaved }: {
  donor: Donor | null; profiles: Profile[]; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    profile_id: donor?.profile_id || '', organization_name: donor?.organization_name || '',
    contact_person: donor?.contact_person || '', email: donor?.email || '', phone: donor?.phone || '',
    address: donor?.address || '', donor_type: donor?.donor_type || 'individual', notes: donor?.notes || '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setError(null);
    const payload = {
      profile_id: form.profile_id || null, organization_name: form.organization_name || null,
      contact_person: form.contact_person || null, email: form.email || null, phone: form.phone || null,
      address: form.address || null, donor_type: form.donor_type, notes: form.notes || null,
    };
    const { error: upsertError } = donor
      ? await supabase.from('donors').update(payload).eq('id', donor.id)
      : await supabase.from('donors').insert(payload);
    if (upsertError) { setError(upsertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title={donor ? 'Edit Donor' : 'Add Donor'}>
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Link to User (optional)</label><select value={form.profile_id} onChange={(e) => setForm({ ...form, profile_id: e.target.value })} className="input"><option value="">None</option>{profiles.filter(p => p.role === 'donor').map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select></div>
        <div><label className="label">Donor Type *</label><select value={form.donor_type} onChange={(e) => setForm({ ...form, donor_type: e.target.value })} className="input"><option value="individual">Individual</option><option value="organization">Organization</option><option value="corporate">Corporate</option><option value="foundation">Foundation</option></select></div>
        <div><label className="label">Organization Name</label><input value={form.organization_name} onChange={(e) => setForm({ ...form, organization_name: e.target.value })} className="input" /></div>
        <div><label className="label">Contact Person</label><input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} className="input" /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" /></div>
          <div><label className="label">Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input" /></div>
        </div>
        <div><label className="label">Address</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="input" /></div>
        <div><label className="label">Notes</label><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : donor ? 'Save Changes' : 'Add Donor'}</button></div>
      </form>
    </Modal>
  );
}

function DonationFormModal({ donors, campaigns, programs, recordedBy, onClose, onSaved }: {
  donors: Donor[]; campaigns: Campaign[]; programs: Program[]; recordedBy?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    donor_id: '', amount: '', donation_type: 'cash', donation_date: new Date().toISOString().slice(0, 10),
    payment_method: '', reference_number: '', program_id: '', campaign_id: '', notes: '', status: 'completed',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const { error: insertError } = await supabase.from('donations').insert({
      donor_id: form.donor_id || null, amount: parseFloat(form.amount) || 0, donation_type: form.donation_type,
      donation_date: form.donation_date, payment_method: form.payment_method || null,
      reference_number: form.reference_number || null, program_id: form.program_id || null,
      campaign_id: form.campaign_id || null, notes: form.notes || null, status: form.status,
      recorded_by: recordedBy || null,
    });
    if (insertError) { setError(insertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Record Donation">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Donor *</label><select required value={form.donor_id} onChange={(e) => setForm({ ...form, donor_id: e.target.value })} className="input"><option value="">Select</option>{donors.map((d) => <option key={d.id} value={d.id}>{d.organization_name || d.contact_person || 'Unknown'}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Amount (KSh) *</label><input type="number" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input" /></div>
          <div><label className="label">Type</label><select value={form.donation_type} onChange={(e) => setForm({ ...form, donation_type: e.target.value })} className="input"><option value="cash">Cash</option><option value="in_kind">In-Kind</option><option value="pledge">Pledge</option><option value="grant">Grant</option></select></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Date</label><input type="date" value={form.donation_date} onChange={(e) => setForm({ ...form, donation_date: e.target.value })} className="input" /></div>
          <div><label className="label">Payment Method</label><input value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input" placeholder="M-Pesa, Bank, Cheque" /></div>
        </div>
        <div><label className="label">Reference Number</label><input value={form.reference_number} onChange={(e) => setForm({ ...form, reference_number: e.target.value })} className="input" /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Campaign</label><select value={form.campaign_id} onChange={(e) => setForm({ ...form, campaign_id: e.target.value })} className="input"><option value="">None</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="label">Program</label><select value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })} className="input"><option value="">None</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        </div>
        <div><label className="label">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input"><option value="completed">Completed</option><option value="pending">Pending</option><option value="pledged">Pledged</option><option value="failed">Failed</option></select></div>
        <div><label className="label">Notes</label><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Record Donation'}</button></div>
      </form>
    </Modal>
  );
}

function CampaignFormModal({ campaign, managedBy, onClose, onSaved }: {
  campaign: Campaign | null; managedBy?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: campaign?.name || '', description: campaign?.description || '',
    campaign_type: campaign?.campaign_type || 'general', target_amount: campaign?.target_amount?.toString() || '0',
    raised_amount: campaign?.raised_amount?.toString() || '0', start_date: campaign?.start_date || '',
    end_date: campaign?.end_date || '', status: campaign?.status || 'planning', notes: campaign?.notes || '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const payload = {
      name: form.name, description: form.description || null, campaign_type: form.campaign_type,
      target_amount: parseFloat(form.target_amount) || 0, raised_amount: parseFloat(form.raised_amount) || 0,
      start_date: form.start_date || null, end_date: form.end_date || null, status: form.status,
      managed_by: managedBy || null, notes: form.notes || null,
    };
    const { error: upsertError } = campaign
      ? await supabase.from('campaigns').update(payload).eq('id', campaign.id)
      : await supabase.from('campaigns').insert(payload);
    if (upsertError) { setError(upsertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title={campaign ? 'Edit Campaign' : 'New Campaign'}>
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Campaign Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" /></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Type</label><select value={form.campaign_type} onChange={(e) => setForm({ ...form, campaign_type: e.target.value })} className="input"><option value="general">General</option><option value="emergency">Emergency</option><option value="project">Project</option><option value="scholarship">Scholarship</option><option value="capital">Capital</option></select></div>
          <div><label className="label">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input"><option value="planning">Planning</option><option value="active">Active</option><option value="completed">Completed</option><option value="suspended">Suspended</option><option value="cancelled">Cancelled</option></select></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Target Amount (KSh)</label><input type="number" value={form.target_amount} onChange={(e) => setForm({ ...form, target_amount: e.target.value })} className="input" /></div>
          <div><label className="label">Raised Amount (KSh)</label><input type="number" value={form.raised_amount} onChange={(e) => setForm({ ...form, raised_amount: e.target.value })} className="input" /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Start Date</label><input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="input" /></div>
          <div><label className="label">End Date</label><input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="input" /></div>
        </div>
        <div><label className="label">Notes</label><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : campaign ? 'Save Changes' : 'Create Campaign'}</button></div>
      </form>
    </Modal>
  );
}

function DonorDetailModal({ donor, donations, onClose }: {
  donor: Donor; donations: Donation[]; onClose: () => void;
}) {
  const total = donations.reduce((s, d) => s + d.amount, 0);
  return (
    <Modal open onClose={onClose} title={donor.organization_name || donor.contact_person || 'Donor'}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><span className="text-earth-500">Type:</span> <span className="font-medium text-earth-800 capitalize">{donor.donor_type}</span></div>
          <div><span className="text-earth-500">Total Donated:</span> <span className="font-bold text-earth-800">KSh {(donor.total_donated || 0).toLocaleString()}</span></div>
          <div><span className="text-earth-500">Email:</span> <span className="font-medium text-earth-800">{donor.email || '—'}</span></div>
          <div><span className="text-earth-500">Phone:</span> <span className="font-medium text-earth-800">{donor.phone || '—'}</span></div>
          {donor.address && <div className="col-span-2"><span className="text-earth-500">Address:</span> <span className="font-medium text-earth-800">{donor.address}</span></div>}
        </div>
        {donor.notes && <div><p className="text-xs font-semibold text-earth-600 mb-1">Notes</p><p className="text-sm text-earth-700">{donor.notes}</p></div>}
        <div>
          <p className="text-xs font-semibold text-earth-600 mb-2">Funding History ({donations.length} donations · KSh {total.toLocaleString()})</p>
          {donations.length === 0 ? <p className="text-sm text-earth-400">No donations recorded</p> : (
            <div className="space-y-1">{donations.map((d) => (
              <div key={d.id} className="flex items-center justify-between text-sm py-1.5 border-b border-earth-50 last:border-0">
                <div>
                  <span className="text-earth-600">{d.donation_date ? new Date(d.donation_date).toLocaleDateString() : '—'}</span>
                  <span className="text-xs text-earth-400 ml-2 capitalize">{d.donation_type}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-earth-800">KSh {d.amount.toLocaleString()}</span>
                  <StatusBadge status={d.status} />
                </div>
              </div>
            ))}</div>
          )}
        </div>
      </div>
    </Modal>
  );
}
