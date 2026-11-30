import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import {
  Plus, HeartHandshake, Calendar, Target, Users, Search, Clock,
  CheckCircle2, TrendingUp, UserCheck, ChevronRight, Trash2, X,
  MessageSquare, Flag,
} from 'lucide-react';
import type {
  Mentor, MentorshipMatch, MentorshipSession, MentorshipGoal,
  Beneficiary, Profile,
} from '../types';
import { canManageMentorship, canAssignMentor } from '../lib/permissions';

type Tab = 'mentors' | 'matches' | 'sessions' | 'goals';

const GOAL_STATUSES = ['in_progress', 'achieved', 'at_risk', 'not_started'];
const MATCH_STATUSES = ['active', 'paused', 'completed', 'ended'];

export function MentorshipPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<Tab>('mentors');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [mentors, setMentors] = useState<(Mentor & { profile?: Profile | null })[]>([]);
  const [matches, setMatches] = useState<(MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary })[]>([]);
  const [sessions, setSessions] = useState<(MentorshipSession & { match?: MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary } })[]>([]);
  const [goals, setGoals] = useState<(MentorshipGoal & { match?: MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary } })[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);

  const [showMentorForm, setShowMentorForm] = useState(false);
  const [showMatchForm, setShowMatchForm] = useState(false);
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<MentorshipMatch | null>(null);
  const [showMatchDetail, setShowMatchDetail] = useState(false);

  const canManage = canManageMentorship(profile);
  const canAssign = canAssignMentor(profile);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [mRes, matchRes, sessRes, goalRes, benRes, profRes] = await Promise.all([
        supabase.from('mentors').select('*, profile:profiles(*)').order('created_at', { ascending: false }),
        supabase.from('mentorship_matches').select('*, mentor:mentors(*, profile:profiles(*)), beneficiary:beneficiaries(*)').order('match_date', { ascending: false }),
        supabase.from('mentorship_sessions').select('*, match:mentorship_matches(*, mentor:mentors(*, profile:profiles(*)), beneficiary:beneficiaries(*))').order('session_date', { ascending: false }),
        supabase.from('mentorship_goals').select('*, match:mentorship_matches(*, mentor:mentors(*, profile:profiles(*)), beneficiary:beneficiaries(*))').order('created_at', { ascending: false }),
        supabase.from('beneficiaries').select('*').order('first_name'),
        supabase.from('profiles').select('*').order('full_name'),
      ]);
      if (mRes.error) throw mRes.error;
      if (matchRes.error) throw matchRes.error;
      if (sessRes.error) throw sessRes.error;
      if (goalRes.error) throw goalRes.error;
      setMentors((mRes.data || []) as (Mentor & { profile?: Profile | null })[]);
      setMatches((matchRes.data || []) as (MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary })[]);
      setSessions((sessRes.data || []) as (MentorshipSession & { match?: MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary } })[]);
      setGoals((goalRes.data || []) as (MentorshipGoal & { match?: MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary } })[]);
      setBeneficiaries((benRes.data || []) as Beneficiary[]);
      setProfiles((profRes.data || []) as Profile[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load mentorship data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const activeMatches = matches.filter((m) => m.status === 'active').length;
  const completedGoals = goals.filter((g) => g.status === 'achieved').length;
  const avgProgress = goals.length > 0
    ? Math.round(goals.reduce((s, g) => s + (g.completion_percentage || 0), 0) / goals.length)
    : 0;

  const tabs: { key: Tab; label: string; icon: typeof Users; count?: number }[] = [
    { key: 'mentors', label: 'Mentors', icon: HeartHandshake, count: mentors.length },
    { key: 'matches', label: 'Matches', icon: UserCheck, count: matches.length },
    { key: 'sessions', label: 'Sessions', icon: Calendar, count: sessions.length },
    { key: 'goals', label: 'Goals', icon: Target, count: goals.length },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Mentorship Management</h1>
          <p className="text-earth-500 text-sm mt-0.5">Support structured mentorship programs</p>
        </div>
        {canAssign && (
          <button onClick={() => setShowMentorForm(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Register Mentor
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatBox icon={<HeartHandshake className="w-5 h-5" />} label="Mentors" value={mentors.length} color="bg-brand-50 text-brand-600" />
        <StatBox icon={<UserCheck className="w-5 h-5" />} label="Active Matches" value={activeMatches} color="bg-info-50 text-info-600" />
        <StatBox icon={<Calendar className="w-5 h-5" />} label="Sessions Held" value={sessions.length} color="bg-accent-50 text-accent-600" />
        <StatBox icon={<TrendingUp className="w-5 h-5" />} label="Avg Goal Progress" value={`${avgProgress}%`} color="bg-warning-50 text-warning-600" />
      </div>

      {/* Tabs */}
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

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
        <input type="text" placeholder="Search by name..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
      </div>

      {/* Tab content */}
      {tab === 'mentors' && (
        <MentorsTab mentors={mentors} search={search} canAssign={canAssign} onAdd={() => setShowMentorForm(true)} />
      )}
      {tab === 'matches' && (
        <MatchesTab
          matches={matches}
          search={search}
          canManage={canManage}
          onAdd={() => setShowMatchForm(true)}
          onView={(m) => { setSelectedMatch(m); setShowMatchDetail(true); }}
        />
      )}
      {tab === 'sessions' && (
        <SessionsTab sessions={sessions} search={search} canManage={canManage} onAdd={() => setShowSessionForm(true)} />
      )}
      {tab === 'goals' && (
        <GoalsTab goals={goals} search={search} canManage={canManage} onAdd={() => setShowGoalForm(true)} />
      )}

      {/* Modals */}
      {showMentorForm && (
        <MentorFormModal profiles={profiles} onClose={() => setShowMentorForm(false)} onSaved={() => { setShowMentorForm(false); loadData(); }} />
      )}
      {showMatchForm && (
        <MatchFormModal mentors={mentors} beneficiaries={beneficiaries} onClose={() => setShowMatchForm(false)} onSaved={() => { setShowMatchForm(false); loadData(); }} />
      )}
      {showSessionForm && (
        <SessionFormModal matches={matches} conductedBy={profile?.id} onClose={() => setShowSessionForm(false)} onSaved={() => { setShowSessionForm(false); loadData(); }} />
      )}
      {showGoalForm && (
        <GoalFormModal matches={matches} onClose={() => setShowGoalForm(false)} onSaved={() => { setShowGoalForm(false); loadData(); }} />
      )}
      {showMatchDetail && selectedMatch && (
        <MatchDetailModal
          match={selectedMatch}
          sessions={sessions.filter((s) => s.match_id === selectedMatch.id)}
          goals={goals.filter((g) => g.match_id === selectedMatch.id)}
          canManage={canManage}
          onClose={() => { setShowMatchDetail(false); setSelectedMatch(null); }}
          onChanged={loadData}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared StatBox
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Mentors Tab (Mentor Registration)
// ---------------------------------------------------------------------------
function MentorsTab({ mentors, search, canAssign, onAdd }: {
  mentors: (Mentor & { profile?: Profile | null })[];
  search: string;
  canAssign: boolean;
  onAdd: () => void;
}) {
  const filtered = mentors.filter((m) => {
    if (!search.trim()) return true;
    return (m.profile?.full_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (m.specialization || '').toLowerCase().includes(search.toLowerCase());
  });

  const handleToggleAvailability = async (m: Mentor) => {
    const newStatus = m.availability_status === 'available' ? 'unavailable' : 'available';
    await supabase.from('mentors').update({ availability_status: newStatus }).eq('id', m.id);
    // Parent will reload via onSaved pattern; simplest: reload page data
    window.location.reload();
  };

  if (filtered.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={<HeartHandshake className="w-8 h-8" />} title="No mentors registered"
          message={canAssign ? "Register mentors to start building mentorship relationships." : "No mentors available."} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {canAssign && (
        <button onClick={onAdd} className="btn-secondary"><Plus className="w-4 h-4" /> Register Mentor</button>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((m) => (
          <div key={m.id} className="card p-5 hover:shadow-md transition-all">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-bold">
                  {m.profile?.full_name?.charAt(0) || '?'}
                </div>
                <div>
                  <p className="font-bold text-earth-800">{m.profile?.full_name || 'Unknown'}</p>
                  <p className="text-xs text-earth-500">{m.specialization || 'General'}</p>
                </div>
              </div>
              <StatusBadge status={m.availability_status} />
            </div>
            {m.bio && <p className="text-sm text-earth-600 mt-2 line-clamp-2">{m.bio}</p>}
            <div className="flex items-center justify-between mt-4 pt-3 border-t border-earth-100">
              <div className="flex items-center gap-2 text-sm">
                <Users className="w-4 h-4 text-earth-400" />
                <span className="font-medium text-earth-700">{m.current_mentee_count}/{m.max_mentees}</span>
                <span className="text-earth-400 text-xs">mentees</span>
              </div>
              {canAssign && (
                <button onClick={() => handleToggleAvailability(m)} className="text-xs text-brand-600 hover:text-brand-700 font-medium">
                  Toggle Availability
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Matches Tab (Mentee Matching)
// ---------------------------------------------------------------------------
function MatchesTab({ matches, search, canManage, onAdd, onView }: {
  matches: (MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary })[];
  search: string;
  canManage: boolean;
  onAdd: () => void;
  onView: (m: MentorshipMatch) => void;
}) {
  const filtered = matches.filter((m) => {
    if (!search.trim()) return true;
    const mentorName = m.mentor?.profile?.full_name || '';
    const benName = `${m.beneficiary?.first_name || ''} ${m.beneficiary?.last_name || ''}`;
    return mentorName.toLowerCase().includes(search.toLowerCase()) || benName.toLowerCase().includes(search.toLowerCase());
  });

  const handleStatusChange = async (m: MentorshipMatch, newStatus: string) => {
    await supabase.from('mentorship_matches').update({ status: newStatus }).eq('id', m.id);
    window.location.reload();
  };

  if (filtered.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={<UserCheck className="w-8 h-8" />} title="No matches found"
          message={canManage ? "Match a mentor with a mentee to get started." : "No mentorship matches available."} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {canManage && <button onClick={onAdd} className="btn-secondary"><Plus className="w-4 h-4" /> New Match</button>}
      <DataTable
        data={filtered}
        onRowClick={(m) => onView(m)}
        columns={[
          {
            key: 'mentor',
            label: 'Mentor',
            sortable: true,
            sortValue: (m) => m.mentor?.profile?.full_name || '',
            render: (m) => (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">
                  {m.mentor?.profile?.full_name?.charAt(0) || '?'}
                </div>
                <span className="font-medium">{m.mentor?.profile?.full_name || '—'}</span>
              </div>
            ),
          },
          {
            key: 'beneficiary',
            label: 'Mentee',
            sortable: true,
            sortValue: (m) => `${m.beneficiary?.first_name || ''} ${m.beneficiary?.last_name || ''}`,
            render: (m) => `${m.beneficiary?.first_name || ''} ${m.beneficiary?.last_name || ''}`,
          },
          { key: 'match_date', label: 'Matched On', sortable: true, render: (m) => m.match_date },
          {
            key: 'status',
            label: 'Status',
            render: (m) => canManage ? (
              <select
                value={m.status}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => handleStatusChange(m, e.target.value)}
                className="input w-auto py-1 text-xs"
              >
                {MATCH_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            ) : <StatusBadge status={m.status} />,
          },
          { key: 'view', label: '', render: () => <ChevronRight className="w-4 h-4 text-earth-400" /> },
        ]}
        emptyMessage="No matches found"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sessions Tab (Session Scheduling + Progress Tracking)
// ---------------------------------------------------------------------------
function SessionsTab({ sessions, search, canManage, onAdd }: {
  sessions: (MentorshipSession & { match?: MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary } })[];
  search: string;
  canManage: boolean;
  onAdd: () => void;
}) {
  const filtered = sessions.filter((s) => {
    if (!search.trim()) return true;
    const mentor = s.match?.mentor?.profile?.full_name || '';
    const mentee = `${s.match?.beneficiary?.first_name || ''} ${s.match?.beneficiary?.last_name || ''}`;
    return mentor.toLowerCase().includes(search.toLowerCase()) || mentee.toLowerCase().includes(search.toLowerCase());
  });

  if (filtered.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={<Calendar className="w-8 h-8" />} title="No sessions logged"
          message={canManage ? "Schedule a mentorship session to track progress." : "No sessions recorded."} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {canManage && <button onClick={onAdd} className="btn-secondary"><Plus className="w-4 h-4" /> Log Session</button>}
      <DataTable
        data={filtered}
        columns={[
          { key: 'date', label: 'Date', sortable: true, sortValue: (s) => s.session_date, render: (s) => s.session_date },
          {
            key: 'mentor',
            label: 'Mentor',
            render: (s) => s.match?.mentor?.profile?.full_name || '—',
          },
          {
            key: 'mentee',
            label: 'Mentee',
            render: (s) => `${s.match?.beneficiary?.first_name || ''} ${s.match?.beneficiary?.last_name || ''}`,
          },
          { key: 'duration', label: 'Duration', render: (s) => `${s.duration_minutes || 60} min` },
          { key: 'topics', label: 'Topics', render: (s) => s.topics_covered || '—' },
          { key: 'next', label: 'Next Session', render: (s) => s.next_session_date || '—' },
        ]}
        emptyMessage="No sessions found"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Goals Tab (Goal Monitoring)
// ---------------------------------------------------------------------------
function GoalsTab({ goals, search, canManage, onAdd }: {
  goals: (MentorshipGoal & { match?: MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary } })[];
  search: string;
  canManage: boolean;
  onAdd: () => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editProgress, setEditProgress] = useState(0);
  const [editStatus, setEditStatus] = useState('');

  const filtered = goals.filter((g) => {
    if (!search.trim()) return true;
    const title = g.title.toLowerCase();
    const mentor = g.match?.mentor?.profile?.full_name?.toLowerCase() || '';
    const mentee = `${g.match?.beneficiary?.first_name || ''} ${g.match?.beneficiary?.last_name || ''}`.toLowerCase();
    return title.includes(search.toLowerCase()) || mentor.includes(search.toLowerCase()) || mentee.includes(search.toLowerCase());
  });

  const handleUpdateProgress = async (g: MentorshipGoal, progress: number) => {
    const status = progress >= 100 ? 'achieved' : progress > 0 ? 'in_progress' : 'not_started';
    await supabase.from('mentorship_goals').update({ completion_percentage: progress, status }).eq('id', g.id);
    window.location.reload();
  };

  const handleStatusChange = async (g: MentorshipGoal, newStatus: string) => {
    const updates: Record<string, unknown> = { status: newStatus };
    if (newStatus === 'achieved') updates.completion_percentage = 100;
    await supabase.from('mentorship_goals').update(updates).eq('id', g.id);
    window.location.reload();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this goal?')) return;
    await supabase.from('mentorship_goals').delete().eq('id', id);
    window.location.reload();
  };

  const goalStatusColors: Record<string, string> = {
    in_progress: 'bg-info-100 text-info-700 border-info-200',
    achieved: 'bg-success-100 text-success-700 border-success-200',
    at_risk: 'bg-warning-100 text-warning-700 border-warning-200',
    not_started: 'bg-earth-100 text-earth-700 border-earth-200',
  };

  if (filtered.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={<Target className="w-8 h-8" />} title="No goals set"
          message={canManage ? "Set goals for mentorship matches to track progress." : "No goals available."} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {canManage && <button onClick={onAdd} className="btn-secondary"><Plus className="w-4 h-4" /> Set Goal</button>}
      <div className="space-y-3">
        {filtered.map((g) => (
          <div key={g.id} className="card p-5">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <Flag className="w-4 h-4 text-brand-500" />
                  <p className="font-medium text-earth-800">{g.title}</p>
                </div>
                {g.description && <p className="text-sm text-earth-600 mt-1">{g.description}</p>}
                <div className="flex items-center gap-4 mt-2 text-xs text-earth-500">
                  <span>Mentor: {g.match?.mentor?.profile?.full_name || '—'}</span>
                  <span>Mentee: {g.match?.beneficiary?.first_name} {g.match?.beneficiary?.last_name}</span>
                  {g.target_date && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Target: {g.target_date}</span>}
                </div>
              </div>
              {canManage ? (
                <select
                  value={g.status}
                  onChange={(e) => handleStatusChange(g, e.target.value)}
                  className="input w-auto py-1 text-xs"
                >
                  {GOAL_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
                </select>
              ) : (
                <span className={`badge ${goalStatusColors[g.status] || goalStatusColors.not_started}`}>{g.status.replace(/_/g, ' ')}</span>
              )}
            </div>

            {/* Progress bar / slider */}
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-earth-500">Progress</span>
                <span className="font-medium text-earth-700">{g.completion_percentage || 0}%</span>
              </div>
              {canManage ? (
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={g.completion_percentage || 0}
                  onChange={(e) => handleUpdateProgress(g, parseInt(e.target.value))}
                  className="w-full accent-brand-500"
                />
              ) : (
                <div className="h-2 bg-earth-100 rounded-full overflow-hidden">
                  <div className="h-full bg-brand-500 rounded-full transition-all duration-500" style={{ width: `${g.completion_percentage || 0}%` }} />
                </div>
              )}
            </div>

            {g.notes && <p className="text-xs text-earth-500 mt-2">{g.notes}</p>}

            {canManage && (
              <button onClick={() => handleDelete(g.id)} className="mt-2 text-xs text-error-500 hover:text-error-700 flex items-center gap-1">
                <Trash2 className="w-3 h-3" /> Delete
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Match Detail Modal (shows sessions + goals for a match)
// ---------------------------------------------------------------------------
function MatchDetailModal({ match, sessions, goals, canManage, onClose, onChanged }: {
  match: MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary };
  sessions: (MentorshipSession & { match?: MentorshipMatch })[];
  goals: (MentorshipGoal & { match?: MentorshipMatch })[];
  canManage: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  return (
    <Modal open onClose={onClose} title="Mentorship Match Details" size="lg">
      <div className="space-y-5">
        {/* Match info */}
        <div className="flex items-center gap-4 p-4 bg-earth-50 rounded-lg">
          <div className="w-12 h-12 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-lg font-bold">
            {match.mentor?.profile?.full_name?.charAt(0) || '?'}
          </div>
          <div className="flex-1">
            <p className="font-bold text-earth-800">{match.mentor?.profile?.full_name || 'Unknown'} → {match.beneficiary?.first_name} {match.beneficiary?.last_name}</p>
            <div className="flex items-center gap-3 mt-1 text-xs text-earth-500">
              <span>Matched: {match.match_date}</span>
              {match.end_date && <span>Ended: {match.end_date}</span>}
            </div>
          </div>
          <StatusBadge status={match.status} />
        </div>

        {match.notes && <p className="text-sm text-earth-600">{match.notes}</p>}

        {/* Sessions */}
        <div>
          <h4 className="font-semibold text-earth-800 mb-2">Sessions ({sessions.length})</h4>
          {sessions.length === 0 ? (
            <p className="text-sm text-earth-400 text-center py-4">No sessions logged yet.</p>
          ) : (
            <div className="space-y-2">
              {sessions.map((s) => (
                <div key={s.id} className="card p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-earth-700">{s.session_date}</p>
                    <span className="text-xs text-earth-500">{s.duration_minutes || 60} min</span>
                  </div>
                  {s.topics_covered && <p className="text-sm text-earth-600 mt-1">Topics: {s.topics_covered}</p>}
                  {s.notes && <p className="text-xs text-earth-500 mt-1">{s.notes}</p>}
                  {s.next_session_date && (
                    <p className="text-xs text-brand-600 mt-1 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Next: {s.next_session_date}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Goals */}
        <div>
          <h4 className="font-semibold text-earth-800 mb-2">Goals ({goals.length})</h4>
          {goals.length === 0 ? (
            <p className="text-sm text-earth-400 text-center py-4">No goals set yet.</p>
          ) : (
            <div className="space-y-2">
              {goals.map((g) => (
                <div key={g.id} className="card p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-earth-700">{g.title}</p>
                    <StatusBadge status={g.status} />
                  </div>
                  <div className="mt-2">
                    <div className="h-1.5 bg-earth-100 rounded-full overflow-hidden">
                      <div className="h-full bg-brand-500 rounded-full" style={{ width: `${g.completion_percentage || 0}%` }} />
                    </div>
                    <p className="text-xs text-earth-500 mt-1">{g.completion_percentage || 0}% complete</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Mentor Registration Form Modal
// ---------------------------------------------------------------------------
function MentorFormModal({ profiles, onClose, onSaved }: { profiles: Profile[]; onClose: () => void; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ profile_id: '', specialization: '', max_mentees: '5', bio: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('mentors').insert({
      profile_id: form.profile_id,
      specialization: form.specialization || null,
      max_mentees: parseInt(form.max_mentees) || 5,
      bio: form.bio || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Register Mentor" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Select User *</label>
          <select required value={form.profile_id} onChange={(e) => setForm({ ...form, profile_id: e.target.value })} className="input">
            <option value="">Select user</option>
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
        </div>
        <div><label className="label">Specialization</label><input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="input" placeholder="e.g. Education, Business, Life Skills" /></div>
        <div><label className="label">Max Mentees</label><input type="number" min={1} value={form.max_mentees} onChange={(e) => setForm({ ...form, max_mentees: e.target.value })} className="input" /></div>
        <div><label className="label">Bio</label><textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="input" rows={3} placeholder="Brief background..." /></div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Registering...' : 'Register Mentor'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Match Form Modal (Mentee Matching)
// ---------------------------------------------------------------------------
function MatchFormModal({ mentors, beneficiaries, onClose, onSaved }: {
  mentors: (Mentor & { profile?: Profile | null })[];
  beneficiaries: Beneficiary[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ mentor_id: '', beneficiary_id: '', notes: '' });

  const availableMentors = mentors.filter((m) => m.availability_status === 'available' && m.current_mentee_count < m.max_mentees);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('mentorship_matches').insert({
      mentor_id: form.mentor_id,
      beneficiary_id: form.beneficiary_id,
      status: 'active',
      match_date: new Date().toISOString().slice(0, 10),
      notes: form.notes || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else {
      // Increment mentor's mentee count
      const mentor = mentors.find((m) => m.id === form.mentor_id);
      if (mentor) {
        await supabase.from('mentors').update({ current_mentee_count: mentor.current_mentee_count + 1 }).eq('id', mentor.id);
      }
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="New Mentorship Match" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Mentor *</label>
          <select required value={form.mentor_id} onChange={(e) => setForm({ ...form, mentor_id: e.target.value })} className="input">
            <option value="">Select mentor</option>
            {availableMentors.map((m) => (
              <option key={m.id} value={m.id}>
                {m.profile?.full_name} ({m.current_mentee_count}/{m.max_mentees} mentees)
              </option>
            ))}
          </select>
          {availableMentors.length === 0 && <p className="text-xs text-warning-600 mt-1">No mentors with available capacity.</p>}
        </div>
        <div>
          <label className="label">Mentee *</label>
          <select required value={form.beneficiary_id} onChange={(e) => setForm({ ...form, beneficiary_id: e.target.value })} className="input">
            <option value="">Select beneficiary</option>
            {beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.first_name} {b.last_name}</option>)}
          </select>
        </div>
        <div><label className="label">Notes</label><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Creating...' : 'Create Match'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Session Form Modal (Session Scheduling)
// ---------------------------------------------------------------------------
function SessionFormModal({ matches, conductedBy, onClose, onSaved }: {
  matches: (MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary })[];
  conductedBy?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    match_id: '', session_date: new Date().toISOString().slice(0, 10),
    duration_minutes: '60', topics_covered: '', notes: '', goals_set: '', next_session_date: '',
  });

  const activeMatches = matches.filter((m) => m.status === 'active');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('mentorship_sessions').insert({
      match_id: form.match_id,
      session_date: form.session_date,
      duration_minutes: parseInt(form.duration_minutes) || 60,
      topics_covered: form.topics_covered || null,
      notes: form.notes || null,
      goals_set: form.goals_set || null,
      next_session_date: form.next_session_date || null,
      conducted_by: conductedBy || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Log Mentorship Session" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Match *</label>
          <select required value={form.match_id} onChange={(e) => setForm({ ...form, match_id: e.target.value })} className="input">
            <option value="">Select match</option>
            {activeMatches.map((m) => (
              <option key={m.id} value={m.id}>{m.mentor?.profile?.full_name} → {m.beneficiary?.first_name} {m.beneficiary?.last_name}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Session Date *</label><input type="date" required value={form.session_date} onChange={(e) => setForm({ ...form, session_date: e.target.value })} className="input" /></div>
          <div><label className="label">Duration (min)</label><input type="number" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} className="input" /></div>
        </div>
        <div><label className="label">Topics Covered</label><input value={form.topics_covered} onChange={(e) => setForm({ ...form, topics_covered: e.target.value })} className="input" placeholder="e.g. Career planning, Study skills" /></div>
        <div><label className="label">Goals Set in Session</label><input value={form.goals_set} onChange={(e) => setForm({ ...form, goals_set: e.target.value })} className="input" placeholder="Goals discussed" /></div>
        <div><label className="label">Notes</label><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} /></div>
        <div><label className="label">Next Session Date</label><input type="date" value={form.next_session_date} onChange={(e) => setForm({ ...form, next_session_date: e.target.value })} className="input" /></div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Log Session'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Goal Form Modal (Goal Monitoring)
// ---------------------------------------------------------------------------
function GoalFormModal({ matches, onClose, onSaved }: {
  matches: (MentorshipMatch & { mentor?: Mentor & { profile?: Profile | null }; beneficiary?: Beneficiary })[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ match_id: '', title: '', description: '', target_date: '', completion_percentage: '0', notes: '' });

  const activeMatches = matches.filter((m) => m.status === 'active');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('mentorship_goals').insert({
      match_id: form.match_id,
      title: form.title,
      description: form.description || null,
      target_date: form.target_date || null,
      status: 'in_progress',
      completion_percentage: parseInt(form.completion_percentage) || 0,
      notes: form.notes || null,
    });
    if (error) { setError(error.message); setSaving(false); }
    else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Set Mentorship Goal" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Match *</label>
          <select required value={form.match_id} onChange={(e) => setForm({ ...form, match_id: e.target.value })} className="input">
            <option value="">Select match</option>
            {activeMatches.map((m) => (
              <option key={m.id} value={m.id}>{m.mentor?.profile?.full_name} → {m.beneficiary?.first_name} {m.beneficiary?.last_name}</option>
            ))}
          </select>
        </div>
        <div><label className="label">Goal Title *</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" placeholder="e.g. Complete CV, Improve grades" /></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Target Date</label><input type="date" value={form.target_date} onChange={(e) => setForm({ ...form, target_date: e.target.value })} className="input" /></div>
          <div><label className="label">Completion %</label><input type="number" min={0} max={100} value={form.completion_percentage} onChange={(e) => setForm({ ...form, completion_percentage: e.target.value })} className="input" /></div>
        </div>
        <div><label className="label">Notes</label><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Set Goal'}</button>
        </div>
      </form>
    </Modal>
  );
}
