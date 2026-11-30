import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { logAction } from '../lib/audit';
import { canCreate } from '../lib/permissions';
import {
  BookMarked, Download, Award, BookOpen, FolderKanban, Paperclip,
  Lightbulb, Star, TrendingUp, FileText, Calendar, Sparkles, User,
} from 'lucide-react';
import type { LearningPassport, Beneficiary, DailyReflection, StudentProject, EvidenceItem, InnovationIdea, Certification } from '../types';

export function LearningPassportPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [passports, setPassports] = useState<(LearningPassport & { beneficiary?: Beneficiary })[]>([]);
  const [selectedPassport, setSelectedPassport] = useState<(LearningPassport & { beneficiary?: Beneficiary }) | null>(null);
  const [passportData, setPassportData] = useState<{
    reflections: DailyReflection[];
    projects: StudentProject[];
    evidence: EvidenceItem[];
    innovations: InnovationIdea[];
    certifications: Certification[];
  } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const isStudent = profile?.role === 'beneficiary';
  const isDonor = profile?.role === 'donor';
  const canGenerate = canCreate(profile, 'learning_passports');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from('learning_passports').select('*, beneficiary:beneficiaries(*)').order('updated_at', { ascending: false });
      if (isStudent) query = query.eq('beneficiary_id', profile?.id || '');
      const { data, error: err } = await query;
      if (err) throw err;
      setPassports((data || []) as (LearningPassport & { beneficiary?: Beneficiary })[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load passports');
    } finally {
      setLoading(false);
    }
  }, [isStudent, profile?.id]);

  useEffect(() => { load(); }, [load]);

  const generatePassport = async (beneficiaryId: string) => {
    const passportNumber = `EHIMP-${Date.now().toString(36).toUpperCase()}`;
    const [reflections, projects, evidence, innovations, certifications] = await Promise.all([
      supabase.from('daily_reflections').select('*').eq('beneficiary_id', beneficiaryId).order('reflection_date', { ascending: false }),
      supabase.from('student_projects').select('*').eq('beneficiary_id', beneficiaryId).order('created_at', { ascending: false }),
      supabase.from('evidence_library').select('*').eq('beneficiary_id', beneficiaryId).order('created_at', { ascending: false }),
      supabase.from('innovation_ideas').select('*').eq('beneficiary_id', beneficiaryId).order('created_at', { ascending: false }),
      supabase.from('certifications').select('*').eq('beneficiary_id', beneficiaryId).order('issue_date', { ascending: false }),
    ]);
    const summary = {
      total_competencies: 0, mastered: 0, proficient: 0, in_progress: 0,
      tracks: [...new Set([...(projects.data || []).map((p) => p.track), ...(innovations.data || []).map((i) => i.track)].filter(Boolean))],
    };
    const { data, error: err } = await supabase.from('learning_passports').insert({
      beneficiary_id: beneficiaryId,
      passport_number: passportNumber,
      reflections_count: reflections.data?.length || 0,
      projects_count: projects.data?.length || 0,
      evidence_count: evidence.data?.length || 0,
      achievements_count: 0,
      certificates_count: certifications.data?.length || 0,
      innovation_count: innovations.data?.length || 0,
      competencies_summary: summary,
      ai_summary: 'Learning passport generated. AI summary will be available after the next AI analysis cycle.',
    }).select('*, beneficiary:beneficiaries(*)').single();
    if (err) { setError(err.message); return; }
    await logAction({ userId: profile?.id, action: 'create', entityType: 'learning_passports', entityId: data?.id, details: { passport_number: passportNumber } });
    load();
  };

  const viewPassport = async (passport: LearningPassport & { beneficiary?: Beneficiary }) => {
    setSelectedPassport(passport);
    setLoadingDetail(true);
    const [reflections, projects, evidence, innovations, certifications] = await Promise.all([
      supabase.from('daily_reflections').select('*').eq('beneficiary_id', passport.beneficiary_id).order('reflection_date', { ascending: false }).limit(50),
      supabase.from('student_projects').select('*').eq('beneficiary_id', passport.beneficiary_id).order('created_at', { ascending: false }),
      supabase.from('evidence_library').select('*').eq('beneficiary_id', passport.beneficiary_id).order('created_at', { ascending: false }).limit(50),
      supabase.from('innovation_ideas').select('*').eq('beneficiary_id', passport.beneficiary_id).order('created_at', { ascending: false }),
      supabase.from('certifications').select('*').eq('beneficiary_id', passport.beneficiary_id).order('issue_date', { ascending: false }),
    ]);
    setPassportData({
      reflections: (reflections.data || []) as DailyReflection[],
      projects: (projects.data || []) as StudentProject[],
      evidence: (evidence.data || []) as EvidenceItem[],
      innovations: (innovations.data || []) as InnovationIdea[],
      certifications: (certifications.data || []) as Certification[],
    });
    setLoadingDetail(false);
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  if (selectedPassport && passportData) {
    return <PassportDetail passport={selectedPassport} data={passportData} loading={loadingDetail} onBack={() => { setSelectedPassport(null); setPassportData(null); }} isDonor={isDonor} />;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-earth-800">Learning Passport</h1>
        <p className="text-earth-500 text-sm mt-0.5">Lifelong portfolio of competencies, reflections, projects, and achievements</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-brand-50 rounded-lg"><BookMarked className="w-5 h-5 text-brand-600" /></div><div><p className="text-sm text-earth-500">Total Passports</p><p className="text-xl font-bold text-earth-800">{passports.length}</p></div></div>
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-accent-50 rounded-lg"><BookOpen className="w-5 h-5 text-accent-600" /></div><div><p className="text-sm text-earth-500">Total Reflections</p><p className="text-xl font-bold text-earth-800">{passports.reduce((s, p) => s + p.reflections_count, 0)}</p></div></div>
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-success-50 rounded-lg"><FolderKanban className="w-5 h-5 text-success-600" /></div><div><p className="text-sm text-earth-500">Total Projects</p><p className="text-xl font-bold text-earth-800">{passports.reduce((s, p) => s + p.projects_count, 0)}</p></div></div>
        <div className="card p-4 flex items-center gap-3"><div className="p-2.5 bg-warning-50 rounded-lg"><Award className="w-5 h-5 text-warning-600" /></div><div><p className="text-sm text-earth-500">Certificates</p><p className="text-xl font-bold text-earth-800">{passports.reduce((s, p) => s + p.certificates_count, 0)}</p></div></div>
      </div>

      {passports.length === 0 ? (
        <div className="card"><EmptyState icon={<BookMarked className="w-8 h-8" />} title="No learning passports" message={canGenerate ? "Generate a passport for a student to create their lifelong portfolio." : "No passports available."} /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {passports.map((p) => (
            <div key={p.id} className="card p-5 hover:shadow-md transition-all cursor-pointer" onClick={() => viewPassport(p)}>
              <div className="flex items-start justify-between mb-3">
                <div className="p-2.5 bg-gradient-to-br from-brand-500 to-brand-700 rounded-lg"><BookMarked className="w-5 h-5 text-white" /></div>
                <span className={`badge ${p.status === 'active' ? 'bg-success-100 text-success-700' : 'bg-earth-100 text-earth-600'}`}>{p.status}</span>
              </div>
              <h3 className="font-bold text-earth-800">{p.beneficiary ? `${p.beneficiary.first_name} ${p.beneficiary.last_name}` : 'Unknown'}</h3>
              <p className="text-xs text-earth-400 mt-1">{p.passport_number}</p>
              <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                <div className="p-2 bg-earth-50 rounded-lg"><p className="text-lg font-bold text-earth-700">{p.reflections_count}</p><p className="text-xs text-earth-400">Reflections</p></div>
                <div className="p-2 bg-earth-50 rounded-lg"><p className="text-lg font-bold text-earth-700">{p.projects_count}</p><p className="text-xs text-earth-400">Projects</p></div>
                <div className="p-2 bg-earth-50 rounded-lg"><p className="text-lg font-bold text-earth-700">{p.evidence_count}</p><p className="text-xs text-earth-400">Evidence</p></div>
              </div>
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-earth-100">
                <span className="text-xs text-earth-400">Issued {p.issued_date}</span>
                <button className="text-brand-600 hover:text-brand-700 text-sm font-medium flex items-center gap-1"><Download className="w-4 h-4" /> View</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PassportDetail({ passport, data, loading, onBack, isDonor }: {
  passport: LearningPassport & { beneficiary?: Beneficiary };
  data: { reflections: DailyReflection[]; projects: StudentProject[]; evidence: EvidenceItem[]; innovations: InnovationIdea[]; certifications: Certification[] };
  loading: boolean;
  onBack: () => void;
  isDonor: boolean;
}) {
  if (loading) return <PageLoader />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="text-earth-500 hover:text-earth-700 text-sm flex items-center gap-1"><Calendar className="w-4 h-4" /> Back to Passports</button>
        <button onClick={() => window.print()} className="btn-secondary"><Download className="w-4 h-4" /> Print / Export</button>
      </div>

      {/* Passport Header */}
      <div className="card p-6 bg-gradient-to-br from-brand-600 to-brand-800 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-xl"><BookMarked className="w-8 h-8" /></div>
            <div>
              <h1 className="text-2xl font-bold">Learning Passport</h1>
              <p className="text-brand-100">{passport.passport_number}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-brand-100 text-sm">Issued</p>
            <p className="font-medium">{passport.issued_date}</p>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-white/20 flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center"><User className="w-8 h-8" /></div>
          <div>
            <h2 className="text-xl font-bold">{passport.beneficiary?.first_name} {passport.beneficiary?.last_name}</h2>
            <p className="text-brand-100">{passport.beneficiary?.email || 'No email on file'}</p>
          </div>
        </div>
      </div>

      {/* AI Summary */}
      {passport.ai_summary && (
        <div className="card p-4 bg-brand-50 border-brand-100">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-brand-600 mt-0.5" />
            <div><p className="text-sm font-medium text-brand-700 mb-1">AI Summary</p><p className="text-sm text-earth-600">{passport.ai_summary}</p></div>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        <StatBox icon={<BookOpen className="w-5 h-5" />} label="Reflections" value={passport.reflections_count} color="bg-brand-50 text-brand-600" />
        <StatBox icon={<FolderKanban className="w-5 h-5" />} label="Projects" value={passport.projects_count} color="bg-accent-50 text-accent-600" />
        <StatBox icon={<Paperclip className="w-5 h-5" />} label="Evidence" value={passport.evidence_count} color="bg-info-50 text-info-600" />
        <StatBox icon={<Lightbulb className="w-5 h-5" />} label="Innovations" value={passport.innovation_count} color="bg-purple-50 text-purple-600" />
        <StatBox icon={<Award className="w-5 h-5" />} label="Certificates" value={passport.certificates_count} color="bg-success-50 text-success-600" />
        <StatBox icon={<TrendingUp className="w-5 h-5" />} label="Achievements" value={passport.achievements_count} color="bg-warning-50 text-warning-600" />
      </div>

      {/* Recent Reflections */}
      {data.reflections.length > 0 && (
        <div className="card p-5">
          <h3 className="font-bold text-earth-800 mb-3 flex items-center gap-2"><BookOpen className="w-5 h-5 text-brand-500" /> Recent Reflections</h3>
          <div className="space-y-2">
            {data.reflections.slice(0, 5).map((r) => (
              <div key={r.id} className="p-3 bg-earth-50 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-earth-700">{r.reflection_date}</span>
                  {r.confidence_rating && <div className="flex items-center gap-0.5">{[1,2,3,4,5].map((n) => <Star key={n} className={`w-3 h-3 ${n <= r.confidence_rating! ? 'text-warning-500 fill-warning-500' : 'text-earth-200'}`} />)}</div>}
                </div>
                <p className="text-sm text-earth-600 line-clamp-2">{r.learned_today || 'No content'}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Projects */}
      {data.projects.length > 0 && (
        <div className="card p-5">
          <h3 className="font-bold text-earth-800 mb-3 flex items-center gap-2"><FolderKanban className="w-5 h-5 text-accent-500" /> Projects</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.projects.map((p) => (
              <div key={p.id} className="p-3 bg-earth-50 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-earth-700">{p.title}</span>
                  <span className="badge bg-earth-100 text-earth-600">{p.status}</span>
                </div>
                {p.description && <p className="text-xs text-earth-500 line-clamp-2">{p.description}</p>}
                {p.score != null && <p className="text-xs text-earth-400 mt-1">Score: {p.score}/100</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Certifications */}
      {data.certifications.length > 0 && (
        <div className="card p-5">
          <h3 className="font-bold text-earth-800 mb-3 flex items-center gap-2"><Award className="w-5 h-5 text-success-500" /> Certifications</h3>
          <div className="space-y-2">
            {data.certifications.map((c) => (
              <div key={c.id} className="flex items-center justify-between p-3 bg-success-50 rounded-lg">
                <div><p className="text-sm font-medium text-earth-700">{c.certificate_name}</p><p className="text-xs text-earth-500">{c.issuer || 'Unknown issuer'}</p></div>
                <span className="text-xs text-earth-400">{c.issue_date}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Innovations */}
      {data.innovations.length > 0 && (
        <div className="card p-5">
          <h3 className="font-bold text-earth-800 mb-3 flex items-center gap-2"><Lightbulb className="w-5 h-5 text-purple-500" /> Innovation Ideas</h3>
          <div className="space-y-2">
            {data.innovations.map((i) => (
              <div key={i.id} className="p-3 bg-purple-50 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-earth-700">{i.title}</span>
                  <span className="badge bg-purple-100 text-purple-700">{i.status}</span>
                </div>
                {i.description && <p className="text-xs text-earth-500 line-clamp-2">{i.description}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Evidence Summary */}
      {data.evidence.length > 0 && (
        <div className="card p-5">
          <h3 className="font-bold text-earth-800 mb-3 flex items-center gap-2"><Paperclip className="w-5 h-5 text-info-500" /> Evidence Library ({data.evidence.length} items)</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {data.evidence.slice(0, 8).map((e) => (
              <div key={e.id} className="p-2 bg-earth-50 rounded-lg text-center">
                <FileText className="w-6 h-6 text-earth-400 mx-auto" />
                <p className="text-xs text-earth-600 mt-1 truncate">{e.file_name}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {isDonor && (
        <div className="card p-4 bg-info-50 border-info-100">
          <p className="text-sm text-earth-600">As a donor, you can view this learning passport to see the impact of your support on this student's journey. Personal contact details are kept private.</p>
        </div>
      )}
    </div>
  );
}

function StatBox({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <div className="card p-4 flex items-center gap-3">
      <div className={`p-2.5 rounded-lg ${color}`}>{icon}</div>
      <div><p className="text-sm text-earth-500">{label}</p><p className="text-xl font-bold text-earth-800">{value}</p></div>
    </div>
  );
}
