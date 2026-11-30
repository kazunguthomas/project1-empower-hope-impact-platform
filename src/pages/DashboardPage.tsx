import { useEffect, useState, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useTracking } from '../lib/tracking';
import { StatCard } from '../components/StatCard';
import { PageLoader, ErrorState } from '../components/Loading';
import { useRouter } from '../context/RouterContext';
import {
  Users, GraduationCap, Briefcase, Building2, Award, HeartHandshake,
  TrendingUp, ClipboardList, DollarSign, Bell, AlertTriangle,
  CheckCircle2, Clock, ArrowUpRight, ArrowDownRight, Target,
  PieChart, Activity, BookOpen, FolderKanban, Lightbulb, Paperclip,
  Star, Sparkles, Radio, Zap, BookMarked,
} from 'lucide-react';
import type { UserRole, DailyReflection, StudentProject, InnovationIdea, EvidenceItem } from '../types';

interface DashboardStats {
  beneficiaries: number;
  activeBeneficiaries: number;
  graduatedBeneficiaries: number;
  activePrograms: number;
  totalPrograms: number;
  scholarships: number;
  mentors: number;
  enterprises: number;
  volunteers: number;
  donors: number;
  totalDonations: number;
  monthlyDonations: number;
  enrollments: number;
  pendingApplications: number;
  pendingReports: number;
  overdueReports: number;
  activeMatches: number;
  outcomesAchieved: number;
  outcomesTotal: number;
}

interface ProgramPerf {
  id: string;
  name: string;
  status: string;
  enrollmentCount: number;
  budget: number;
  program_type: string;
}

interface BeneficiaryBreakdown {
  status: string;
  count: number;
}

interface DonationTrend {
  month: string;
  amount: number;
}

interface ImpactData {
  outcomesByType: { type: string; achieved: number; total: number }[];
  avgAchievement: number;
}

interface Notification {
  id: string;
  type: 'alert' | 'info' | 'success' | 'warning';
  title: string;
  message: string;
  time: string;
  link?: string;
}

const STATUS_COLORS: Record<string, string> = {
  active: 'bg-brand-500',
  inactive: 'bg-earth-400',
  graduated: 'bg-info-500',
  withdrawn: 'bg-error-500',
};

const STATUS_STROKE_COLORS: Record<string, string> = {
  active: '#22c55e',
  inactive: '#a8a29e',
  graduated: '#2563eb',
  withdrawn: '#dc2626',
};

const PROGRAM_TYPE_COLORS: Record<string, string> = {
  education: 'bg-info-500',
  mentorship: 'bg-brand-500',
  enterprise: 'bg-accent-500',
  community: 'bg-accent-500',
  vocational: 'bg-accent-500',
};

const NOTIFICATION_STYLES = {
  alert: { icon: AlertTriangle, bg: 'bg-error-50', border: 'border-error-200', text: 'text-error-700', iconColor: 'text-error-500' },
  warning: { icon: Clock, bg: 'bg-warning-50', border: 'border-warning-200', text: 'text-warning-700', iconColor: 'text-warning-500' },
  info: { icon: Bell, bg: 'bg-info-50', border: 'border-info-200', text: 'text-info-700', iconColor: 'text-info-500' },
  success: { icon: CheckCircle2, bg: 'bg-success-50', border: 'border-success-200', text: 'text-success-700', iconColor: 'text-success-500' },
};

export function DashboardPage() {
  const { profile } = useAuth();
  const { navigate } = useRouter();
  const { trackClick } = useTracking();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [programPerf, setProgramPerf] = useState<ProgramPerf[]>([]);
  const [beneficiaryBreakdown, setBeneficiaryBreakdown] = useState<BeneficiaryBreakdown[]>([]);
  const [donationTrend, setDonationTrend] = useState<DonationTrend[]>([]);
  const [impact, setImpact] = useState<ImpactData | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveActivity, setLiveActivity] = useState<Array<{ id: string; type: string; label: string; time: string }>>([]);
  const [beneficiaryData, setBeneficiaryData] = useState<{ reflections: DailyReflection[]; projects: StudentProject[]; innovations: InnovationIdea[]; evidence: EvidenceItem[]; competencies: Array<{ status: string }> }>({ reflections: [], projects: [], innovations: [], evidence: [], competencies: [] });
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.allSettled([
        supabase.from('beneficiaries').select('*', { count: 'exact', head: true }),
        supabase.from('beneficiaries').select('status'),
        supabase.from('programs').select('*', { count: 'exact', head: true }),
        supabase.from('programs').select('*', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('programs').select('id,name,status,budget,program_type').eq('status', 'active').order('created_at', { ascending: false }).limit(5),
        supabase.from('scholarships').select('*', { count: 'exact', head: true }),
        supabase.from('mentors').select('*', { count: 'exact', head: true }),
        supabase.from('enterprises').select('*', { count: 'exact', head: true }),
        supabase.from('volunteers').select('*', { count: 'exact', head: true }),
        supabase.from('donors').select('*', { count: 'exact', head: true }),
        supabase.from('donations').select('amount,donation_date'),
        supabase.from('enrollments').select('*', { count: 'exact', head: true }).eq('status', 'enrolled'),
        supabase.from('scholarship_applications').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('reports').select('id,status,due_date,priority'),
        supabase.from('mentorship_matches').select('*', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('outcomes').select('outcome_type,achievement_percentage,status'),
        supabase.from('enrollments').select('program_id').eq('status', 'enrolled'),
      ]);

      const getCount = (r: PromiseSettledResult<{ count: number | null }>): number =>
        r.status === 'fulfilled' ? (r.value.count || 0) : 0;

      const getData = <T,>(r: PromiseSettledResult<{ data: T[] | null }>): T[] =>
        r.status === 'fulfilled' ? (r.value.data || []) : [];

      const allBeneficiaries = getData(results[1] as PromiseSettledResult<{ data: { status: string }[] | null }>);
      const statusMap = new Map<string, number>();
      allBeneficiaries.forEach((b) => {
        statusMap.set(b.status, (statusMap.get(b.status) || 0) + 1);
      });
      const beneficiaryBreakdown = Array.from(statusMap.entries()).map(([status, count]) => ({ status, count }));
      setBeneficiaryBreakdown(beneficiaryBreakdown);

      const activeProgramsList = getData(results[4] as PromiseSettledResult<{ data: { id: string; name: string; status: string; budget: number; program_type: string }[] | null }>);
      const enrollmentProgramIds = getData(results[16] as PromiseSettledResult<{ data: { program_id: string }[] | null }>);
      const enrollmentCountMap = new Map<string, number>();
      enrollmentProgramIds.forEach((e) => {
        enrollmentCountMap.set(e.program_id, (enrollmentCountMap.get(e.program_id) || 0) + 1);
      });
      const programPerf: ProgramPerf[] = activeProgramsList.map((p) => ({
        id: p.id,
        name: p.name,
        status: p.status,
        budget: p.budget,
        program_type: p.program_type,
        enrollmentCount: enrollmentCountMap.get(p.id) || 0,
      }));
      setProgramPerf(programPerf);

      const allDonations = getData(results[10] as PromiseSettledResult<{ data: { amount: number; donation_date: string }[] | null }>);
      const totalDonations = allDonations.reduce((s, d) => s + Number(d.amount), 0);
      const now = new Date();
      const currentMonth = now.toISOString().slice(0, 7);
      const monthlyDonations = allDonations
        .filter((d) => (d.donation_date || '').slice(0, 7) === currentMonth)
        .reduce((s, d) => s + Number(d.amount), 0);

      const monthMap = new Map<string, number>();
      allDonations.forEach((d) => {
        const month = (d.donation_date || '').slice(0, 7);
        if (month) monthMap.set(month, (monthMap.get(month) || 0) + Number(d.amount));
      });
      const donationTrend = Array.from(monthMap.entries())
        .map(([month, amount]) => ({ month, amount }))
        .sort((a, b) => a.month.localeCompare(b.month))
        .slice(-6);
      setDonationTrend(donationTrend);

      const allReports = getData(results[13] as PromiseSettledResult<{ data: { id: string; status: string; due_date: string | null; priority: string }[] | null }>);
      const pendingReports = allReports.filter((r) => r.status === 'draft' || r.status === 'submitted' || r.status === 'under_review').length;
      const today = now.toISOString().slice(0, 10);
      const overdueReports = allReports.filter((r) => r.due_date && r.due_date < today && r.status !== 'approved' && r.status !== 'archived').length;

      const allOutcomes = getData(results[15] as PromiseSettledResult<{ data: { outcome_type: string; achievement_percentage: number; status: string }[] | null }>);
      const outcomesByTypeMap = new Map<string, { achieved: number; total: number }>();
      allOutcomes.forEach((o) => {
        const type = o.outcome_type || 'other';
        const existing = outcomesByTypeMap.get(type) || { achieved: 0, total: 0 };
        existing.total++;
        if (o.status === 'achieved' || o.achievement_percentage >= 100) existing.achieved++;
        outcomesByTypeMap.set(type, existing);
      });
      const outcomesByType = Array.from(outcomesByTypeMap.entries()).map(([type, v]) => ({ type, ...v }));
      const outcomesAchieved = allOutcomes.filter((o) => o.status === 'achieved' || o.achievement_percentage >= 100).length;
      const avgAchievement = allOutcomes.length > 0
        ? allOutcomes.reduce((s, o) => s + (o.achievement_percentage || 0), 0) / allOutcomes.length
        : 0;
      setImpact({ outcomesByType, avgAchievement });

      const notifs: Notification[] = [];
      const pendingApps = getCount(results[12] as PromiseSettledResult<{ count: number | null }>);
      if (pendingApps > 0) {
        notifs.push({
          id: 'pending-apps',
          type: 'info',
          title: 'Pending Scholarship Applications',
          message: `${pendingApps} application(s) awaiting review`,
          time: 'Now',
          link: '/scholarships',
        });
      }
      if (overdueReports > 0) {
        notifs.push({
          id: 'overdue-reports',
          type: 'alert',
          title: 'Overdue Reports',
          message: `${overdueReports} report(s) past their due date`,
          time: 'Today',
          link: '/reports',
        });
      }
      if (pendingReports > 0) {
        notifs.push({
          id: 'pending-reports',
          type: 'warning',
          title: 'Reports Needing Review',
          message: `${pendingReports} report(s) pending submission or review`,
          time: 'Today',
          link: '/reports',
        });
      }
      const withdrawnCount = beneficiaryBreakdown.find((b) => b.status === 'withdrawn')?.count || 0;
      if (withdrawnCount > 0) {
        notifs.push({
          id: 'withdrawn-beneficiaries',
          type: 'warning',
          title: 'Withdrawn Beneficiaries',
          message: `${withdrawnCount} beneficiary(ies) have withdrawn from programs`,
          time: 'Recent',
          link: '/beneficiaries',
        });
      }
      const graduatedCount = beneficiaryBreakdown.find((b) => b.status === 'graduated')?.count || 0;
      if (graduatedCount > 0) {
        notifs.push({
          id: 'graduated-beneficiaries',
          type: 'success',
          title: 'Beneficiaries Graduated',
          message: `${graduatedCount} beneficiary(ies) have successfully graduated`,
          time: 'Recent',
          link: '/beneficiaries',
        });
      }
      setNotifications(notifs);

      setStats({
        beneficiaries: getCount(results[0] as PromiseSettledResult<{ count: number | null }>),
        activeBeneficiaries: beneficiaryBreakdown.find((b) => b.status === 'active')?.count || 0,
        graduatedBeneficiaries: graduatedCount,
        activePrograms: getCount(results[3] as PromiseSettledResult<{ count: number | null }>),
        totalPrograms: getCount(results[2] as PromiseSettledResult<{ count: number | null }>),
        scholarships: getCount(results[5] as PromiseSettledResult<{ count: number | null }>),
        mentors: getCount(results[6] as PromiseSettledResult<{ count: number | null }>),
        enterprises: getCount(results[7] as PromiseSettledResult<{ count: number | null }>),
        volunteers: getCount(results[8] as PromiseSettledResult<{ count: number | null }>),
        donors: getCount(results[9] as PromiseSettledResult<{ count: number | null }>),
        totalDonations,
        monthlyDonations,
        enrollments: getCount(results[11] as PromiseSettledResult<{ count: number | null }>),
        pendingApplications: pendingApps,
        pendingReports,
        overdueReports,
        activeMatches: getCount(results[14] as PromiseSettledResult<{ count: number | null }>),
        outcomesAchieved,
        outcomesTotal: allOutcomes.length,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  // Real-time subscriptions for live updates
  useEffect(() => {
    if (!profile) return;
    const isStudent = profile.role === 'beneficiary';
    const tables = isStudent
      ? ['daily_reflections', 'student_projects', 'innovation_ideas', 'evidence_library', 'student_competencies']
      : ['beneficiaries', 'programs', 'donations', 'enrollments', 'daily_reflections', 'student_projects'];

    const channel = supabase
      .channel(`dashboard-realtime-${profile.id}`)
      .on('postgres_changes', { event: '*', schema: 'public' }, (payload) => {
        if (tables.includes(payload.table)) {
          loadDashboard();
          setLiveActivity((prev) => [
            { id: `${Date.now()}`, type: payload.table, label: `${payload.eventType} on ${payload.table}`, time: 'Just now' },
            ...prev.slice(0, 9),
          ]);
        }
      })
      .subscribe((status) => {
        setRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => { supabase.removeChannel(channel); };
  }, [profile, loadDashboard]);

  // Load beneficiary-specific data for students
  useEffect(() => {
    if (!profile || profile.role !== 'beneficiary') return;
    (async () => {
      const [reflections, projects, innovations, evidence, competencies] = await Promise.all([
        supabase.from('daily_reflections').select('*').eq('beneficiary_id', profile.id).order('reflection_date', { ascending: false }).limit(5),
        supabase.from('student_projects').select('*').eq('beneficiary_id', profile.id).order('created_at', { ascending: false }),
        supabase.from('innovation_ideas').select('*').eq('beneficiary_id', profile.id).order('created_at', { ascending: false }).limit(3),
        supabase.from('evidence_library').select('*').eq('beneficiary_id', profile.id).order('created_at', { ascending: false }).limit(6),
        supabase.from('student_competencies').select('status').eq('beneficiary_id', profile.id),
      ]);
      setBeneficiaryData({
        reflections: (reflections.data || []) as DailyReflection[],
        projects: (projects.data || []) as StudentProject[],
        innovations: (innovations.data || []) as InnovationIdea[],
        evidence: (evidence.data || []) as EvidenceItem[],
        competencies: (competencies.data || []) as Array<{ status: string }>,
      });
    })();
  }, [profile]);

  const maxDonation = useMemo(() => Math.max(...donationTrend.map((d) => d.amount), 1), [donationTrend]);
  const maxEnrollment = useMemo(() => Math.max(...programPerf.map((p) => p.enrollmentCount), 1), [programPerf]);
  const totalBeneficiaryBreakdown = useMemo(() => beneficiaryBreakdown.reduce((s, b) => s + b.count, 0), [beneficiaryBreakdown]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;
  if (!stats || !profile) return null;

  const role = profile.role as UserRole;
  const isStaff = !['donor', 'beneficiary'].includes(role);

  const getCardsForRole = () => {
    switch (role) {
      case 'super_admin':
      case 'executive':
        return [
          { label: 'Total Beneficiaries', value: stats.beneficiaries, icon: <Users className="w-6 h-6" />, color: 'brand' as const, trend: { value: `${stats.activeBeneficiaries} active`, positive: true } },
          { label: 'Active Programs', value: stats.activePrograms, icon: <ClipboardList className="w-6 h-6" />, color: 'info' as const, trend: { value: `${stats.totalPrograms} total`, positive: true } },
          { label: 'Total Donations', value: `KSh ${stats.totalDonations.toLocaleString()}`, icon: <DollarSign className="w-6 h-6" />, color: 'accent' as const, trend: { value: `KSh ${stats.monthlyDonations.toLocaleString()} this month`, positive: true } },
          { label: 'Active Enrollments', value: stats.enrollments, icon: <GraduationCap className="w-6 h-6" />, color: 'error' as const },
          { label: 'Scholarships', value: stats.scholarships, icon: <Award className="w-6 h-6" />, color: 'accent' as const },
          { label: 'Active Mentorships', value: stats.activeMatches, icon: <HeartHandshake className="w-6 h-6" />, color: 'brand' as const },
          { label: 'Enterprises', value: stats.enterprises, icon: <Briefcase className="w-6 h-6" />, color: 'info' as const },
          { label: 'Volunteers', value: stats.volunteers, icon: <HeartHandshake className="w-6 h-6" />, color: 'error' as const },
          { label: 'Donors', value: stats.donors, icon: <Building2 className="w-6 h-6" />, color: 'accent' as const },
          { label: 'Outcomes Achieved', value: `${stats.outcomesAchieved}/${stats.outcomesTotal}`, icon: <Target className="w-6 h-6" />, color: 'brand' as const },
        ];
      case 'program_manager':
      case 'admin_manager':
      case 'operations_manager':
        return [
          { label: 'Total Beneficiaries', value: stats.beneficiaries, icon: <Users className="w-6 h-6" />, color: 'brand' as const, trend: { value: `${stats.activeBeneficiaries} active`, positive: true } },
          { label: 'Active Programs', value: stats.activePrograms, icon: <ClipboardList className="w-6 h-6" />, color: 'info' as const },
          { label: 'Active Enrollments', value: stats.enrollments, icon: <GraduationCap className="w-6 h-6" />, color: 'error' as const },
          { label: 'Pending Applications', value: stats.pendingApplications, icon: <TrendingUp className="w-6 h-6" />, color: 'error' as const },
          { label: 'Scholarships', value: stats.scholarships, icon: <Award className="w-6 h-6" />, color: 'accent' as const },
          { label: 'Active Mentorships', value: stats.activeMatches, icon: <HeartHandshake className="w-6 h-6" />, color: 'brand' as const },
        ];
      case 'community_manager':
        return [
          { label: 'Total Beneficiaries', value: stats.beneficiaries, icon: <Users className="w-6 h-6" />, color: 'brand' as const },
          { label: 'Active Programs', value: stats.activePrograms, icon: <ClipboardList className="w-6 h-6" />, color: 'info' as const },
          { label: 'Active Enrollments', value: stats.enrollments, icon: <GraduationCap className="w-6 h-6" />, color: 'error' as const },
          { label: 'Pending Applications', value: stats.pendingApplications, icon: <TrendingUp className="w-6 h-6" />, color: 'error' as const },
          { label: 'Volunteers', value: stats.volunteers, icon: <HeartHandshake className="w-6 h-6" />, color: 'accent' as const },
        ];
      case 'finance_manager':
        return [
          { label: 'Total Donations', value: `KSh ${stats.totalDonations.toLocaleString()}`, icon: <DollarSign className="w-6 h-6" />, color: 'accent' as const, trend: { value: `KSh ${stats.monthlyDonations.toLocaleString()} this month`, positive: true } },
          { label: 'Donors', value: stats.donors, icon: <Building2 className="w-6 h-6" />, color: 'brand' as const },
          { label: 'Active Programs', value: stats.activePrograms, icon: <ClipboardList className="w-6 h-6" />, color: 'info' as const },
          { label: 'Beneficiaries', value: stats.beneficiaries, icon: <Users className="w-6 h-6" />, color: 'error' as const },
        ];
      case 'field_officer':
        return [
          { label: 'Total Beneficiaries', value: stats.beneficiaries, icon: <Users className="w-6 h-6" />, color: 'brand' as const },
          { label: 'Active Programs', value: stats.activePrograms, icon: <ClipboardList className="w-6 h-6" />, color: 'info' as const },
          { label: 'Active Enrollments', value: stats.enrollments, icon: <GraduationCap className="w-6 h-6" />, color: 'error' as const },
          { label: 'Enterprises', value: stats.enterprises, icon: <Briefcase className="w-6 h-6" />, color: 'accent' as const },
        ];
      case 'mentor':
        return [
          { label: 'Total Beneficiaries', value: stats.beneficiaries, icon: <Users className="w-6 h-6" />, color: 'brand' as const },
          { label: 'Active Programs', value: stats.activePrograms, icon: <ClipboardList className="w-6 h-6" />, color: 'info' as const },
          { label: 'Active Mentorships', value: stats.activeMatches, icon: <HeartHandshake className="w-6 h-6" />, color: 'accent' as const },
        ];
      case 'donor':
        return [
          { label: 'Active Programs', value: stats.activePrograms, icon: <ClipboardList className="w-6 h-6" />, color: 'info' as const },
          { label: 'Beneficiaries Reached', value: stats.beneficiaries, icon: <Users className="w-6 h-6" />, color: 'brand' as const },
          { label: 'Scholarships', value: stats.scholarships, icon: <Award className="w-6 h-6" />, color: 'accent' as const },
          { label: 'Enterprises Supported', value: stats.enterprises, icon: <Briefcase className="w-6 h-6" />, color: 'error' as const },
        ];
      case 'beneficiary':
        return [
          { label: 'Active Programs', value: stats.activePrograms, icon: <ClipboardList className="w-6 h-6" />, color: 'brand' as const },
          { label: 'Scholarships Available', value: stats.scholarships, icon: <Award className="w-6 h-6" />, color: 'accent' as const },
        ];
      default:
        return [];
    }
  };

  const cards = getCardsForRole();
  const showFinancials = ['super_admin', 'executive', 'finance_manager', 'admin_manager'].includes(role);
  const showImpact = ['super_admin', 'executive', 'program_manager', 'donor'].includes(role);
  const showProgramPerf = ['super_admin', 'executive', 'program_manager', 'admin_manager', 'operations_manager', 'field_officer'].includes(role);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">
            Welcome back, {profile.full_name.split(' ')[0]}
          </h1>
          <p className="text-earth-500 mt-1">
            Here's what's happening across Empower Hope Kenya today.
          </p>
        </div>
        {isStaff && (
          <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-xl border border-earth-200 shadow-sm">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-brand-500" />
            </span>
            <span className="text-sm font-medium text-earth-600">Live data</span>
          </div>
        )}
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {cards.map((card) => (
          <StatCard
            key={card.label}
            label={card.label}
            value={card.value}
            icon={card.icon}
            color={card.color}
            trend={'trend' in card ? card.trend : undefined}
          />
        ))}
      </div>

      {/* Notifications & Alerts */}
      {isStaff && notifications.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-5 h-5 text-earth-600" />
            <h3 className="text-lg font-bold text-earth-800">Notifications & Alerts</h3>
            <span className="ml-auto badge bg-error-100 text-error-700 border-error-200">
              {notifications.filter((n) => n.type === 'alert' || n.type === 'warning').length} urgent
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {notifications.map((n) => {
              const style = NOTIFICATION_STYLES[n.type];
              const Icon = style.icon;
              return (
                <button
                  key={n.id}
                  onClick={() => n.link && navigate(n.link)}
                  className={`flex items-start gap-3 p-3 rounded-lg border ${style.bg} ${style.border} hover:shadow-sm transition-all text-left`}
                >
                  <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${style.iconColor}`} />
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold ${style.text}`}>{n.title}</p>
                    <p className="text-sm text-earth-600 mt-0.5">{n.message}</p>
                    <p className="text-xs text-earth-400 mt-1">{n.time}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Program Performance Metrics */}
      {showProgramPerf && programPerf.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-5 h-5 text-earth-600" />
            <h3 className="text-lg font-bold text-earth-800">Program Performance</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-earth-200">
                  <th className="table-header pb-2 pr-4">Program</th>
                  <th className="table-header pb-2 pr-4">Type</th>
                  <th className="table-header pb-2 pr-4">Status</th>
                  <th className="table-header pb-2 pr-4">Enrollments</th>
                  <th className="table-header pb-2 pr-4">Budget</th>
                  <th className="table-header pb-2">Enrollment Level</th>
                </tr>
              </thead>
              <tbody>
                {programPerf.map((p) => (
                  <tr key={p.id} className="border-b border-earth-100 hover:bg-earth-50 transition-colors">
                    <td className="py-3 pr-4 text-sm font-medium text-earth-800">{p.name}</td>
                    <td className="py-3 pr-4 text-sm text-earth-600 capitalize">{p.program_type}</td>
                    <td className="py-3 pr-4">
                      <span className="badge bg-success-100 text-success-700 border-success-200 capitalize">
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-sm font-medium text-earth-700">{p.enrollmentCount}</td>
                    <td className="py-3 pr-4 text-sm text-earth-600">KSh {p.budget.toLocaleString()}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 bg-earth-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand-500 rounded-full transition-all duration-500"
                            style={{ width: `${(p.enrollmentCount / maxEnrollment) * 100}%` }}
                          />
                        </div>
                        <span className="text-xs text-earth-500">{Math.round((p.enrollmentCount / maxEnrollment) * 100)}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Beneficiary Statistics */}
        {isStaff && beneficiaryBreakdown.length > 0 && (
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <PieChart className="w-5 h-5 text-earth-600" />
              <h3 className="text-lg font-bold text-earth-800">Beneficiary Statistics</h3>
            </div>
            <div className="flex items-center gap-6">
              {/* Donut chart visualization */}
              <div className="relative w-32 h-32 shrink-0">
                <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                  {(() => {
                    let offset = 0;
                    const circumference = 2 * Math.PI * 15.9155;
                    return beneficiaryBreakdown.map((b) => {
                      const pct = totalBeneficiaryBreakdown > 0 ? b.count / totalBeneficiaryBreakdown : 0;
                      const dash = pct * circumference;
                      const seg = (
                        <circle
                          key={b.status}
                          cx="18"
                          cy="18"
                          r="15.9155"
                          fill="none"
                          strokeWidth="3.5"
                          stroke={STATUS_STROKE_COLORS[b.status] || '#a8a29e'}
                          strokeDasharray={`${dash} ${circumference - dash}`}
                          strokeDashoffset={-offset}
                        />
                      );
                      offset += dash;
                      return seg;
                    });
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold text-earth-800">{stats.beneficiaries}</span>
                  <span className="text-xs text-earth-500">Total</span>
                </div>
              </div>
              <div className="flex-1 space-y-2">
                {beneficiaryBreakdown.map((b) => (
                  <div key={b.status} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${STATUS_COLORS[b.status] || 'bg-earth-400'}`} />
                      <span className="text-sm text-earth-700 capitalize">{b.status}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-earth-800">{b.count}</span>
                      <span className="text-xs text-earth-400">
                        ({totalBeneficiaryBreakdown > 0 ? Math.round((b.count / totalBeneficiaryBreakdown) * 100) : 0}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Financial Summary */}
        {showFinancials && (
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <DollarSign className="w-5 h-5 text-earth-600" />
              <h3 className="text-lg font-bold text-earth-800">Financial Summary</h3>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-accent-50 rounded-lg">
                  <p className="text-xs text-earth-500 font-medium">Total Donations</p>
                  <p className="text-xl font-bold text-earth-800 mt-1">KSh {stats.totalDonations.toLocaleString()}</p>
                </div>
                <div className="p-3 bg-brand-50 rounded-lg">
                  <p className="text-xs text-earth-500 font-medium">This Month</p>
                  <p className="text-xl font-bold text-earth-800 mt-1">KSh {stats.monthlyDonations.toLocaleString()}</p>
                </div>
                <div className="p-3 bg-info-50 rounded-lg">
                  <p className="text-xs text-earth-500 font-medium">Total Donors</p>
                  <p className="text-xl font-bold text-earth-800 mt-1">{stats.donors}</p>
                </div>
                <div className="p-3 bg-error-50 rounded-lg">
                  <p className="text-xs text-earth-500 font-medium">Active Programs</p>
                  <p className="text-xl font-bold text-earth-800 mt-1">{stats.activePrograms}</p>
                </div>
              </div>
              {donationTrend.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-earth-600 mb-2">Donation Trend (Last 6 Months)</p>
                  <div className="flex items-end justify-between gap-2 h-24">
                    {donationTrend.map((item) => (
                      <div key={item.month} className="flex-1 flex flex-col items-center gap-1">
                        <div
                          className="w-full bg-accent-500 rounded-t-lg transition-all duration-500 hover:bg-accent-600"
                          style={{ height: `${(item.amount / maxDonation) * 100}%`, minHeight: '4px' }}
                          title={`KSh ${item.amount.toLocaleString()}`}
                        />
                        <span className="text-xs text-earth-500">{item.month.slice(5)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Impact Visualization */}
        {showImpact && impact && impact.outcomesByType.length > 0 && (
          <div className="card p-5 lg:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <Target className="w-5 h-5 text-earth-600" />
              <h3 className="text-lg font-bold text-earth-800">Impact Visualization</h3>
              <div className="ml-auto flex items-center gap-2">
                <span className="text-sm text-earth-500">Average Achievement:</span>
                <span className="text-sm font-bold text-brand-600">{Math.round(impact.avgAchievement)}%</span>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {impact.outcomesByType.map((o) => {
                const pct = o.total > 0 ? (o.achieved / o.total) * 100 : 0;
                return (
                  <div key={o.type} className="p-4 bg-earth-50 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-earth-700 capitalize">{o.type.replace(/_/g, ' ')}</span>
                      <span className="text-sm font-bold text-earth-800">{o.achieved}/{o.total}</span>
                    </div>
                    <div className="h-3 bg-earth-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-brand-400 to-brand-600 rounded-full transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-earth-500 mt-1.5">{Math.round(pct)}% achieved</p>
                  </div>
                );
              })}
            </div>
            {/* Overall impact ring */}
            <div className="mt-4 flex items-center gap-6 p-4 bg-gradient-to-br from-brand-50 to-accent-50 rounded-lg">
              <div className="relative w-20 h-20 shrink-0">
                <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                  <circle cx="18" cy="18" r="15.9155" fill="none" strokeWidth="3.5" className="text-earth-200" stroke="currentColor" />
                  <circle
                    cx="18" cy="18" r="15.9155"
                    fill="none"
                    strokeWidth="3.5"
                    className="text-brand-500"
                    stroke="currentColor"
                    strokeDasharray={`${(impact.avgAchievement / 100) * 100} 100`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-lg font-bold text-earth-800">{Math.round(impact.avgAchievement)}%</span>
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold text-earth-800">Overall Impact Score</p>
                <p className="text-sm text-earth-500 mt-0.5">
                  {stats.outcomesAchieved} of {stats.outcomesTotal} outcomes fully achieved across all programs
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Activity Feed (staff) */}
      {isStaff && liveActivity.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Radio className={`w-5 h-5 ${realtimeConnected ? 'text-success-500' : 'text-earth-400'}`} />
            <h3 className="text-lg font-bold text-earth-800">Live Activity</h3>
            {realtimeConnected && <span className="ml-auto flex items-center gap-1.5 text-xs text-success-600"><span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success-400 opacity-75" /><span className="relative inline-flex rounded-full h-2 w-2 bg-success-500" /></span> Real-time</span>}
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {liveActivity.map((a) => (
              <div key={a.id} className="flex items-center gap-3 p-2 bg-earth-50 rounded-lg">
                <Zap className="w-4 h-4 text-brand-500 shrink-0" />
                <span className="text-sm text-earth-600 flex-1">{a.label}</span>
                <span className="text-xs text-earth-400 shrink-0">{a.time}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Beneficiary real-time dashboard */}
      {role === 'beneficiary' && (
        <div className="space-y-4">
          {/* Real-time status indicator */}
          <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-xl border border-earth-200 shadow-sm">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-brand-500" />
            </span>
            <span className="text-sm font-medium text-earth-600">{realtimeConnected ? 'Live tracking active' : 'Connecting...'}</span>
          </div>

          {/* My Learning Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <button onClick={() => { trackClick('View Reflections'); navigate('/daily-reflection'); }} className="card p-4 text-left hover:shadow-md transition-all">
              <div className="flex items-center gap-2 mb-2"><BookOpen className="w-5 h-5 text-brand-500" /><span className="text-sm text-earth-500">Reflections</span></div>
              <p className="text-2xl font-bold text-earth-800">{beneficiaryData.reflections.length}</p>
            </button>
            <button onClick={() => { trackClick('View Projects'); navigate('/projects'); }} className="card p-4 text-left hover:shadow-md transition-all">
              <div className="flex items-center gap-2 mb-2"><FolderKanban className="w-5 h-5 text-accent-500" /><span className="text-sm text-earth-500">Projects</span></div>
              <p className="text-2xl font-bold text-earth-800">{beneficiaryData.projects.length}</p>
            </button>
            <button onClick={() => { trackClick('View Evidence'); navigate('/evidence-library'); }} className="card p-4 text-left hover:shadow-md transition-all">
              <div className="flex items-center gap-2 mb-2"><Paperclip className="w-5 h-5 text-info-500" /><span className="text-sm text-earth-500">Evidence Files</span></div>
              <p className="text-2xl font-bold text-earth-800">{beneficiaryData.evidence.length}</p>
            </button>
            <button onClick={() => { trackClick('View Innovations'); navigate('/innovation-hub'); }} className="card p-4 text-left hover:shadow-md transition-all">
              <div className="flex items-center gap-2 mb-2"><Lightbulb className="w-5 h-5 text-purple-500" /><span className="text-sm text-earth-500">Innovations</span></div>
              <p className="text-2xl font-bold text-earth-800">{beneficiaryData.innovations.length}</p>
            </button>
          </div>

          {/* Competency Progress */}
          {beneficiaryData.competencies.length > 0 && (
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-4"><Target className="w-5 h-5 text-brand-500" /><h3 className="text-lg font-bold text-earth-800">Competency Progress</h3></div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {['not_started', 'in_progress', 'proficient', 'mastered'].map((status) => {
                  const count = beneficiaryData.competencies.filter((c) => c.status === status).length;
                  const total = beneficiaryData.competencies.length;
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  const colors: Record<string, string> = { not_started: 'bg-earth-100 text-earth-600', in_progress: 'bg-info-100 text-info-700', proficient: 'bg-success-100 text-success-700', mastered: 'bg-accent-100 text-accent-700' };
                  return (
                    <div key={status} className="p-3 bg-earth-50 rounded-lg">
                      <p className="text-xs text-earth-500 capitalize">{status.replace(/_/g, ' ')}</p>
                      <p className="text-xl font-bold text-earth-800 mt-1">{count}</p>
                      <div className="h-1.5 bg-earth-200 rounded-full mt-2 overflow-hidden"><div className={`h-full rounded-full ${colors[status].split(' ')[0].replace('bg-', 'bg-').replace('100', '500')}`} style={{ width: `${pct}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent Reflections */}
          {beneficiaryData.reflections.length > 0 && (
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2"><BookOpen className="w-5 h-5 text-brand-500" /><h3 className="text-lg font-bold text-earth-800">Recent Reflections</h3></div>
                <button onClick={() => { trackClick('View All Reflections'); navigate('/daily-reflection'); }} className="text-sm text-brand-600 hover:text-brand-700 flex items-center gap-1">View All <ArrowUpRight className="w-4 h-4" /></button>
              </div>
              <div className="space-y-2">
                {beneficiaryData.reflections.slice(0, 3).map((r) => (
                  <div key={r.id} className="p-3 bg-earth-50 rounded-lg">
                    <div className="flex items-center justify-between mb-1"><span className="text-sm font-medium text-earth-700">{r.reflection_date}</span>
                      {r.confidence_rating && <div className="flex items-center gap-0.5">{[1,2,3,4,5].map((n) => <Star key={n} className={`w-3 h-3 ${n <= r.confidence_rating! ? 'text-warning-500 fill-warning-500' : 'text-earth-200'}`} />)}</div>}
                    </div>
                    <p className="text-sm text-earth-600 line-clamp-2">{r.learned_today || 'No content'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* My Projects */}
          {beneficiaryData.projects.length > 0 && (
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2"><FolderKanban className="w-5 h-5 text-accent-500" /><h3 className="text-lg font-bold text-earth-800">My Projects</h3></div>
                <button onClick={() => { trackClick('View All Projects'); navigate('/projects'); }} className="text-sm text-brand-600 hover:text-brand-700 flex items-center gap-1">View All <ArrowUpRight className="w-4 h-4" /></button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {beneficiaryData.projects.slice(0, 4).map((p) => (
                  <div key={p.id} className="p-3 bg-earth-50 rounded-lg">
                    <div className="flex items-center justify-between mb-1"><span className="text-sm font-medium text-earth-700">{p.title}</span><span className={`badge ${p.status === 'completed' ? 'bg-success-100 text-success-700' : p.status === 'in_progress' ? 'bg-info-100 text-info-700' : 'bg-earth-100 text-earth-600'}`}>{p.status.replace(/_/g, ' ')}</span></div>
                    {p.description && <p className="text-xs text-earth-500 line-clamp-2">{p.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Actions for Students */}
          <div className="card p-5">
            <h3 className="text-lg font-bold text-earth-800 mb-4">Quick Actions</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Daily Reflection', path: '/daily-reflection', icon: BookOpen },
                { label: 'New Project', path: '/projects', icon: FolderKanban },
                { label: 'Upload Evidence', path: '/evidence-library', icon: Paperclip },
                { label: 'Innovation Hub', path: '/innovation-hub', icon: Lightbulb },
                { label: 'Learning Passport', path: '/learning-passport', icon: BookMarked },
                { label: 'Career Readiness', path: '/career-readiness', icon: Target },
                { label: 'Timeline', path: '/learning-timeline', icon: Activity },
                { label: 'Competencies', path: '/competency-framework', icon: Target },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <button key={action.label} onClick={() => { trackClick(action.label); navigate(action.path); }} className="flex flex-col items-center justify-center gap-2 px-4 py-4 bg-earth-50 hover:bg-brand-50 rounded-lg text-sm font-medium text-earth-700 hover:text-brand-700 transition-all hover:scale-[1.02]">
                    <Icon className="w-5 h-5" />
                    {action.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      {isStaff && (
        <div className="card p-5">
          <h3 className="text-lg font-bold text-earth-800 mb-4">Quick Actions</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Add Beneficiary', path: '/beneficiaries' },
              { label: 'Create Program', path: '/programs' },
              { label: 'Record Donation', path: '/donations' },
              { label: 'View Analytics', path: '/analytics' },
              { label: 'Competency Framework', path: '/competency-framework' },
              { label: 'Daily Reflections', path: '/daily-reflection' },
              { label: 'Learning Passport', path: '/learning-passport' },
              { label: 'Innovation Hub', path: '/innovation-hub' },
            ].map((action) => (
              <button
                key={action.label}
                onClick={() => { trackClick(action.label); navigate(action.path); }}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-earth-50 hover:bg-brand-50 rounded-lg text-sm font-medium text-earth-700 hover:text-brand-700 transition-all hover:scale-[1.02]"
              >
                {action.label}
                <ArrowUpRight className="w-4 h-4 opacity-50" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
