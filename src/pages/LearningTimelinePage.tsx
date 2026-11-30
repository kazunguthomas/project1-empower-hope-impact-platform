import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import {
  GitBranch, Calendar, BookOpen, FolderKanban, Award, Lightbulb,
  MessageSquare, TrendingUp, ChevronLeft, ChevronRight, Search, Filter,
} from 'lucide-react';
import { TIMELINE_TYPE_LABELS, type LearningTimelineEntry, type TimelineEntryType, type Beneficiary } from '../types';

const TYPE_ICONS: Record<TimelineEntryType, typeof BookOpen> = {
  reflection: BookOpen,
  practical: TrendingUp,
  project: FolderKanban,
  achievement: Award,
  assessment: TrendingUp,
  innovation: Lightbulb,
  feedback: MessageSquare,
  milestone: Calendar,
};

const TYPE_COLORS: Record<TimelineEntryType, string> = {
  reflection: 'bg-brand-100 text-brand-700',
  practical: 'bg-info-100 text-info-700',
  project: 'bg-accent-100 text-accent-700',
  achievement: 'bg-success-100 text-success-700',
  assessment: 'bg-warning-100 text-warning-700',
  innovation: 'bg-purple-100 text-purple-700',
  feedback: 'bg-pink-100 text-pink-700',
  milestone: 'bg-earth-100 text-earth-700',
};

export function LearningTimelinePage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<(LearningTimelineEntry & { beneficiary?: Beneficiary })[]>([]);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<TimelineEntryType | 'all'>('all');
  const isStudent = profile?.role === 'beneficiary';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from('learning_timeline_entries').select('*, beneficiary:beneficiaries(*)').order('entry_date', { ascending: false });
      if (isStudent) query = query.eq('beneficiary_id', profile?.id || '');
      const { data, error: err } = await query.limit(200);
      if (err) throw err;
      setEntries((data || []) as (LearningTimelineEntry & { beneficiary?: Beneficiary })[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load timeline');
    } finally {
      setLoading(false);
    }
  }, [isStudent, profile?.id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const filtered = entries.filter((e) => {
    if (filterType !== 'all' && e.entry_type !== filterType) return false;
    if (!search.trim()) return true;
    return e.title.toLowerCase().includes(search.toLowerCase()) || (e.description || '').toLowerCase().includes(search.toLowerCase());
  });

  // Group by month
  const grouped: Record<string, typeof filtered> = {};
  filtered.forEach((e) => {
    const month = e.entry_date.slice(0, 7);
    if (!grouped[month]) grouped[month] = [];
    grouped[month].push(e);
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-earth-800">Learning Timeline</h1>
        <p className="text-earth-500 text-sm mt-0.5">Chronological record of your entire learning journey</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
          <input type="text" placeholder="Search timeline..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
        </div>
        <select value={filterType} onChange={(e) => setFilterType(e.target.value as TimelineEntryType | 'all')} className="input sm:w-48">
          <option value="all">All Types</option>
          {Object.entries(TIMELINE_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card"><EmptyState icon={<GitBranch className="w-8 h-8" />} title="No timeline entries" message="Timeline entries are created automatically as you submit reflections, projects, and achievements." /></div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([month, monthEntries]) => (
            <div key={month}>
              <h3 className="text-sm font-bold text-earth-400 uppercase tracking-wide mb-3">{new Date(month + '-01').toLocaleDateString('en', { month: 'long', year: 'numeric' })}</h3>
              <div className="relative pl-8 space-y-3 before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-earth-100">
                {monthEntries.map((entry) => {
                  const Icon = TYPE_ICONS[entry.entry_type];
                  return (
                    <div key={entry.id} className="relative">
                      <div className={`absolute -left-6 top-3 w-6 h-6 rounded-full flex items-center justify-center ${TYPE_COLORS[entry.entry_type]}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="card p-4 hover:shadow-md transition-all">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className={`badge ${TYPE_COLORS[entry.entry_type]}`}>{TIMELINE_TYPE_LABELS[entry.entry_type]}</span>
                              <span className="text-xs text-earth-400">{entry.entry_date}</span>
                            </div>
                            <h4 className="font-medium text-earth-800">{entry.title}</h4>
                            {entry.description && <p className="text-sm text-earth-600 mt-1">{entry.description}</p>}
                            {!isStudent && entry.beneficiary && <p className="text-xs text-earth-400 mt-2">{entry.beneficiary.first_name} {entry.beneficiary.last_name}</p>}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
