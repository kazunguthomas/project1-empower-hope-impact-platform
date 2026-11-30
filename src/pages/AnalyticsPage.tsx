import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { StatCard } from '../components/StatCard';
import { PageLoader, ErrorState } from '../components/Loading';
import {
  Users, ClipboardList, DollarSign, Award, Briefcase, HeartHandshake, Building2,
  Download, TrendingUp, TrendingDown, Activity, Target, BarChart3, FileBarChart,
  GraduationCap, Heart, ArrowUpRight,
} from 'lucide-react';

type DashboardTab = 'overview' | 'beneficiaries' | 'programs' | 'financial' | 'donors' | 'impact';

interface AnalyticsData {
  totalBeneficiaries: number;
  totalPrograms: number;
  totalDonations: number;
  totalScholarships: number;
  totalDonors: number;
  totalVolunteers: number;
  totalEnterprises: number;
  totalPartners: number;
  beneficiariesByCounty: { county: string; count: number }[];
  beneficiariesByStatus: { status: string; count: number }[];
  beneficiariesByGender: { gender: string; count: number }[];
  programsByType: { type: string; count: number }[];
  programsByStatus: { status: string; count: number }[];
  donationsByMonth: { month: string; amount: number }[];
  donationsByDonorType: { type: string; amount: number }[];
  donationsByStatus: { status: string; count: number }[];
  scholarshipsByStatus: { status: string; count: number }[];
  outcomesByType: { type: string; count: number }[];
  outcomesByStatus: { status: string; count: number }[];
  avgOutcomeAchievement: number;
  kpiCount: number;
  indicatorCount: number;
  measurementCount: number;
  volunteerHours: number;
  mentorshipMatches: number;
}

export function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.allSettled([
        supabase.from('beneficiaries').select('county, status, gender'),
        supabase.from('programs').select('program_type, status'),
        supabase.from('donations').select('amount, donation_date, donor_type, status'),
        supabase.from('scholarships').select('status'),
        supabase.from('donors').select('*', { count: 'exact', head: true }),
        supabase.from('volunteers').select('total_hours'),
        supabase.from('enterprises').select('*', { count: 'exact', head: true }),
        supabase.from('partners').select('*', { count: 'exact', head: true }),
        supabase.from('outcomes').select('outcome_type, status, achievement_percentage'),
        supabase.from('kpis').select('*', { count: 'exact', head: true }),
        supabase.from('indicators').select('*', { count: 'exact', head: true }),
        supabase.from('indicator_measurements').select('*', { count: 'exact', head: true }),
        supabase.from('mentorship_matches').select('*', { count: 'exact', head: true }),
      ]);

      const beneficiaries = results[0].status === 'fulfilled' ? (results[0].value.data || []) : [];
      const programs = results[1].status === 'fulfilled' ? (results[1].value.data || []) : [];
      const donations = results[2].status === 'fulfilled' ? (results[2].value.data || []) : [];
      const scholarships = results[3].status === 'fulfilled' ? (results[3].value.data || []) : [];
      const donorCount = results[4].status === 'fulfilled' ? (results[4].value.count || 0) : 0;
      const volunteers = results[5].status === 'fulfilled' ? (results[5].value.data || []) : [];
      const enterpriseCount = results[6].status === 'fulfilled' ? (results[6].value.count || 0) : 0;
      const partnerCount = results[7].status === 'fulfilled' ? (results[7].value.count || 0) : 0;
      const outcomes = results[8].status === 'fulfilled' ? (results[8].value.data || []) : [];
      const kpiCount = results[9].status === 'fulfilled' ? (results[9].value.count || 0) : 0;
      const indicatorCount = results[10].status === 'fulfilled' ? (results[10].value.count || 0) : 0;
      const measurementCount = results[11].status === 'fulfilled' ? (results[11].value.count || 0) : 0;
      const mentorshipCount = results[12].status === 'fulfilled' ? (results[12].value.count || 0) : 0;

      const countyMap = new Map<string, number>();
      beneficiaries.forEach((b) => countyMap.set(b.county || 'Unknown', (countyMap.get(b.county || 'Unknown') || 0) + 1));
      const statusMap = new Map<string, number>();
      beneficiaries.forEach((b) => statusMap.set(b.status, (statusMap.get(b.status) || 0) + 1));
      const genderMap = new Map<string, number>();
      beneficiaries.forEach((b) => genderMap.set(b.gender || 'unknown', (genderMap.get(b.gender || 'unknown') || 0) + 1));

      const typeMap = new Map<string, number>();
      programs.forEach((p) => typeMap.set(p.program_type, (typeMap.get(p.program_type) || 0) + 1));
      const progStatusMap = new Map<string, number>();
      programs.forEach((p) => progStatusMap.set(p.status, (progStatusMap.get(p.status) || 0) + 1));

      const monthMap = new Map<string, number>();
      donations.forEach((d) => {
        const month = d.donation_date?.slice(0, 7) || 'Unknown';
        monthMap.set(month, (monthMap.get(month) || 0) + Number(d.amount));
      });
      const donorTypeMap = new Map<string, number>();
      donations.forEach((d) => donorTypeMap.set(d.donor_type || 'individual', (donorTypeMap.get(d.donor_type || 'individual') || 0) + Number(d.amount)));
      const donationStatusMap = new Map<string, number>();
      donations.forEach((d) => donationStatusMap.set(d.status || 'pending', (donationStatusMap.get(d.status || 'pending') || 0) + 1));

      const scholStatusMap = new Map<string, number>();
      scholarships.forEach((s) => scholStatusMap.set(s.status || 'pending', (scholStatusMap.get(s.status || 'pending') || 0) + 1));

      const outcomeTypeMap = new Map<string, number>();
      outcomes.forEach((o) => outcomeTypeMap.set(o.outcome_type, (outcomeTypeMap.get(o.outcome_type) || 0) + 1));
      const outcomeStatusMap = new Map<string, number>();
      outcomes.forEach((o) => outcomeStatusMap.set(o.status, (outcomeStatusMap.get(o.status) || 0) + 1));
      const avgAchievement = outcomes.length > 0 ? Math.round(outcomes.reduce((s, o) => s + (o.achievement_percentage || 0), 0) / outcomes.length) : 0;

      setData({
        totalBeneficiaries: beneficiaries.length,
        totalPrograms: programs.length,
        totalDonations: donations.reduce((s, d) => s + Number(d.amount), 0),
        totalScholarships: scholarships.length,
        totalDonors: donorCount,
        totalVolunteers: volunteers.length,
        totalEnterprises: enterpriseCount,
        totalPartners: partnerCount,
        beneficiariesByCounty: Array.from(countyMap.entries()).map(([county, count]) => ({ county, count })).sort((a, b) => b.count - a.count).slice(0, 10),
        beneficiariesByStatus: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
        beneficiariesByGender: Array.from(genderMap.entries()).map(([gender, count]) => ({ gender, count })),
        programsByType: Array.from(typeMap.entries()).map(([type, count]) => ({ type, count })),
        programsByStatus: Array.from(progStatusMap.entries()).map(([status, count]) => ({ status, count })),
        donationsByMonth: Array.from(monthMap.entries()).map(([month, amount]) => ({ month, amount })).sort((a, b) => a.month.localeCompare(b.month)).slice(-8),
        donationsByDonorType: Array.from(donorTypeMap.entries()).map(([type, amount]) => ({ type, amount })),
        donationsByStatus: Array.from(donationStatusMap.entries()).map(([status, count]) => ({ status, count })),
        scholarshipsByStatus: Array.from(scholStatusMap.entries()).map(([status, count]) => ({ status, count })),
        outcomesByType: Array.from(outcomeTypeMap.entries()).map(([type, count]) => ({ type, count })),
        outcomesByStatus: Array.from(outcomeStatusMap.entries()).map(([status, count]) => ({ status, count })),
        avgOutcomeAchievement: avgAchievement,
        kpiCount, indicatorCount, measurementCount,
        volunteerHours: volunteers.reduce((s, v) => s + (v.total_hours || 0), 0),
        mentorshipMatches: mentorshipCount,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAnalytics(); }, [loadAnalytics]);

  if (loading) return <PageLoader />;
  if (error || !data) return <ErrorState message={error || 'No data'} onRetry={loadAnalytics} />;

  const tabs: { key: DashboardTab; label: string; icon: typeof BarChart3 }[] = [
    { key: 'overview', label: 'Overview', icon: BarChart3 },
    { key: 'beneficiaries', label: 'Beneficiaries', icon: Users },
    { key: 'programs', label: 'Programs', icon: ClipboardList },
    { key: 'financial', label: 'Financial', icon: DollarSign },
    { key: 'donors', label: 'Donors', icon: HeartHandshake },
    { key: 'impact', label: 'Impact', icon: Target },
  ];

  const handleExport = (section: string) => {
    let rows: string[][] = [];
    if (section === 'beneficiaries') {
      rows = [['County', 'Count'], ...data.beneficiariesByCounty.map((d) => [d.county, String(d.count)])];
      rows.push([], ['Status', 'Count'], ...data.beneficiariesByStatus.map((d) => [d.status, String(d.count)]));
      rows.push([], ['Gender', 'Count'], ...data.beneficiariesByGender.map((d) => [d.gender, String(d.count)]));
    } else if (section === 'programs') {
      rows = [['Type', 'Count'], ...data.programsByType.map((d) => [d.type, String(d.count)])];
      rows.push([], ['Status', 'Count'], ...data.programsByStatus.map((d) => [d.status, String(d.count)]));
    } else if (section === 'financial') {
      rows = [['Month', 'Amount (KSh)'], ...data.donationsByMonth.map((d) => [d.month, String(d.amount)])];
      rows.push([], ['Donor Type', 'Amount (KSh)'], ...data.donationsByDonorType.map((d) => [d.type, String(d.amount)]));
    } else if (section === 'donors') {
      rows = [['Total Donors', String(data.totalDonors)], ['Total Donations (KSh)', String(data.totalDonations)]];
      rows.push([], ['Donation Status', 'Count'], ...data.donationsByStatus.map((d) => [d.status, String(d.count)]));
    } else if (section === 'impact') {
      rows = [['Outcome Type', 'Count'], ...data.outcomesByType.map((d) => [d.type, String(d.count)])];
      rows.push([], ['Outcome Status', 'Count'], ...data.outcomesByStatus.map((d) => [d.status, String(d.count)]));
      rows.push([], ['KPIs', String(data.kpiCount)], ['Indicators', String(data.indicatorCount)], ['Measurements', String(data.measurementCount)]);
    } else {
      rows = [
        ['Metric', 'Value'],
        ['Total Beneficiaries', String(data.totalBeneficiaries)],
        ['Total Programs', String(data.totalPrograms)],
        ['Total Donations (KSh)', String(data.totalDonations)],
        ['Total Scholarships', String(data.totalScholarships)],
        ['Total Donors', String(data.totalDonors)],
        ['Total Volunteers', String(data.totalVolunteers)],
        ['Total Enterprises', String(data.totalEnterprises)],
        ['Total Partners', String(data.totalPartners)],
        ['Volunteer Hours', String(data.volunteerHours)],
        ['Mentorship Matches', String(data.mentorshipMatches)],
        ['KPIs', String(data.kpiCount)],
        ['Indicators', String(data.indicatorCount)],
        ['Measurements', String(data.measurementCount)],
        ['Avg Outcome Achievement', `${data.avgOutcomeAchievement}%`],
      ];
    }
    downloadCSV(rows, `analytics_${section}_export.csv`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Reports & Analytics</h1>
          <p className="text-earth-500 text-sm mt-0.5">Comprehensive dashboards across all organizational data</p>
        </div>
        <button onClick={() => handleExport('overview')} className="btn-secondary">
          <Download className="w-4 h-4" /> Export Overview
        </button>
      </div>

      {/* Tab navigation */}
      <div className="flex gap-1 border-b border-earth-100 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.key ? 'text-brand-700 border-b-2 border-brand-600' : 'text-earth-500 hover:text-earth-700'
              }`}>
              <Icon className="w-4 h-4" /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* Overview Dashboard */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Beneficiaries', value: data.totalBeneficiaries, icon: <Users className="w-5 h-5" />, color: 'text-brand-600' },
              { label: 'Programs', value: data.totalPrograms, icon: <ClipboardList className="w-5 h-5" />, color: 'text-info-600' },
              { label: 'Donations', value: `KSh ${(data.totalDonations / 1000000).toFixed(1)}M`, icon: <DollarSign className="w-5 h-5" />, color: 'text-success-600' },
              { label: 'Scholarships', value: data.totalScholarships, icon: <Award className="w-5 h-5" />, color: 'text-accent-600' },
              { label: 'Donors', value: data.totalDonors, icon: <HeartHandshake className="w-5 h-5" />, color: 'text-rose-600' },
              { label: 'Partners', value: data.totalPartners, icon: <Building2 className="w-5 h-5" />, color: 'text-brand-600' },
              { label: 'Volunteers', value: data.totalVolunteers, icon: <HeartHandshake className="w-5 h-5" />, color: 'text-teal-600' },
              { label: 'Enterprises', value: data.totalEnterprises, icon: <Briefcase className="w-5 h-5" />, color: 'text-orange-600' },
              { label: 'Volunteer Hours', value: data.volunteerHours, icon: <Activity className="w-5 h-5" />, color: 'text-cyan-600' },
              { label: 'Mentorship Matches', value: data.mentorshipMatches, icon: <HeartHandshake className="w-5 h-5" />, color: 'text-pink-600' },
              { label: 'KPIs', value: data.kpiCount, icon: <Target className="w-5 h-5" />, color: 'text-accent-600' },
              { label: 'Avg Achievement', value: `${data.avgOutcomeAchievement}%`, icon: <TrendingUp className="w-5 h-5" />, color: 'text-green-600' },
            ].map((item) => (
              <div key={item.label} className="card p-4">
                <div className={`inline-flex p-2 bg-earth-50 rounded-lg ${item.color} mb-2`}>{item.icon}</div>
                <p className="text-xl font-bold text-earth-800">{item.value}</p>
                <p className="text-xs text-earth-500">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard title="Donations Trend" onExport={() => handleExport('financial')}>
              {data.donationsByMonth.length === 0 ? <EmptyChart /> : (
                <div className="flex items-end justify-between gap-2 h-40">
                  {data.donationsByMonth.map((item) => {
                    const max = Math.max(...data.donationsByMonth.map((d) => d.amount), 1);
                    return (
                      <div key={item.month} className="flex-1 flex flex-col items-center gap-1">
                        <div className="w-full bg-brand-500 rounded-t-lg transition-all duration-500 hover:bg-brand-600" style={{ height: `${(item.amount / max) * 100}%`, minHeight: '4px' }} title={`KSh ${item.amount.toLocaleString()}`} />
                        <span className="text-xs text-earth-500">{item.month.slice(5)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>

            <ChartCard title="Beneficiary Status" onExport={() => handleExport('beneficiaries')}>
              {data.beneficiariesByStatus.length === 0 ? <EmptyChart /> : (
                <div className="space-y-3">
                  {data.beneficiariesByStatus.map((item) => {
                    const total = data.beneficiariesByStatus.reduce((s, d) => s + d.count, 0);
                    return (
                      <div key={item.status}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-earth-700 capitalize">{item.status}</span>
                          <span className="font-medium text-earth-600">{item.count} ({total > 0 ? Math.round((item.count / total) * 100) : 0}%)</span>
                        </div>
                        <div className="h-2 bg-earth-100 rounded-full overflow-hidden">
                          <div className="h-full bg-brand-500 rounded-full transition-all duration-500" style={{ width: `${total > 0 ? (item.count / total) * 100 : 0}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>
          </div>
        </div>
      )}

      {/* Beneficiary Dashboard */}
      {activeTab === 'beneficiaries' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Total Beneficiaries" value={data.totalBeneficiaries} icon={<Users className="w-6 h-6" />} color="brand" />
            <StatCard label="Counties Reached" value={data.beneficiariesByCounty.length} icon={<Target className="w-6 h-6" />} color="info" />
            <StatCard label="Active" value={data.beneficiariesByStatus.find((s) => s.status === 'active')?.count || 0} icon={<Activity className="w-6 h-6" />} color="accent" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard title="Beneficiaries by County" onExport={() => handleExport('beneficiaries')}>
              {data.beneficiariesByCounty.length === 0 ? <EmptyChart /> : (
                <div className="space-y-3">
                  {data.beneficiariesByCounty.map((item) => {
                    const max = Math.max(...data.beneficiariesByCounty.map((d) => d.count), 1);
                    return (
                      <div key={item.county}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-earth-700">{item.county}</span>
                          <span className="font-medium text-earth-600">{item.count}</span>
                        </div>
                        <div className="h-2 bg-earth-100 rounded-full overflow-hidden">
                          <div className="h-full bg-brand-500 rounded-full transition-all duration-500" style={{ width: `${(item.count / max) * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>
            <ChartCard title="Gender Distribution" onExport={() => handleExport('beneficiaries')}>
              {data.beneficiariesByGender.length === 0 ? <EmptyChart /> : (
                <div className="space-y-3">
                  {data.beneficiariesByGender.map((item) => {
                    const total = data.beneficiariesByGender.reduce((s, d) => s + d.count, 0);
                    const colors: Record<string, string> = { male: 'bg-info-500', female: 'bg-rose-500', other: 'bg-brand-500', unknown: 'bg-earth-400' };
                    return (
                      <div key={item.gender}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-earth-700 capitalize">{item.gender}</span>
                          <span className="font-medium text-earth-600">{item.count} ({total > 0 ? Math.round((item.count / total) * 100) : 0}%)</span>
                        </div>
                        <div className="h-2 bg-earth-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-500 ${colors[item.gender] || 'bg-earth-400'}`} style={{ width: `${total > 0 ? (item.count / total) * 100 : 0}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>
          </div>
        </div>
      )}

      {/* Programs Dashboard */}
      {activeTab === 'programs' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Total Programs" value={data.totalPrograms} icon={<ClipboardList className="w-6 h-6" />} color="brand" />
            <StatCard label="Active Programs" value={data.programsByStatus.find((s) => s.status === 'active')?.count || 0} icon={<Activity className="w-6 h-6" />} color="info" />
            <StatCard label="Program Types" value={data.programsByType.length} icon={<Target className="w-6 h-6" />} color="accent" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard title="Programs by Type" onExport={() => handleExport('programs')}>
              {data.programsByType.length === 0 ? <EmptyChart /> : (
                <div className="space-y-3">
                  {data.programsByType.map((item) => {
                    const max = Math.max(...data.programsByType.map((d) => d.count), 1);
                    const colors: Record<string, string> = { education: 'bg-info-500', mentorship: 'bg-brand-500', enterprise: 'bg-accent-500', community: 'bg-brand-500' };
                    return (
                      <div key={item.type}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-earth-700 capitalize">{item.type}</span>
                          <span className="font-medium text-earth-600">{item.count}</span>
                        </div>
                        <div className="h-2 bg-earth-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-500 ${colors[item.type] || 'bg-earth-400'}`} style={{ width: `${(item.count / max) * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>
            <ChartCard title="Programs by Status" onExport={() => handleExport('programs')}>
              {data.programsByStatus.length === 0 ? <EmptyChart /> : (
                <div className="space-y-3">
                  {data.programsByStatus.map((item) => {
                    const total = data.programsByStatus.reduce((s, d) => s + d.count, 0);
                    return (
                      <div key={item.status} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${item.status === 'active' ? 'bg-success-500' : item.status === 'completed' ? 'bg-info-500' : 'bg-earth-400'}`} />
                          <span className="text-sm text-earth-700 capitalize">{item.status}</span>
                        </div>
                        <span className="text-sm font-medium text-earth-600">{item.count} ({total > 0 ? Math.round((item.count / total) * 100) : 0}%)</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>
          </div>
        </div>
      )}

      {/* Financial Dashboard */}
      {activeTab === 'financial' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Total Donations" value={`KSh ${data.totalDonations.toLocaleString()}`} icon={<DollarSign className="w-6 h-6" />} color="brand" />
            <StatCard label="Avg per Month" value={`KSh ${data.donationsByMonth.length > 0 ? Math.round(data.totalDonations / data.donationsByMonth.length).toLocaleString() : 0}`} icon={<TrendingUp className="w-6 h-6" />} color="info" />
            <StatCard label="Donors" value={data.totalDonors} icon={<HeartHandshake className="w-6 h-6" />} color="accent" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard title="Donations Trend (Last 8 Months)" onExport={() => handleExport('financial')}>
              {data.donationsByMonth.length === 0 ? <EmptyChart /> : (
                <div className="flex items-end justify-between gap-2 h-40">
                  {data.donationsByMonth.map((item) => {
                    const max = Math.max(...data.donationsByMonth.map((d) => d.amount), 1);
                    return (
                      <div key={item.month} className="flex-1 flex flex-col items-center gap-1">
                        <div className="w-full bg-success-500 rounded-t-lg transition-all duration-500 hover:bg-success-600" style={{ height: `${(item.amount / max) * 100}%`, minHeight: '4px' }} title={`KSh ${item.amount.toLocaleString()}`} />
                        <span className="text-xs text-earth-500">{item.month.slice(5)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>
            <ChartCard title="Donations by Donor Type" onExport={() => handleExport('financial')}>
              {data.donationsByDonorType.length === 0 ? <EmptyChart /> : (
                <div className="space-y-3">
                  {data.donationsByDonorType.map((item) => {
                    const max = Math.max(...data.donationsByDonorType.map((d) => d.amount), 1);
                    return (
                      <div key={item.type}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-earth-700 capitalize">{item.type}</span>
                          <span className="font-medium text-earth-600">KSh {item.amount.toLocaleString()}</span>
                        </div>
                        <div className="h-2 bg-earth-100 rounded-full overflow-hidden">
                          <div className="h-full bg-success-500 rounded-full transition-all duration-500" style={{ width: `${(item.amount / max) * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>
          </div>
          <ChartCard title="Donation Status Breakdown" onExport={() => handleExport('donors')}>
            {data.donationsByStatus.length === 0 ? <EmptyChart /> : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {data.donationsByStatus.map((item) => (
                  <div key={item.status} className="text-center p-3 bg-earth-50 rounded-lg">
                    <p className="text-2xl font-bold text-earth-800">{item.count}</p>
                    <p className="text-xs text-earth-500 capitalize mt-1">{item.status}</p>
                  </div>
                ))}
              </div>
            )}
          </ChartCard>
        </div>
      )}

      {/* Donors Dashboard */}
      {activeTab === 'donors' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Total Donors" value={data.totalDonors} icon={<HeartHandshake className="w-6 h-6" />} color="brand" />
            <StatCard label="Total Donations" value={`KSh ${(data.totalDonations / 1000).toFixed(0)}K`} icon={<DollarSign className="w-6 h-6" />} color="info" />
            <StatCard label="Avg per Donor" value={`KSh ${data.totalDonors > 0 ? Math.round(data.totalDonations / data.totalDonors).toLocaleString() : 0}`} icon={<TrendingUp className="w-6 h-6" />} color="accent" />
          </div>
          <ChartCard title="Donations by Donor Type" onExport={() => handleExport('donors')}>
            {data.donationsByDonorType.length === 0 ? <EmptyChart /> : (
              <div className="space-y-3">
                {data.donationsByDonorType.map((item) => {
                  const total = data.donationsByDonorType.reduce((s, d) => s + d.amount, 0);
                  return (
                    <div key={item.type}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-earth-700 capitalize">{item.type}</span>
                        <span className="font-medium text-earth-600">KSh {item.amount.toLocaleString()} ({total > 0 ? Math.round((item.amount / total) * 100) : 0}%)</span>
                      </div>
                      <div className="h-2 bg-earth-100 rounded-full overflow-hidden">
                        <div className="h-full bg-rose-500 rounded-full transition-all duration-500" style={{ width: `${total > 0 ? (item.amount / total) * 100 : 0}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ChartCard>
        </div>
      )}

      {/* Impact Dashboard */}
      {activeTab === 'impact' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="KPIs Defined" value={data.kpiCount} icon={<Target className="w-6 h-6" />} color="brand" />
            <StatCard label="Indicators Tracked" value={data.indicatorCount} icon={<TrendingUp className="w-6 h-6" />} color="info" />
            <StatCard label="Data Points" value={data.measurementCount} icon={<Activity className="w-6 h-6" />} color="accent" />
            <StatCard label="Avg Achievement" value={`${data.avgOutcomeAchievement}%`} icon={<Award className="w-6 h-6" />} color="brand" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard title="Outcomes by Type" onExport={() => handleExport('impact')}>
              {data.outcomesByType.length === 0 ? <EmptyChart /> : (
                <div className="space-y-3">
                  {data.outcomesByType.map((item) => {
                    const max = Math.max(...data.outcomesByType.map((d) => d.count), 1);
                    const colors: Record<string, string> = { output: 'bg-info-500', outcome: 'bg-brand-500', impact: 'bg-success-500' };
                    return (
                      <div key={item.type}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-earth-700 capitalize">{item.type}</span>
                          <span className="font-medium text-earth-600">{item.count}</span>
                        </div>
                        <div className="h-2 bg-earth-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-500 ${colors[item.type] || 'bg-earth-400'}`} style={{ width: `${(item.count / max) * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>
            <ChartCard title="Outcomes by Status" onExport={() => handleExport('impact')}>
              {data.outcomesByStatus.length === 0 ? <EmptyChart /> : (
                <div className="space-y-3">
                  {data.outcomesByStatus.map((item) => {
                    const total = data.outcomesByStatus.reduce((s, d) => s + d.count, 0);
                    const colors: Record<string, string> = { on_track: 'bg-info-500', achieved: 'bg-success-500', at_risk: 'bg-warning-500', delayed: 'bg-error-500', not_started: 'bg-earth-400' };
                    return (
                      <div key={item.status} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${colors[item.status] || 'bg-earth-400'}`} />
                          <span className="text-sm text-earth-700 capitalize">{item.status.replace(/_/g, ' ')}</span>
                        </div>
                        <span className="text-sm font-medium text-earth-600">{item.count} ({total > 0 ? Math.round((item.count / total) * 100) : 0}%)</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>
          </div>
          <ChartCard title="Scholarship Status Distribution" onExport={() => handleExport('impact')}>
            {data.scholarshipsByStatus.length === 0 ? <EmptyChart /> : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {data.scholarshipsByStatus.map((item) => (
                  <div key={item.status} className="text-center p-3 bg-earth-50 rounded-lg">
                    <p className="text-2xl font-bold text-earth-800">{item.count}</p>
                    <p className="text-xs text-earth-500 capitalize mt-1">{item.status.replace(/_/g, ' ')}</p>
                  </div>
                ))}
              </div>
            )}
          </ChartCard>
        </div>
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

function ChartCard({ title, children, onExport }: { title: string; children: React.ReactNode; onExport?: () => void }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-earth-800">{title}</h3>
        {onExport && (
          <button onClick={onExport} className="text-xs text-brand-600 font-medium hover:text-brand-700 flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function EmptyChart() {
  return <p className="text-sm text-earth-400">No data available</p>;
}
