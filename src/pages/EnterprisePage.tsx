import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { StatCard } from '../components/StatCard';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import {
  Plus, Briefcase, DollarSign, GraduationCap, BarChart3, TrendingUp,
  TrendingDown, Pencil, Trash2, Download, Eye, X,
} from 'lucide-react';
import type { Enterprise, EnterpriseTraining, EnterpriseFunding, EnterprisePerformance, Beneficiary } from '../types';

type TabKey = 'enterprises' | 'training' | 'funding' | 'performance';

export function EnterprisePage() {
  const { profile } = useAuth();
  const [enterprises, setEnterprises] = useState<Enterprise[]>([]);
  const [trainings, setTrainings] = useState<EnterpriseTraining[]>([]);
  const [fundings, setFundings] = useState<EnterpriseFunding[]>([]);
  const [performances, setPerformances] = useState<EnterprisePerformance[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('enterprises');
  const [showEntForm, setShowEntForm] = useState(false);
  const [showTrainingForm, setShowTrainingForm] = useState(false);
  const [showFundingForm, setShowFundingForm] = useState(false);
  const [showPerfForm, setShowPerfForm] = useState(false);
  const [editingEnt, setEditingEnt] = useState<Enterprise | null>(null);
  const [viewEnt, setViewEnt] = useState<Enterprise | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const results = await Promise.allSettled([
      supabase.from('enterprises').select('*, beneficiary:beneficiaries(*)').order('created_at', { ascending: false }),
      supabase.from('enterprise_training').select('*, enterprise:enterprises(*)').order('training_date', { ascending: false }),
      supabase.from('enterprise_funding').select('*, enterprise:enterprises(*)').order('funding_date', { ascending: false }),
      supabase.from('enterprise_performance').select('*, enterprise:enterprises(*)').order('created_at', { ascending: false }),
      supabase.from('beneficiaries').select('*').order('first_name'),
    ]);
    const [entRes, trainRes, fundRes, perfRes, benRes] = results;
    setEnterprises((entRes.status === 'fulfilled' ? entRes.value.data : []) as Enterprise[]);
    setTrainings((trainRes.status === 'fulfilled' ? trainRes.value.data : []) as EnterpriseTraining[]);
    setFundings((fundRes.status === 'fulfilled' ? fundRes.value.data : []) as EnterpriseFunding[]);
    setPerformances((perfRes.status === 'fulfilled' ? perfRes.value.data : []) as EnterprisePerformance[]);
    setBeneficiaries((benRes.status === 'fulfilled' ? benRes.value.data : []) as Beneficiary[]);
    if (results.some(r => r.status === 'rejected')) setError('Failed to load some enterprise data');
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleDeleteEnt = async (id: string) => {
    if (!confirm('Delete this enterprise and all related records?')) return;
    await supabase.from('enterprise_performance').delete().eq('enterprise_id', id);
    await supabase.from('enterprise_training').delete().eq('enterprise_id', id);
    await supabase.from('enterprise_funding').delete().eq('enterprise_id', id);
    await supabase.from('enterprises').delete().eq('id', id);
    loadData();
  };

  const handleExportCSV = () => {
    const rows: string[][] = [
      ['Business', 'Sector', 'Location', 'Status', 'Type', 'Registration', 'Start Date'],
      ...enterprises.map((e) => [e.business_name, e.sector || '', e.location || '', e.status, e.business_type || '', e.registration_number || '', e.start_date || '']),
    ];
    downloadCSV(rows, 'enterprises_export.csv');
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const isStaff = profile && profile.role !== 'donor' && profile.role !== 'beneficiary';
  const totalFunding = fundings.reduce((s, f) => s + f.amount, 0);
  const totalRevenue = performances.reduce((s, p) => s + p.revenue, 0);
  const avgGrowth = performances.length > 0 ? Math.round(performances.reduce((s, p) => s + p.growth_percentage, 0) / performances.length) : 0;

  const tabs: { key: TabKey; label: string; icon: typeof Briefcase }[] = [
    { key: 'enterprises', label: 'Businesses', icon: Briefcase },
    { key: 'training', label: 'Training', icon: GraduationCap },
    { key: 'funding', label: 'Funding', icon: DollarSign },
    { key: 'performance', label: 'Monitoring', icon: BarChart3 },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Enterprise Development</h1>
          <p className="text-earth-500 text-sm mt-0.5">{enterprises.length} enterprises, KSh {totalFunding.toLocaleString()} total funding</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExportCSV} className="btn-secondary"><Download className="w-4 h-4" /> Export</button>
          {isStaff && <button onClick={() => { setEditingEnt(null); setShowEntForm(true); }} className="btn-primary"><Plus className="w-4 h-4" /> Register Enterprise</button>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Enterprises" value={enterprises.length} icon={<Briefcase className="w-6 h-6" />} color="brand" />
        <StatCard label="Total Funding" value={`KSh ${(totalFunding / 1000).toFixed(0)}K`} icon={<DollarSign className="w-6 h-6" />} color="accent" />
        <StatCard label="Training Programs" value={trainings.length} icon={<GraduationCap className="w-6 h-6" />} color="info" />
        <StatCard label="Avg Growth" value={`${avgGrowth}%`} icon={avgGrowth >= 0 ? <TrendingUp className="w-6 h-6" /> : <TrendingDown className="w-6 h-6" />} color="brand" />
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

      {/* Enterprises Tab */}
      {activeTab === 'enterprises' && (
        <>
          {enterprises.length === 0 ? (
            <div className="card"><EmptyState icon={<Briefcase className="w-8 h-8" />} title="No enterprises registered" message="Register your first enterprise to start tracking business development." /></div>
          ) : (
            <div className="space-y-3">
              {enterprises.map((ent) => {
                const entFunding = fundings.filter((f) => f.enterprise_id === ent.id);
                const entTraining = trainings.filter((t) => t.enterprise_id === ent.id);
                const entPerf = performances.filter((p) => p.enterprise_id === ent.id);
                const latestPerf = entPerf.sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
                return (
                  <div key={ent.id} className="card p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="font-bold text-earth-800">{ent.business_name}</h3>
                        <p className="text-sm text-earth-500 mt-0.5">
                          {ent.beneficiary ? `${ent.beneficiary.first_name} ${ent.beneficiary.last_name}` : 'Unassigned'}
                          {ent.sector && ` · ${ent.sector}`}
                          {ent.location && ` · ${ent.location}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={ent.status} />
                        {isStaff && (
                          <div className="flex items-center gap-1">
                            <button onClick={() => setViewEnt(ent)} className="p-1.5 text-earth-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"><Eye className="w-3.5 h-3.5" /></button>
                            <button onClick={() => { setEditingEnt(ent); setShowEntForm(true); }} className="p-1.5 text-earth-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                            <button onClick={() => handleDeleteEnt(ent.id)} className="p-1.5 text-earth-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        )}
                      </div>
                    </div>
                    {ent.description && <p className="text-sm text-earth-600 mb-3">{ent.description}</p>}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                      <div className="bg-earth-50 rounded-lg p-2.5">
                        <p className="text-xs text-earth-500">Funding</p>
                        <p className="font-bold text-earth-800">KSh {entFunding.reduce((s, f) => s + f.amount, 0).toLocaleString()}</p>
                      </div>
                      <div className="bg-earth-50 rounded-lg p-2.5">
                        <p className="text-xs text-earth-500">Training</p>
                        <p className="font-bold text-earth-800">{entTraining.length} programs</p>
                      </div>
                      <div className="bg-earth-50 rounded-lg p-2.5">
                        <p className="text-xs text-earth-500">Latest Revenue</p>
                        <p className="font-bold text-earth-800">{latestPerf ? `KSh ${latestPerf.revenue.toLocaleString()}` : '—'}</p>
                      </div>
                      <div className="bg-earth-50 rounded-lg p-2.5">
                        <p className="text-xs text-earth-500">Growth</p>
                        <p className={`font-bold ${latestPerf ? (latestPerf.growth_percentage >= 0 ? 'text-success-600' : 'text-error-600') : 'text-earth-400'}`}>
                          {latestPerf ? `${latestPerf.growth_percentage >= 0 ? '+' : ''}${latestPerf.growth_percentage}%` : '—'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Training Tab */}
      {activeTab === 'training' && (
        <>
          {isStaff && <button onClick={() => setShowTrainingForm(true)} className="btn-secondary"><Plus className="w-4 h-4" /> Add Training</button>}
          <DataTable
            data={trainings}
            columns={[
              { key: 'training_name', label: 'Training', sortable: true, render: (t) => <span className="font-medium text-earth-800">{t.training_name}</span> },
              { key: 'enterprise', label: 'Enterprise', render: (t) => t.enterprise?.business_name || '—' },
              { key: 'date', label: 'Date', sortable: true, sortValue: (t) => t.training_date || '', render: (t) => t.training_date ? new Date(t.training_date).toLocaleDateString() : '—' },
              { key: 'facilitator', label: 'Facilitator', render: (t) => t.facilitator || '—' },
              { key: 'completion_date', label: 'Completed', render: (t) => t.completion_date ? new Date(t.completion_date).toLocaleDateString() : '—' },
              { key: 'status', label: 'Status', render: (t) => <StatusBadge status={t.status} /> },
            ]}
            emptyMessage="No training programs"
          />
        </>
      )}

      {/* Funding Tab */}
      {activeTab === 'funding' && (
        <>
          {isStaff && <button onClick={() => setShowFundingForm(true)} className="btn-secondary"><Plus className="w-4 h-4" /> Add Funding</button>}
          <DataTable
            data={fundings}
            columns={[
              { key: 'enterprise', label: 'Enterprise', render: (f) => f.enterprise?.business_name || '—' },
              { key: 'amount', label: 'Amount', sortable: true, sortValue: (f) => f.amount, render: (f) => <span className="font-bold text-earth-800">KSh {f.amount.toLocaleString()}</span> },
              { key: 'date', label: 'Date', sortable: true, sortValue: (f) => f.funding_date || '', render: (f) => f.funding_date ? new Date(f.funding_date).toLocaleDateString() : '—' },
              { key: 'source', label: 'Source', render: (f) => f.source || '—' },
              { key: 'funding_type', label: 'Type', render: (f) => f.funding_type || '—' },
              { key: 'status', label: 'Status', render: (f) => <StatusBadge status={f.status} /> },
            ]}
            emptyMessage="No funding records"
          />
        </>
      )}

      {/* Performance/Monitoring Tab */}
      {activeTab === 'performance' && (
        <>
          {isStaff && <button onClick={() => setShowPerfForm(true)} className="btn-secondary"><Plus className="w-4 h-4" /> Record Performance</button>}
          {performances.length === 0 ? (
            <div className="card"><EmptyState icon={<BarChart3 className="w-8 h-8" />} title="No performance reports" message="Record quarterly performance data to monitor business growth and health." /></div>
          ) : (
            <div className="space-y-3">
              {performances.map((p) => (
                <div key={p.id} className="card p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-bold text-earth-800">{p.enterprise?.business_name || 'Unknown'}</h3>
                      <p className="text-xs text-earth-500 mt-0.5">Reporting Period: {p.reporting_period}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`badge ${p.status === 'growing' ? 'bg-success-50 text-success-700 border-success-200' : p.status === 'on_track' ? 'bg-info-50 text-info-700 border-info-200' : p.status === 'at_risk' ? 'bg-warning-50 text-warning-700 border-warning-200' : 'bg-error-50 text-error-700 border-error-200'} capitalize`}>{p.status.replace(/_/g, ' ')}</span>
                      {isStaff && <button onClick={async () => { await supabase.from('enterprise_performance').delete().eq('id', p.id); loadData(); }} className="p-1.5 text-earth-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm">
                    <div className="bg-earth-50 rounded-lg p-2.5"><p className="text-xs text-earth-500">Revenue</p><p className="font-bold text-earth-800">KSh {p.revenue.toLocaleString()}</p></div>
                    <div className="bg-earth-50 rounded-lg p-2.5"><p className="text-xs text-earth-500">Expenses</p><p className="font-bold text-earth-800">KSh {p.expenses.toLocaleString()}</p></div>
                    <div className="bg-earth-50 rounded-lg p-2.5"><p className="text-xs text-earth-500">Profit</p><p className={`font-bold ${p.profit >= 0 ? 'text-success-600' : 'text-error-600'}`}>KSh {p.profit.toLocaleString()}</p></div>
                    <div className="bg-earth-50 rounded-lg p-2.5"><p className="text-xs text-earth-500">Employees</p><p className="font-bold text-earth-800">{p.employees_count}</p></div>
                    <div className="bg-earth-50 rounded-lg p-2.5"><p className="text-xs text-earth-500">Growth</p><p className={`font-bold ${p.growth_percentage >= 0 ? 'text-success-600' : 'text-error-600'}`}>{p.growth_percentage >= 0 ? '+' : ''}{p.growth_percentage}%</p></div>
                  </div>
                  {(p.achievements || p.challenges) && (
                    <div className="mt-3 pt-3 border-t border-earth-50 space-y-2">
                      {p.achievements && <div><p className="text-xs font-semibold text-success-600">Achievements</p><p className="text-sm text-earth-600">{p.achievements}</p></div>}
                      {p.challenges && <div><p className="text-xs font-semibold text-warning-600">Challenges</p><p className="text-sm text-earth-600">{p.challenges}</p></div>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Modals */}
      {showEntForm && <EntFormModal ent={editingEnt} beneficiaries={beneficiaries} onClose={() => { setShowEntForm(false); setEditingEnt(null); }} onSaved={() => { setShowEntForm(false); setEditingEnt(null); loadData(); }} />}
      {showTrainingForm && <TrainingFormModal enterprises={enterprises} onClose={() => setShowTrainingForm(false)} onSaved={() => { setShowTrainingForm(false); loadData(); }} />}
      {showFundingForm && <FundingFormModal enterprises={enterprises} recordedBy={profile?.id} onClose={() => setShowFundingForm(false)} onSaved={() => { setShowFundingForm(false); loadData(); }} />}
      {showPerfForm && <PerfFormModal enterprises={enterprises} recordedBy={profile?.id} onClose={() => setShowPerfForm(false)} onSaved={() => { setShowPerfForm(false); loadData(); }} />}
      {viewEnt && <EntDetailModal ent={viewEnt} fundings={fundings.filter((f) => f.enterprise_id === viewEnt.id)} trainings={trainings.filter((t) => t.enterprise_id === viewEnt.id)} performances={performances.filter((p) => p.enterprise_id === viewEnt.id)} onClose={() => setViewEnt(null)} />}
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

function EntFormModal({ ent, beneficiaries, onClose, onSaved }: {
  ent: Enterprise | null; beneficiaries: Beneficiary[]; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    beneficiary_id: ent?.beneficiary_id || '', business_name: ent?.business_name || '',
    business_type: ent?.business_type || '', registration_number: ent?.registration_number || '',
    sector: ent?.sector || '', location: ent?.location || '', start_date: ent?.start_date || '',
    description: ent?.description || '', status: ent?.status || 'active',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setError(null);
    const payload = {
      beneficiary_id: form.beneficiary_id, business_name: form.business_name,
      business_type: form.business_type || null, registration_number: form.registration_number || null,
      sector: form.sector || null, location: form.location || null,
      start_date: form.start_date || null, description: form.description || null, status: form.status,
    };
    const { error: upsertError } = ent
      ? await supabase.from('enterprises').update(payload).eq('id', ent.id)
      : await supabase.from('enterprises').insert(payload);
    if (upsertError) { setError(upsertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title={ent ? 'Edit Enterprise' : 'Register Enterprise'}>
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Beneficiary *</label><select required value={form.beneficiary_id} onChange={(e) => setForm({ ...form, beneficiary_id: e.target.value })} className="input"><option value="">Select</option>{beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.first_name} {b.last_name}</option>)}</select></div>
        <div><label className="label">Business Name *</label><input required value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} className="input" /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Business Type</label><input value={form.business_type} onChange={(e) => setForm({ ...form, business_type: e.target.value })} className="input" placeholder="e.g. Retail, Services" /></div>
          <div><label className="label">Sector</label><input value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })} className="input" /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Registration Number</label><input value={form.registration_number} onChange={(e) => setForm({ ...form, registration_number: e.target.value })} className="input" /></div>
          <div><label className="label">Location</label><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="input" /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Start Date</label><input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="input" /></div>
          <div><label className="label">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input"><option value="active">Active</option><option value="suspended">Suspended</option><option value="closed">Closed</option><option value="pending">Pending</option></select></div>
        </div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : ent ? 'Save Changes' : 'Register'}</button></div>
      </form>
    </Modal>
  );
}

function TrainingFormModal({ enterprises, onClose, onSaved }: { enterprises: Enterprise[]; onClose: () => void; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ enterprise_id: '', training_name: '', training_date: '', facilitator: '', notes: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const { error: insertError } = await supabase.from('enterprise_training').insert({
      enterprise_id: form.enterprise_id, training_name: form.training_name, training_date: form.training_date || null,
      facilitator: form.facilitator || null, notes: form.notes || null,
    });
    if (insertError) { setError(insertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Add Training">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Enterprise *</label><select required value={form.enterprise_id} onChange={(e) => setForm({ ...form, enterprise_id: e.target.value })} className="input"><option value="">Select</option>{enterprises.map((e) => <option key={e.id} value={e.id}>{e.business_name}</option>)}</select></div>
        <div><label className="label">Training Name *</label><input required value={form.training_name} onChange={(e) => setForm({ ...form, training_name: e.target.value })} className="input" /></div>
        <div><label className="label">Training Date</label><input type="date" value={form.training_date} onChange={(e) => setForm({ ...form, training_date: e.target.value })} className="input" /></div>
        <div><label className="label">Facilitator</label><input value={form.facilitator} onChange={(e) => setForm({ ...form, facilitator: e.target.value })} className="input" /></div>
        <div><label className="label">Notes</label><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Add'}</button></div>
      </form>
    </Modal>
  );
}

function FundingFormModal({ enterprises, recordedBy, onClose, onSaved }: {
  enterprises: Enterprise[]; recordedBy?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ enterprise_id: '', amount: '', funding_date: '', source: '', funding_type: '', purpose: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const { error: insertError } = await supabase.from('enterprise_funding').insert({
      enterprise_id: form.enterprise_id, amount: parseFloat(form.amount) || 0, funding_date: form.funding_date || null,
      source: form.source || null, funding_type: form.funding_type || null, purpose: form.purpose || null, recorded_by: recordedBy || null,
    });
    if (insertError) { setError(insertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Add Enterprise Funding">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Enterprise *</label><select required value={form.enterprise_id} onChange={(e) => setForm({ ...form, enterprise_id: e.target.value })} className="input"><option value="">Select</option>{enterprises.map((e) => <option key={e.id} value={e.id}>{e.business_name}</option>)}</select></div>
        <div><label className="label">Amount (KSh) *</label><input type="number" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input" /></div>
        <div><label className="label">Funding Date</label><input type="date" value={form.funding_date} onChange={(e) => setForm({ ...form, funding_date: e.target.value })} className="input" /></div>
        <div><label className="label">Source</label><input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="input" placeholder="e.g. Grant, Loan" /></div>
        <div><label className="label">Funding Type</label><input value={form.funding_type} onChange={(e) => setForm({ ...form, funding_type: e.target.value })} className="input" /></div>
        <div><label className="label">Purpose</label><textarea value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Add Funding'}</button></div>
      </form>
    </Modal>
  );
}

function PerfFormModal({ enterprises, recordedBy, onClose, onSaved }: {
  enterprises: Enterprise[]; recordedBy?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    enterprise_id: '', reporting_period: '', revenue: '0', expenses: '0', profit: '0',
    employees_count: '0', growth_percentage: '0', challenges: '', achievements: '', status: 'on_track',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const { error: insertError } = await supabase.from('enterprise_performance').insert({
      enterprise_id: form.enterprise_id, reporting_period: form.reporting_period,
      revenue: parseFloat(form.revenue) || 0, expenses: parseFloat(form.expenses) || 0,
      profit: parseFloat(form.profit) || 0, employees_count: parseInt(form.employees_count) || 0,
      growth_percentage: parseFloat(form.growth_percentage) || 0,
      challenges: form.challenges || null, achievements: form.achievements || null,
      status: form.status, recorded_by: recordedBy || null,
    });
    if (insertError) { setError(insertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Record Performance Report">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Enterprise *</label><select required value={form.enterprise_id} onChange={(e) => setForm({ ...form, enterprise_id: e.target.value })} className="input"><option value="">Select</option>{enterprises.map((e) => <option key={e.id} value={e.id}>{e.business_name}</option>)}</select></div>
        <div><label className="label">Reporting Period *</label><input required value={form.reporting_period} onChange={(e) => setForm({ ...form, reporting_period: e.target.value })} className="input" placeholder="e.g. Q1 2026" /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Revenue (KSh)</label><input type="number" value={form.revenue} onChange={(e) => setForm({ ...form, revenue: e.target.value })} className="input" /></div>
          <div><label className="label">Expenses (KSh)</label><input type="number" value={form.expenses} onChange={(e) => setForm({ ...form, expenses: e.target.value })} className="input" /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Profit (KSh)</label><input type="number" value={form.profit} onChange={(e) => setForm({ ...form, profit: e.target.value })} className="input" /></div>
          <div><label className="label">Employees</label><input type="number" value={form.employees_count} onChange={(e) => setForm({ ...form, employees_count: e.target.value })} className="input" /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Growth %</label><input type="number" value={form.growth_percentage} onChange={(e) => setForm({ ...form, growth_percentage: e.target.value })} className="input" /></div>
          <div><label className="label">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input"><option value="on_track">On Track</option><option value="growing">Growing</option><option value="at_risk">At Risk</option><option value="declining">Declining</option></select></div>
        </div>
        <div><label className="label">Achievements</label><textarea value={form.achievements} onChange={(e) => setForm({ ...form, achievements: e.target.value })} className="input" rows={2} /></div>
        <div><label className="label">Challenges</label><textarea value={form.challenges} onChange={(e) => setForm({ ...form, challenges: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Record'}</button></div>
      </form>
    </Modal>
  );
}

function EntDetailModal({ ent, fundings, trainings, performances, onClose }: {
  ent: Enterprise; fundings: EnterpriseFunding[]; trainings: EnterpriseTraining[]; performances: EnterprisePerformance[]; onClose: () => void;
}) {
  return (
    <Modal open onClose={onClose} title={ent.business_name}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><span className="text-earth-500">Sector:</span> <span className="font-medium text-earth-800">{ent.sector || '—'}</span></div>
          <div><span className="text-earth-500">Location:</span> <span className="font-medium text-earth-800">{ent.location || '—'}</span></div>
          <div><span className="text-earth-500">Type:</span> <span className="font-medium text-earth-800">{ent.business_type || '—'}</span></div>
          <div><span className="text-earth-500">Registration:</span> <span className="font-medium text-earth-800">{ent.registration_number || '—'}</span></div>
          <div><span className="text-earth-500">Start Date:</span> <span className="font-medium text-earth-800">{ent.start_date ? new Date(ent.start_date).toLocaleDateString() : '—'}</span></div>
          <div><span className="text-earth-500">Status:</span> <StatusBadge status={ent.status} /></div>
        </div>
        {ent.description && <div><p className="text-xs font-semibold text-earth-600 mb-1">Description</p><p className="text-sm text-earth-700">{ent.description}</p></div>}
        <div>
          <p className="text-xs font-semibold text-earth-600 mb-2">Funding History ({fundings.length})</p>
          {fundings.length === 0 ? <p className="text-sm text-earth-400">No funding records</p> : (
            <div className="space-y-1">{fundings.map((f) => (
              <div key={f.id} className="flex items-center justify-between text-sm py-1.5 border-b border-earth-50 last:border-0">
                <span className="text-earth-600">{f.funding_date ? new Date(f.funding_date).toLocaleDateString() : '—'} · {f.source || 'Unknown'}</span>
                <span className="font-bold text-earth-800">KSh {f.amount.toLocaleString()}</span>
              </div>
            ))}</div>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold text-earth-600 mb-2">Training History ({trainings.length})</p>
          {trainings.length === 0 ? <p className="text-sm text-earth-400">No training records</p> : (
            <div className="space-y-1">{trainings.map((t) => (
              <div key={t.id} className="flex items-center justify-between text-sm py-1.5 border-b border-earth-50 last:border-0">
                <span className="text-earth-600">{t.training_name}</span>
                <StatusBadge status={t.status} />
              </div>
            ))}</div>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold text-earth-600 mb-2">Performance Reports ({performances.length})</p>
          {performances.length === 0 ? <p className="text-sm text-earth-400">No performance data</p> : (
            <div className="space-y-1">{performances.map((p) => (
              <div key={p.id} className="flex items-center justify-between text-sm py-1.5 border-b border-earth-50 last:border-0">
                <span className="text-earth-600">{p.reporting_period}</span>
                <span className="font-bold text-earth-800">KSh {p.revenue.toLocaleString()} ({p.growth_percentage >= 0 ? '+' : ''}{p.growth_percentage}%)</span>
              </div>
            ))}</div>
          )}
        </div>
      </div>
    </Modal>
  );
}
