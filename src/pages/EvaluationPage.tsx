import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { StatCard } from '../components/StatCard';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import {
  Plus, Target, TrendingUp, ClipboardCheck, BarChart3,
  Activity, Calendar, Trash2, Pencil, ChevronRight, X,
  ArrowUpRight, ArrowDownRight, Minus, Download, FileBarChart,
} from 'lucide-react';
import type { Kpi, Indicator, Outcome, Program, IndicatorMeasurement } from '../types';

type TabKey = 'dashboard' | 'kpis' | 'indicators' | 'outcomes' | 'data';

export function EvaluationPage() {
  const { profile } = useAuth();
  const [kpis, setKpis] = useState<Kpi[]>([]);
  const [indicators, setIndicators] = useState<Indicator[]>([]);
  const [measurements, setMeasurements] = useState<IndicatorMeasurement[]>([]);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [showKpiForm, setShowKpiForm] = useState(false);
  const [showOutcomeForm, setShowOutcomeForm] = useState(false);
  const [showIndicatorForm, setShowIndicatorForm] = useState(false);
  const [showMeasurementForm, setShowMeasurementForm] = useState(false);
  const [selectedKpi, setSelectedKpi] = useState<Kpi | null>(null);
  const [selectedIndicator, setSelectedIndicator] = useState<Indicator | null>(null);
  const [editingKpi, setEditingKpi] = useState<Kpi | null>(null);
  const [editingOutcome, setEditingOutcome] = useState<Outcome | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [kRes, iRes, mRes, oRes, pRes] = await Promise.all([
        supabase.from('kpis').select('*, program:programs(*)').order('created_at', { ascending: false }),
        supabase.from('indicators').select('*, kpi:kpis(*)').order('created_at', { ascending: false }),
        supabase.from('indicator_measurements').select('*, indicator:indicators(*)').order('measurement_date', { ascending: false }),
        supabase.from('outcomes').select('*, program:programs(*)').order('created_at', { ascending: false }),
        supabase.from('programs').select('*').order('name'),
      ]);
      if (kRes.error || iRes.error || mRes.error || oRes.error || pRes.error) {
        throw new Error('Failed to load evaluation data');
      }
      setKpis((kRes.data || []) as Kpi[]);
      setIndicators((iRes.data || []) as Indicator[]);
      setMeasurements((mRes.data || []) as IndicatorMeasurement[]);
      setOutcomes((oRes.data || []) as Outcome[]);
      setPrograms((pRes.data || []) as Program[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load evaluation data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleDeleteKpi = async (id: string) => {
    if (!confirm('Delete this KPI and all its indicators?')) return;
    await supabase.from('indicators').delete().eq('kpi_id', id);
    await supabase.from('kpis').delete().eq('id', id);
    loadData();
  };

  const handleDeleteOutcome = async (id: string) => {
    if (!confirm('Delete this outcome?')) return;
    await supabase.from('outcomes').delete().eq('id', id);
    loadData();
  };

  const handleDeleteMeasurement = async (id: string) => {
    await supabase.from('indicator_measurements').delete().eq('id', id);
    loadData();
  };

  const handleExportCSV = () => {
    const rows = [
      ['Type', 'Name', 'Program', 'Baseline', 'Target', 'Current', 'Unit', 'Progress %'],
      ...indicators.map((ind) => {
        const kpi = kpis.find((k) => k.id === ind.kpi_id);
        const latest = measurements
          .filter((m) => m.indicator_id === ind.id)
          .sort((a, b) => (b.measurement_date || '').localeCompare(a.measurement_date || ''))[0];
        const current = latest?.value ?? ind.baseline_value ?? 0;
        const baseline = ind.baseline_value ?? 0;
        const target = ind.target_value ?? 0;
        const progress = target > baseline ? Math.min(100, Math.round(((current - baseline) / (target - baseline)) * 100)) : 0;
        return [
          'Indicator', ind.name, kpi?.name || '—',
          String(baseline), String(target), String(current),
          ind.unit || '', `${progress}%`,
        ];
      }),
    ];
    downloadCSV(rows, 'me_indicators_export.csv');
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const isStaff = profile && profile.role !== 'donor' && profile.role !== 'beneficiary';
  const isManager = isStaff && profile?.role !== 'field_officer' && profile?.role !== 'mentor';

  // Dashboard calculations
  const totalKpis = kpis.length;
  const totalIndicators = indicators.length;
  const totalOutcomes = outcomes.length;
  const totalMeasurements = measurements.length;

  const indicatorProgress = indicators.map((ind) => {
    const latest = measurements
      .filter((m) => m.indicator_id === ind.id)
      .sort((a, b) => (b.measurement_date || '').localeCompare(a.measurement_date || ''))[0];
    const current = latest?.value ?? ind.baseline_value ?? 0;
    const baseline = ind.baseline_value ?? 0;
    const target = ind.target_value ?? 0;
    const progress = target > baseline ? Math.min(100, Math.round(((current - baseline) / (target - baseline)) * 100)) : 0;
    return { indicator: ind, current, baseline, target, progress, latestDate: latest?.measurement_date };
  });

  const onTrackCount = indicatorProgress.filter((p) => p.progress >= 75).length;
  const atRiskCount = indicatorProgress.filter((p) => p.progress >= 40 && p.progress < 75).length;
  const offTrackCount = indicatorProgress.filter((p) => p.progress < 40).length;

  const outcomesAchieved = outcomes.filter((o) => o.achievement_percentage >= 100).length;
  const avgOutcomeAchievement = outcomes.length > 0
    ? Math.round(outcomes.reduce((s, o) => s + (o.achievement_percentage || 0), 0) / outcomes.length)
    : 0;

  const tabs: { key: TabKey; label: string; icon: typeof BarChart3 }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { key: 'kpis', label: 'KPIs', icon: Target },
    { key: 'indicators', label: 'Indicators', icon: TrendingUp },
    { key: 'outcomes', label: 'Outcomes', icon: ClipboardCheck },
    { key: 'data', label: 'Data Collection', icon: Activity },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Monitoring & Evaluation</h1>
          <p className="text-earth-500 text-sm mt-0.5">
            {totalKpis} KPIs · {totalIndicators} indicators · {totalOutcomes} outcomes · {totalMeasurements} measurements
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExportCSV} className="btn-secondary">
            <Download className="w-4 h-4" /> Export
          </button>
          {isManager && activeTab === 'kpis' && (
            <button onClick={() => { setEditingKpi(null); setShowKpiForm(true); }} className="btn-primary">
              <Plus className="w-4 h-4" /> New KPI
            </button>
          )}
          {isManager && activeTab === 'outcomes' && (
            <button onClick={() => { setEditingOutcome(null); setShowOutcomeForm(true); }} className="btn-primary">
              <Plus className="w-4 h-4" /> New Outcome
            </button>
          )}
        </div>
      </div>

      {/* Tab navigation */}
      <div className="flex gap-1 border-b border-earth-100 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.key
                  ? 'text-brand-700 border-b-2 border-brand-600'
                  : 'text-earth-500 hover:text-earth-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total KPIs" value={totalKpis} icon={<Target className="w-6 h-6" />} color="brand" />
            <StatCard label="Indicators Tracked" value={totalIndicators} icon={<TrendingUp className="w-6 h-6" />} color="info" />
            <StatCard label="Outcomes Recorded" value={totalOutcomes} icon={<ClipboardCheck className="w-6 h-6" />} color="accent" />
            <StatCard label="Data Points Collected" value={totalMeasurements} icon={<Activity className="w-6 h-6" />} color="brand" />
          </div>

          {/* Performance Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card p-5">
              <h3 className="font-bold text-earth-800 mb-4">Indicator Performance</h3>
              {indicatorProgress.length === 0 ? (
                <p className="text-sm text-earth-400">No indicators defined yet</p>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="text-center p-3 bg-success-50 rounded-lg">
                      <p className="text-2xl font-bold text-success-600">{onTrackCount}</p>
                      <p className="text-xs text-earth-500 mt-1">On Track (≥75%)</p>
                    </div>
                    <div className="text-center p-3 bg-warning-50 rounded-lg">
                      <p className="text-2xl font-bold text-warning-600">{atRiskCount}</p>
                      <p className="text-xs text-earth-500 mt-1">At Risk (40-74%)</p>
                    </div>
                    <div className="text-center p-3 bg-error-50 rounded-lg">
                      <p className="text-2xl font-bold text-error-600">{offTrackCount}</p>
                      <p className="text-xs text-earth-500 mt-1">Off Track (&lt;40%)</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {indicatorProgress.slice(0, 5).map((p) => (
                      <div key={p.indicator.id} className="flex items-center gap-3">
                        <span className="text-sm text-earth-700 flex-1 truncate">{p.indicator.name}</span>
                        <div className="w-24 h-2 bg-earth-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              p.progress >= 75 ? 'bg-success-500' : p.progress >= 40 ? 'bg-warning-500' : 'bg-error-500'
                            }`}
                            style={{ width: `${Math.max(p.progress, 3)}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium text-earth-600 w-10 text-right">{p.progress}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="card p-5">
              <h3 className="font-bold text-earth-800 mb-4">Outcome Achievement</h3>
              {outcomes.length === 0 ? (
                <p className="text-sm text-earth-400">No outcomes recorded yet</p>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-3xl font-bold text-earth-800">{avgOutcomeAchievement}%</p>
                      <p className="text-xs text-earth-500 mt-1">Average Achievement</p>
                    </div>
                    <div>
                      <p className="text-3xl font-bold text-success-600">{outcomesAchieved}</p>
                      <p className="text-xs text-earth-500 mt-1">Fully Achieved</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {outcomes.slice(0, 5).map((o) => (
                      <div key={o.id} className="flex items-center gap-3">
                        <span className="text-sm text-earth-700 flex-1 truncate">{o.title}</span>
                        <div className="w-24 h-2 bg-earth-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand-500 rounded-full transition-all duration-500"
                            style={{ width: `${Math.max(o.achievement_percentage, 3)}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium text-earth-600 w-10 text-right">{o.achievement_percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Recent Data Collection */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-earth-800">Recent Data Collection</h3>
              <button onClick={() => setActiveTab('data')} className="text-sm text-brand-600 font-medium hover:text-brand-700 flex items-center gap-1">
                View All <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            {measurements.length === 0 ? (
              <p className="text-sm text-earth-400">No measurements recorded yet</p>
            ) : (
              <div className="space-y-2">
                {measurements.slice(0, 5).map((m) => {
                  const ind = indicators.find((i) => i.id === m.indicator_id);
                  return (
                    <div key={m.id} className="flex items-center justify-between py-2 border-b border-earth-50 last:border-0">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-brand-50 rounded-lg">
                          <Activity className="w-4 h-4 text-brand-600" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-earth-700">{ind?.name || 'Unknown indicator'}</p>
                          <p className="text-xs text-earth-500">{m.measurement_date ? new Date(m.measurement_date).toLocaleDateString() : 'No date'}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-earth-800">{Number(m.value)} {ind?.unit || ''}</p>
                        {m.notes && <p className="text-xs text-earth-400 truncate max-w-48">{m.notes}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* KPIs Tab */}
      {activeTab === 'kpis' && (
        <div className="space-y-4">
          {kpis.length === 0 ? (
            <div className="card">
              <EmptyState icon={<Target className="w-8 h-8" />} title="No KPIs defined" message="Create KPIs to start tracking performance indicators against baselines and targets." />
            </div>
          ) : (
            kpis.map((kpi) => {
              const kpiIndicators = indicators.filter((i) => i.kpi_id === kpi.id);
              return (
                <div key={kpi.id} className="card p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h3 className="font-bold text-earth-800">{kpi.name}</h3>
                      {kpi.description && <p className="text-sm text-earth-500 mt-0.5">{kpi.description}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      {kpi.program && <span className="badge bg-info-50 text-info-700 border-info-200">{kpi.program.name}</span>}
                      <span className="badge bg-earth-100 text-earth-700 border-earth-200 capitalize">{kpi.frequency}</span>
                      {kpi.target_value != null && (
                        <span className="badge bg-brand-50 text-brand-700 border-brand-200">Target: {kpi.target_value} {kpi.unit || ''}</span>
                      )}
                      {isManager && (
                        <div className="flex items-center gap-1">
                          <button onClick={() => { setEditingKpi(kpi); setShowKpiForm(true); }} className="p-1.5 text-earth-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDeleteKpi(kpi.id)} className="p-1.5 text-earth-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {kpiIndicators.length > 0 ? (
                    <div className="mt-3 space-y-2">
                      {kpiIndicators.map((ind) => {
                        const latest = measurements
                          .filter((m) => m.indicator_id === ind.id)
                          .sort((a, b) => (b.measurement_date || '').localeCompare(a.measurement_date || ''))[0];
                        const current = latest?.value ?? ind.baseline_value ?? 0;
                        const baseline = ind.baseline_value ?? 0;
                        const target = ind.target_value ?? 0;
                        const progress = target > baseline ? Math.min(100, Math.round(((current - baseline) / (target - baseline)) * 100)) : 0;
                        const trend = latest && ind.baseline_value != null
                          ? (Number(latest.value) > ind.baseline_value ? 'up' : Number(latest.value) < ind.baseline_value ? 'down' : 'flat')
                          : 'flat';
                        return (
                          <div key={ind.id} className="bg-earth-50 rounded-lg p-3">
                            <div className="flex items-center justify-between mb-2">
                              <div>
                                <p className="text-sm font-medium text-earth-700">{ind.name}</p>
                                {ind.description && <p className="text-xs text-earth-400 mt-0.5">{ind.description}</p>}
                              </div>
                              <div className="flex items-center gap-2">
                                {trend === 'up' && <ArrowUpRight className="w-4 h-4 text-success-500" />}
                                {trend === 'down' && <ArrowDownRight className="w-4 h-4 text-error-500" />}
                                {trend === 'flat' && <Minus className="w-4 h-4 text-earth-400" />}
                                <span className="text-xs text-earth-500">
                                  Baseline: <strong>{baseline}</strong> → Current: <strong>{current}</strong> → Target: <strong>{target}</strong> {ind.unit || ''}
                                </span>
                                {isStaff && (
                                  <button onClick={() => { setSelectedIndicator(ind); setShowMeasurementForm(true); }} className="text-xs text-brand-600 font-medium hover:text-brand-700 ml-2">
                                    + Record
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-earth-200 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    progress >= 75 ? 'bg-success-500' : progress >= 40 ? 'bg-warning-500' : 'bg-error-500'
                                  }`}
                                  style={{ width: `${Math.max(progress, 2)}%` }}
                                />
                              </div>
                              <span className="text-xs font-medium text-earth-600 w-10 text-right">{progress}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-earth-400 mt-2">No indicators yet</p>
                  )}

                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-earth-100">
                    <span className="text-sm text-earth-500">{kpiIndicators.length} indicators</span>
                    {isStaff && (
                      <button onClick={() => { setSelectedKpi(kpi); setShowIndicatorForm(true); }} className="text-sm text-brand-600 font-medium hover:text-brand-700">
                        + Add Indicator
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Indicators Tab */}
      {activeTab === 'indicators' && (
        <DataTable
          data={indicators}
          columns={[
            {
              key: 'name', label: 'Indicator', sortable: true,
              render: (i) => (
                <div>
                  <p className="font-medium text-earth-800">{i.name}</p>
                  {i.description && <p className="text-xs text-earth-500 mt-0.5 truncate">{i.description}</p>}
                </div>
              ),
            },
            { key: 'kpi', label: 'KPI', sortable: true, sortValue: (i) => i.kpi?.name || '', render: (i) => i.kpi?.name || '—' },
            {
              key: 'baseline', label: 'Baseline', sortable: true, sortValue: (i) => i.baseline_value || 0,
              render: (i) => <span className="text-sm text-earth-600">{i.baseline_value ?? '—'} {i.unit || ''}</span>,
            },
            {
              key: 'target', label: 'Target', sortable: true, sortValue: (i) => i.target_value || 0,
              render: (i) => <span className="text-sm font-medium text-earth-700">{i.target_value ?? '—'} {i.unit || ''}</span>,
            },
            {
              key: 'current', label: 'Current',
              render: (i) => {
                const latest = measurements
                  .filter((m) => m.indicator_id === i.id)
                  .sort((a, b) => (b.measurement_date || '').localeCompare(a.measurement_date || ''))[0];
                return <span className="text-sm font-bold text-brand-700">{latest?.value ?? i.baseline_value ?? '—'} {i.unit || ''}</span>;
              },
            },
            {
              key: 'progress', label: 'Progress',
              render: (i) => {
                const latest = measurements
                  .filter((m) => m.indicator_id === i.id)
                  .sort((a, b) => (b.measurement_date || '').localeCompare(a.measurement_date || ''))[0];
                const current = latest?.value ?? i.baseline_value ?? 0;
                const baseline = i.baseline_value ?? 0;
                const target = i.target_value ?? 0;
                const progress = target > baseline ? Math.min(100, Math.round(((current - baseline) / (target - baseline)) * 100)) : 0;
                return (
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-2 bg-earth-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${progress >= 75 ? 'bg-success-500' : progress >= 40 ? 'bg-warning-500' : 'bg-error-500'}`} style={{ width: `${Math.max(progress, 2)}%` }} />
                    </div>
                    <span className="text-xs text-earth-500">{progress}%</span>
                  </div>
                );
              },
            },
            {
              key: 'actions', label: '',
              render: (i) => (
                <div className="flex items-center gap-1">
                  {isStaff && (
                    <button onClick={(e) => { e.stopPropagation(); setSelectedIndicator(i); setShowMeasurementForm(true); }} className="p-1.5 text-earth-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors" title="Record measurement">
                      <Plus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ),
            },
          ]}
          onRowClick={(i) => { setSelectedIndicator(i); setShowMeasurementForm(true); }}
          emptyMessage="No indicators defined"
        />
      )}

      {/* Outcomes Tab */}
      {activeTab === 'outcomes' && (
        <div className="space-y-4">
          {outcomes.length === 0 ? (
            <div className="card">
              <EmptyState icon={<ClipboardCheck className="w-8 h-8" />} title="No outcomes recorded" message="Define outcomes to measure the impact and effectiveness of your programs." />
            </div>
          ) : (
            outcomes.map((o) => (
              <div key={o.id} className="card p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-bold text-earth-800">{o.title}</h3>
                    {o.description && <p className="text-sm text-earth-500 mt-1">{o.description}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="badge bg-earth-100 text-earth-700 border-earth-200 capitalize">{o.outcome_type}</span>
                    {o.program && <span className="badge bg-info-50 text-info-700 border-info-200">{o.program.name}</span>}
                    <StatusBadge status={o.status} />
                    {isManager && (
                      <div className="flex items-center gap-1">
                        <button onClick={() => { setEditingOutcome(o); setShowOutcomeForm(true); }} className="p-1.5 text-earth-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleDeleteOutcome(o.id)} className="p-1.5 text-earth-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 mt-3">
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-earth-500">Achievement</span>
                      <span className="font-medium text-earth-700">{o.achievement_percentage}%</span>
                    </div>
                    <div className="h-2.5 bg-earth-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full transition-all duration-500 ${o.achievement_percentage >= 100 ? 'bg-success-500' : o.achievement_percentage >= 50 ? 'bg-brand-500' : 'bg-warning-500'}`} style={{ width: `${Math.max(o.achievement_percentage, 2)}%` }} />
                    </div>
                  </div>
                  {o.target_date && (
                    <div className="flex items-center gap-1.5 text-xs text-earth-500">
                      <Calendar className="w-3.5 h-3.5" />
                      Target: {new Date(o.target_date).toLocaleDateString()}
                    </div>
                  )}
                </div>
                {o.evidence && (
                  <div className="mt-3 pt-3 border-t border-earth-50">
                    <p className="text-xs font-semibold text-earth-600 mb-1">Evidence</p>
                    <p className="text-sm text-earth-600">{o.evidence}</p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Data Collection Tab */}
      {activeTab === 'data' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-earth-800">Data Collection Log</h3>
            {isStaff && (
              <button onClick={() => { setSelectedIndicator(null); setShowMeasurementForm(true); }} className="btn-primary">
                <Plus className="w-4 h-4" /> Record Measurement
              </button>
            )}
          </div>
          {measurements.length === 0 ? (
            <div className="card">
              <EmptyState icon={<Activity className="w-8 h-8" />} title="No measurements recorded" message="Start collecting data by recording indicator measurements over time." />
            </div>
          ) : (
            <DataTable
              data={measurements}
              columns={[
                {
                  key: 'indicator', label: 'Indicator', sortable: true,
                  sortValue: (m) => m.indicator?.name || '',
                  render: (m) => <span className="font-medium text-earth-800">{m.indicator?.name || '—'}</span>,
                },
                {
                  key: 'date', label: 'Date', sortable: true,
                  sortValue: (m) => m.measurement_date || '',
                  render: (m) => m.measurement_date ? new Date(m.measurement_date).toLocaleDateString() : '—',
                },
                {
                  key: 'value', label: 'Value', sortable: true,
                  sortValue: (m) => m.value || 0,
                  render: (m) => {
                    const ind = indicators.find((i) => i.id === m.indicator_id);
                    return <span className="font-bold text-brand-700">{Number(m.value)} {ind?.unit || ''}</span>;
                  },
                },
                { key: 'notes', label: 'Notes', render: (m) => m.notes ? <span className="text-sm text-earth-500 truncate max-w-48 block">{m.notes}</span> : '—' },
                {
                  key: 'actions', label: '',
                  render: (m) => isManager ? (
                    <button onClick={(e) => { e.stopPropagation(); handleDeleteMeasurement(m.id); }} className="p-1.5 text-earth-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : null,
                },
              ]}
              emptyMessage="No measurements recorded"
            />
          )}
        </div>
      )}

      {/* Modals */}
      {showKpiForm && (
        <KpiFormModal
          kpi={editingKpi}
          programs={programs}
          onClose={() => { setShowKpiForm(false); setEditingKpi(null); }}
          onSaved={() => { setShowKpiForm(false); setEditingKpi(null); loadData(); }}
        />
      )}
      {showOutcomeForm && (
        <OutcomeFormModal
          outcome={editingOutcome}
          programs={programs}
          recordedBy={profile?.id}
          onClose={() => { setShowOutcomeForm(false); setEditingOutcome(null); }}
          onSaved={() => { setShowOutcomeForm(false); setEditingOutcome(null); loadData(); }}
        />
      )}
      {showIndicatorForm && selectedKpi && (
        <IndicatorFormModal
          kpiId={selectedKpi.id}
          onClose={() => { setShowIndicatorForm(false); setSelectedKpi(null); }}
          onSaved={() => { setShowIndicatorForm(false); setSelectedKpi(null); loadData(); }}
        />
      )}
      {showMeasurementForm && (
        <MeasurementFormModal
          indicators={indicators}
          selectedIndicatorId={selectedIndicator?.id}
          recordedBy={profile?.id}
          onClose={() => { setShowMeasurementForm(false); setSelectedIndicator(null); }}
          onSaved={() => { setShowMeasurementForm(false); setSelectedIndicator(null); loadData(); }}
        />
      )}
    </div>
  );
}

function downloadCSV(rows: string[][], filename: string) {
  const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function KpiFormModal({ kpi, programs, onClose, onSaved }: {
  kpi: Kpi | null; programs: Program[]; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: kpi?.name || '',
    description: kpi?.description || '',
    program_id: kpi?.program_id || '',
    target_value: kpi?.target_value?.toString() || '',
    unit: kpi?.unit || '',
    frequency: kpi?.frequency || 'monthly',
    category: kpi?.category || '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      name: form.name,
      description: form.description || null,
      program_id: form.program_id || null,
      target_value: form.target_value ? parseFloat(form.target_value) : null,
      unit: form.unit || null,
      frequency: form.frequency,
      category: form.category || null,
    };
    const { error: upsertError } = kpi
      ? await supabase.from('kpis').update(payload).eq('id', kpi.id)
      : await supabase.from('kpis').insert(payload);
    if (upsertError) { setError(upsertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title={kpi ? 'Edit KPI' : 'Create KPI'}>
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" /></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div><label className="label">Program</label><select value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })} className="input"><option value="">Organization-wide</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Target Value</label><input type="number" value={form.target_value} onChange={(e) => setForm({ ...form, target_value: e.target.value })} className="input" /></div>
          <div><label className="label">Unit</label><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="input" placeholder="e.g. %, count" /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Frequency</label><select value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })} className="input"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="annually">Annually</option></select></div>
          <div><label className="label">Category</label><input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input" placeholder="e.g. Education, Health" /></div>
        </div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : kpi ? 'Save Changes' : 'Create KPI'}</button></div>
      </form>
    </Modal>
  );
}

function OutcomeFormModal({ outcome, programs, recordedBy, onClose, onSaved }: {
  outcome: Outcome | null; programs: Program[]; recordedBy?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    program_id: outcome?.program_id || '',
    title: outcome?.title || '',
    description: outcome?.description || '',
    outcome_type: outcome?.outcome_type || 'output',
    target_date: outcome?.target_date || '',
    achievement_percentage: outcome?.achievement_percentage?.toString() || '0',
    status: outcome?.status || 'on_track',
    evidence: outcome?.evidence || '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      program_id: form.program_id || null,
      title: form.title,
      description: form.description || null,
      outcome_type: form.outcome_type,
      target_date: form.target_date || null,
      achievement_percentage: parseFloat(form.achievement_percentage) || 0,
      status: form.status,
      evidence: form.evidence || null,
      recorded_by: recordedBy || null,
    };
    const { error: upsertError } = outcome
      ? await supabase.from('outcomes').update(payload).eq('id', outcome.id)
      : await supabase.from('outcomes').insert(payload);
    if (upsertError) { setError(upsertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title={outcome ? 'Edit Outcome' : 'Record Outcome'}>
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Program *</label><select required value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })} className="input"><option value="">Select</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        <div><label className="label">Title *</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" /></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Type</label><select value={form.outcome_type} onChange={(e) => setForm({ ...form, outcome_type: e.target.value })} className="input"><option value="output">Output</option><option value="outcome">Outcome</option><option value="impact">Impact</option></select></div>
          <div><label className="label">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input"><option value="on_track">On Track</option><option value="at_risk">At Risk</option><option value="achieved">Achieved</option><option value="delayed">Delayed</option><option value="not_started">Not Started</option></select></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Achievement %</label><input type="number" min="0" max="100" value={form.achievement_percentage} onChange={(e) => setForm({ ...form, achievement_percentage: e.target.value })} className="input" /></div>
          <div><label className="label">Target Date</label><input type="date" value={form.target_date} onChange={(e) => setForm({ ...form, target_date: e.target.value })} className="input" /></div>
        </div>
        <div><label className="label">Evidence</label><textarea value={form.evidence} onChange={(e) => setForm({ ...form, evidence: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : outcome ? 'Save Changes' : 'Save Outcome'}</button></div>
      </form>
    </Modal>
  );
}

function IndicatorFormModal({ kpiId, onClose, onSaved }: {
  kpiId: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', description: '', baseline_value: '0', target_value: '0', unit: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error: insertError } = await supabase.from('indicators').insert({
      kpi_id: kpiId, name: form.name, description: form.description || null,
      baseline_value: parseFloat(form.baseline_value) || 0, target_value: parseFloat(form.target_value) || 0, unit: form.unit || null,
    });
    if (insertError) { setError(insertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Add Indicator">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" /></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div className="grid grid-cols-3 gap-4">
          <div><label className="label">Baseline</label><input type="number" value={form.baseline_value} onChange={(e) => setForm({ ...form, baseline_value: e.target.value })} className="input" /></div>
          <div><label className="label">Target</label><input type="number" value={form.target_value} onChange={(e) => setForm({ ...form, target_value: e.target.value })} className="input" /></div>
          <div><label className="label">Unit</label><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="input" /></div>
        </div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Add Indicator'}</button></div>
      </form>
    </Modal>
  );
}

function MeasurementFormModal({ indicators, selectedIndicatorId, recordedBy, onClose, onSaved }: {
  indicators: Indicator[]; selectedIndicatorId?: string; recordedBy?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    indicator_id: selectedIndicatorId || '',
    measurement_date: new Date().toISOString().slice(0, 10),
    value: '', notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error: insertError } = await supabase.from('indicator_measurements').insert({
      indicator_id: form.indicator_id, measurement_date: form.measurement_date || null,
      value: parseFloat(form.value) || 0, notes: form.notes || null, recorded_by: recordedBy || null,
    });
    if (insertError) { setError(insertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Record Measurement">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Indicator *</label><select required value={form.indicator_id} onChange={(e) => setForm({ ...form, indicator_id: e.target.value })} className="input"><option value="">Select</option>{indicators.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Measurement Date</label><input type="date" value={form.measurement_date} onChange={(e) => setForm({ ...form, measurement_date: e.target.value })} className="input" /></div>
          <div><label className="label">Value *</label><input type="number" required value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className="input" /></div>
        </div>
        <div><label className="label">Notes</label><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Record'}</button></div>
      </form>
    </Modal>
  );
}
