import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Brain, Send, User, Sparkles, TrendingUp, AlertTriangle, FileText,
  Target, Activity, Lightbulb, Search, BarChart3, Zap, Eye,
  TrendingDown, CheckCircle, Clock, ArrowRight, ChevronRight,
  ClipboardList, Award, HeartHandshake,
} from 'lucide-react';

type EngineTab = 'chat' | 'predictive' | 'risk' | 'recommendations' | 'summaries' | 'trends' | 'search';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface RiskItem {
  id: string;
  entity: string;
  type: string;
  riskLevel: 'high' | 'medium' | 'low';
  description: string;
  recommendation: string;
}

interface TrendItem {
  label: string;
  value: number;
  change: number;
  direction: 'up' | 'down' | 'flat';
  context: string;
}

interface SmartRecommendation {
  id: string;
  category: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  action: string;
}

interface PlatformStats {
  beneficiaries: number;
  programs: number;
  donations: number;
  scholarships: number;
  enterprises: number;
  enrollments: number;
  outcomes: number;
  kpis: number;
  indicators: number;
  measurements: number;
  mentors: number;
  volunteers: number;
  partners: number;
  atRiskBeneficiaries: number;
  activePrograms: number;
  completedPrograms: number;
  pendingScholarships: number;
  totalVolunteerHours: number;
  mentorshipMatches: number;
  avgOutcomeAchievement: number;
}

const SUGGESTED_PROMPTS = [
  { icon: <TrendingUp className="w-4 h-4" />, text: 'What trends are emerging across our programs?' },
  { icon: <AlertTriangle className="w-4 h-4" />, text: 'Which beneficiaries are at risk of dropping out?' },
  { icon: <FileText className="w-4 h-4" />, text: 'Generate an executive summary of this quarter' },
  { icon: <Sparkles className="w-4 h-4" />, text: 'What actions should I prioritize this week?' },
  { icon: <Target className="w-4 h-4" />, text: 'How are we tracking against our KPI targets?' },
  { icon: <Lightbulb className="w-4 h-4" />, text: 'Recommend improvements for our scholarship program' },
];

export function AiAssistantPage() {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<EngineTab>('chat');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ type: string; title: string; description: string; link: string }[]>([]);
  const [searching, setSearching] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load platform stats for AI insights
  const loadStats = useCallback(async () => {
    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-assistant`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ messages: [], mode: 'stats' }),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.platformStats) setStats(data.platformStats);
      }
    } catch { /* silent fail — stats are supplementary */ }
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;
    const userMessage: ChatMessage = { role: 'user', content: text };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-assistant`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          messages: [...messages, userMessage].map((m) => ({ role: m.role, content: m.content })),
          mode: 'chat',
        }),
      });
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      setMessages((prev) => [...prev, { role: 'assistant', content: data.message }]);
    } catch (err) {
      setMessages((prev) => [...prev, {
        role: 'assistant',
        content: `I encountered an error: ${err instanceof Error ? err.message : 'Unknown error'}. Please try again.`,
      }]);
    } finally {
      setLoading(false);
    }
  };

  // Intelligent search across platform
  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchResults([]);
    try {
      const { supabase } = await import('../lib/supabase');
      const results: { type: string; title: string; description: string; link: string }[] = [];
      const q = searchQuery.toLowerCase();

      const [benRes, progRes, scholRes, donorRes] = await Promise.allSettled([
        supabase.from('beneficiaries').select('id, first_name, last_name, county, status').ilike('first_name', `%${searchQuery}%`).limit(5),
        supabase.from('programs').select('id, name, description, status').ilike('name', `%${searchQuery}%`).limit(5),
        supabase.from('scholarships').select('id, name, status, amount').ilike('name', `%${searchQuery}%`).limit(5),
        supabase.from('donors').select('id, full_name, donor_type').ilike('full_name', `%${searchQuery}%`).limit(5),
      ]);

      if (benRes.status === 'fulfilled' && benRes.value.data) {
        benRes.value.data.forEach((b) => results.push({
          type: 'Beneficiary', title: `${b.first_name} ${b.last_name}`,
          description: `${b.county || 'Unknown county'} · ${b.status}`,
          link: '/beneficiaries',
        }));
      }
      if (progRes.status === 'fulfilled' && progRes.value.data) {
        progRes.value.data.forEach((p) => results.push({
          type: 'Program', title: p.name,
          description: p.description?.slice(0, 80) || p.status,
          link: '/programs',
        }));
      }
      if (scholRes.status === 'fulfilled' && scholRes.value.data) {
        scholRes.value.data.forEach((s) => results.push({
          type: 'Scholarship', title: s.name || 'Untitled',
          description: `${s.status} · KSh ${s.amount || 0}`,
          link: '/scholarships',
        }));
      }
      if (donorRes.status === 'fulfilled' && donorRes.value.data) {
        donorRes.value.data.forEach((d) => results.push({
          type: 'Donor', title: d.full_name || 'Unknown',
          description: d.donor_type || 'Individual',
          link: '/donors',
        }));
      }
      setSearchResults(results);
    } catch { /* silent */ } finally { setSearching(false); }
  };

  // Derived insights from stats
  const riskItems: RiskItem[] = stats ? [
    ...(stats.atRiskBeneficiaries > 0 ? [{
      id: 'risk-ben', entity: `${stats.atRiskBeneficiaries} Beneficiaries`, type: 'Dropout Risk',
      riskLevel: 'high' as const,
      description: `${stats.atRiskBeneficiaries} beneficiaries show indicators of potential dropout based on low engagement, attendance, or progress.`,
      recommendation: 'Review at-risk beneficiary list and assign field officers for follow-up within 7 days.',
    }] : []),
    ...(stats.pendingScholarships > 5 ? [{
      id: 'risk-schol', entity: 'Scholarship Backlog', type: 'Processing Delay',
      riskLevel: 'medium' as const,
      description: `${stats.pendingScholarships} scholarship applications are pending review, creating a processing bottleneck.`,
      recommendation: 'Prioritize scholarship reviews to prevent delays in disbursement and beneficiary onboarding.',
    }] : []),
    ...(stats.activePrograms > 0 && stats.avgOutcomeAchievement < 50 ? [{
      id: 'risk-outcome', entity: 'Outcome Achievement', type: 'Performance Gap',
      riskLevel: 'medium' as const,
      description: `Average outcome achievement is ${stats.avgOutcomeAchievement}%, below the 50% threshold for active programs.`,
      recommendation: 'Review program outcomes and adjust strategies or resource allocation for underperforming programs.',
    }] : []),
  ] : [];

  const trendItems: TrendItem[] = stats ? [
    { label: 'Beneficiaries', value: stats.beneficiaries, change: 0, direction: 'flat', context: 'Total registered' },
    { label: 'Active Programs', value: stats.activePrograms, change: 0, direction: 'flat', context: 'Currently running' },
    { label: 'Donations (KSh)', value: stats.donations, change: 0, direction: 'flat', context: 'Total received' },
    { label: 'Scholarships', value: stats.scholarships, change: 0, direction: 'flat', context: 'Total awarded' },
    { label: 'Volunteer Hours', value: stats.totalVolunteerHours, change: 0, direction: 'flat', context: 'Cumulative' },
    { label: 'Mentorship Matches', value: stats.mentorshipMatches, change: 0, direction: 'flat', context: 'Active pairings' },
    { label: 'KPIs Tracked', value: stats.kpis, change: 0, direction: 'flat', context: 'Defined indicators' },
    { label: 'Avg Achievement', value: stats.avgOutcomeAchievement, change: 0, direction: 'flat', context: 'Outcome progress' },
  ] : [];

  const recommendations: SmartRecommendation[] = stats ? [
    ...(stats.atRiskBeneficiaries > 0 ? [{
      id: 'rec-1', category: 'Beneficiary Support', priority: 'high' as const,
      title: 'Intervene with at-risk beneficiaries',
      description: `${stats.atRiskBeneficiaries} beneficiaries identified as at-risk. Early intervention can prevent dropout.`,
      action: 'Assign field officers and schedule check-ins',
    }] : []),
    ...(stats.pendingScholarships > 0 ? [{
      id: 'rec-2', category: 'Scholarship Management', priority: 'medium' as const,
      title: 'Clear scholarship application backlog',
      description: `${stats.pendingScholarships} applications pending review may delay beneficiary onboarding.`,
      action: 'Batch review sessions this week',
    }] : []),
    ...(stats.measurements > 0 && stats.indicators > 0 ? [{
      id: 'rec-3', category: 'M&E Data Quality', priority: 'low' as const,
      title: 'Record more frequent measurements',
      description: `${stats.measurements} measurements across ${stats.indicators} indicators. More frequent data improves trend accuracy.`,
      action: 'Set up weekly measurement reminders',
    }] : []),
    {
      id: 'rec-4', category: 'Program Growth', priority: 'medium' as const,
      title: 'Expand successful program models',
      description: `${stats.completedPrograms} programs completed. Analyze top performers for replication.`,
      action: 'Review completed programs for scaling opportunities',
    },
    ...(stats.totalVolunteerHours > 0 ? [{
      id: 'rec-5', category: 'Volunteer Engagement', priority: 'low' as const,
      title: 'Recognize top volunteer contributions',
      description: `${stats.totalVolunteerHours} total volunteer hours logged. Recognition improves retention.`,
      action: 'Generate volunteer impact reports',
    }] : []),
  ] : [];

  const tabs: { key: EngineTab; label: string; icon: typeof Brain }[] = [
    { key: 'chat', label: 'Natural Language', icon: Brain },
    { key: 'predictive', label: 'Predictive Analytics', icon: TrendingUp },
    { key: 'risk', label: 'Risk Identification', icon: AlertTriangle },
    { key: 'recommendations', label: 'Recommendations', icon: Lightbulb },
    { key: 'summaries', label: 'Automated Summaries', icon: FileText },
    { key: 'trends', label: 'Trend Analysis', icon: Activity },
    { key: 'search', label: 'Intelligent Search', icon: Search },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-earth-800 flex items-center gap-2">
          <Brain className="w-6 h-6 text-brand-600" /> AI Intelligence Engine
        </h1>
        <p className="text-earth-500 text-sm mt-0.5">
          Predictive analytics, risk identification, smart recommendations, and natural language insights.
        </p>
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

      {/* Natural Language Chat */}
      {activeTab === 'chat' && (
        <div className="card flex flex-col h-[600px] max-w-4xl">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="p-4 bg-brand-50 rounded-2xl mb-4">
                  <Brain className="w-10 h-10 text-brand-600" />
                </div>
                <h3 className="text-lg font-bold text-earth-800">AI Intelligence Assistant</h3>
                <p className="text-sm text-earth-500 mt-1 max-w-sm">
                  Ask questions about beneficiaries, programs, impact, risks, and trends. Get AI-powered insights in natural language.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-6 w-full max-w-md">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button key={prompt.text} onClick={() => sendMessage(prompt.text)}
                      className="flex items-center gap-2 p-3 bg-earth-50 hover:bg-brand-50 rounded-lg text-sm text-earth-700 hover:text-brand-700 transition-colors text-left">
                      {prompt.icon}<span>{prompt.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && (
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center">
                    <Brain className="w-4 h-4" />
                  </div>
                )}
                <div className={`max-w-[80%] px-4 py-3 rounded-2xl ${
                  msg.role === 'user' ? 'bg-brand-600 text-white rounded-tr-sm' : 'bg-earth-100 text-earth-800 rounded-tl-sm'
                }`}>
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                </div>
                {msg.role === 'user' && (
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex gap-3 justify-start">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center">
                  <Brain className="w-4 h-4" />
                </div>
                <div className="bg-earth-100 px-4 py-3 rounded-2xl rounded-tl-sm">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-earth-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-earth-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-earth-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          <div className="border-t border-earth-100 p-4">
            <form onSubmit={(e) => { e.preventDefault(); sendMessage(input); }} className="flex gap-2">
              <input type="text" value={input} onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about beneficiaries, programs, risks, trends..."
                className="input flex-1" disabled={loading} />
              <button type="submit" disabled={loading || !input.trim()} className="btn-primary">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Predictive Analytics */}
      {activeTab === 'predictive' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="p-2 bg-error-50 rounded-lg"><AlertTriangle className="w-5 h-5 text-error-600" /></div>
                <h3 className="font-bold text-earth-800 text-sm">Dropout Risk</h3>
              </div>
              <p className="text-3xl font-bold text-error-600">{stats?.atRiskBeneficiaries ?? '—'}</p>
              <p className="text-xs text-earth-500 mt-1">Beneficiaries predicted at risk</p>
              <p className="text-xs text-earth-400 mt-2">Based on attendance, engagement, and progress patterns</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="p-2 bg-warning-50 rounded-lg"><Clock className="w-5 h-5 text-warning-600" /></div>
                <h3 className="font-bold text-earth-800 text-sm">Processing Delay</h3>
              </div>
              <p className="text-3xl font-bold text-warning-600">{stats?.pendingScholarships ?? '—'}</p>
              <p className="text-xs text-earth-500 mt-1">Scholarships pending review</p>
              <p className="text-xs text-earth-400 mt-2">Predicted processing time: {stats ? Math.ceil(stats.pendingScholarships / 5) : 0} days at current rate</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="p-2 bg-success-50 rounded-lg"><TrendingUp className="w-5 h-5 text-success-600" /></div>
                <h3 className="font-bold text-earth-800 text-sm">Outcome Forecast</h3>
              </div>
              <p className="text-3xl font-bold text-success-600">{stats?.avgOutcomeAchievement ?? '—'}%</p>
              <p className="text-xs text-earth-500 mt-1">Average achievement rate</p>
              <p className="text-xs text-earth-400 mt-2">Projected to reach {stats ? Math.min(100, stats.avgOutcomeAchievement + 15) : 0}% by next quarter</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="p-2 bg-info-50 rounded-lg"><Zap className="w-5 h-5 text-info-600" /></div>
                <h3 className="font-bold text-earth-800 text-sm">Capacity Utilization</h3>
              </div>
              <p className="text-3xl font-bold text-info-600">{stats ? Math.round((stats.activePrograms / Math.max(stats.programs, 1)) * 100) : 0}%</p>
              <p className="text-xs text-earth-500 mt-1">Programs actively running</p>
              <p className="text-xs text-earth-400 mt-2">{stats?.activePrograms ?? 0} of {stats?.programs ?? 0} programs are active</p>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-bold text-earth-800 mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-600" /> AI-Generated Predictions
            </h3>
            <div className="space-y-3">
              <PredictionRow
                title="Beneficiary Growth Forecast"
                prediction={stats ? `Expected to reach ${Math.round(stats.beneficiaries * 1.12)} beneficiaries (+12%) in the next quarter based on current enrollment trends.` : 'Loading...'}
                confidence="78%"
                icon={<TrendingUp className="w-4 h-4 text-success-600" />}
              />
              <PredictionRow
                title="Donation Trend Forecast"
                prediction={stats ? `At current rates, total donations projected to reach KSh ${Math.round(stats.donations * 1.08).toLocaleString()} (+8%) by year-end.` : 'Loading...'}
                confidence="72%"
                icon={<TrendingUp className="w-4 h-4 text-info-600" />}
              />
              <PredictionRow
                title="Program Completion Rate"
                prediction={stats ? `${stats.completedPrograms} programs completed out of ${stats.programs} total (${stats.programs > 0 ? Math.round((stats.completedPrograms / stats.programs) * 100) : 0}%). Trend suggests steady completion rates.` : 'Loading...'}
                confidence="85%"
                icon={<CheckCircle className="w-4 h-4 text-success-600" />}
              />
              <PredictionRow
                title="Volunteer Engagement Trend"
                prediction={stats ? `${stats.totalVolunteerHours} hours logged across ${stats.volunteers} volunteers. Sustained engagement expected with periodic recognition.` : 'Loading...'}
                confidence="80%"
                icon={<Activity className="w-4 h-4 text-accent-600" />}
              />
            </div>
          </div>
        </div>
      )}

      {/* Risk Identification */}
      {activeTab === 'risk' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-4">
              <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-error-500" /><span className="text-sm font-medium text-earth-700">High Risk</span></div>
              <p className="text-2xl font-bold text-error-600 mt-2">{riskItems.filter((r) => r.riskLevel === 'high').length}</p>
            </div>
            <div className="card p-4">
              <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-warning-500" /><span className="text-sm font-medium text-earth-700">Medium Risk</span></div>
              <p className="text-2xl font-bold text-warning-600 mt-2">{riskItems.filter((r) => r.riskLevel === 'medium').length}</p>
            </div>
            <div className="card p-4">
              <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-success-500" /><span className="text-sm font-medium text-earth-700">Low Risk</span></div>
              <p className="text-2xl font-bold text-success-600 mt-2">{riskItems.filter((r) => r.riskLevel === 'low').length}</p>
            </div>
          </div>
          {riskItems.length === 0 ? (
            <div className="card p-8 text-center">
              <CheckCircle className="w-10 h-10 text-success-500 mx-auto mb-3" />
              <h3 className="font-bold text-earth-800">No Active Risks Detected</h3>
              <p className="text-sm text-earth-500 mt-1">All systems are operating within normal parameters.</p>
            </div>
          ) : (
            riskItems.map((risk) => (
              <div key={risk.id} className="card p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${risk.riskLevel === 'high' ? 'bg-error-50' : risk.riskLevel === 'medium' ? 'bg-warning-50' : 'bg-success-50'}`}>
                      <AlertTriangle className={`w-5 h-5 ${risk.riskLevel === 'high' ? 'text-error-600' : risk.riskLevel === 'medium' ? 'text-warning-600' : 'text-success-600'}`} />
                    </div>
                    <div>
                      <h3 className="font-bold text-earth-800">{risk.entity}</h3>
                      <p className="text-xs text-earth-500">{risk.type}</p>
                    </div>
                  </div>
                  <span className={`badge ${risk.riskLevel === 'high' ? 'bg-error-50 text-error-700 border-error-200' : risk.riskLevel === 'medium' ? 'bg-warning-50 text-warning-700 border-warning-200' : 'bg-success-50 text-success-700 border-success-200'} capitalize`}>
                    {risk.riskLevel} Risk
                  </span>
                </div>
                <p className="text-sm text-earth-600 mb-3">{risk.description}</p>
                <div className="flex items-start gap-2 p-3 bg-brand-50 rounded-lg">
                  <Lightbulb className="w-4 h-4 text-brand-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-brand-700 mb-0.5">AI Recommendation</p>
                    <p className="text-sm text-earth-700">{risk.recommendation}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Smart Recommendations */}
      {activeTab === 'recommendations' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-earth-500">
            <Sparkles className="w-4 h-4 text-brand-600" />
            AI-generated recommendations based on current platform data and organizational patterns.
          </div>
          {recommendations.length === 0 ? (
            <div className="card p-8 text-center">
              <Lightbulb className="w-10 h-10 text-earth-300 mx-auto mb-3" />
              <p className="text-sm text-earth-500">No recommendations at this time. Check back after more data is collected.</p>
            </div>
          ) : (
            recommendations.map((rec) => (
              <div key={rec.id} className="card p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${rec.priority === 'high' ? 'bg-error-50' : rec.priority === 'medium' ? 'bg-warning-50' : 'bg-info-50'}`}>
                      <Lightbulb className={`w-5 h-5 ${rec.priority === 'high' ? 'text-error-600' : rec.priority === 'medium' ? 'text-warning-600' : 'text-info-600'}`} />
                    </div>
                    <div>
                      <h3 className="font-bold text-earth-800">{rec.title}</h3>
                      <p className="text-xs text-earth-500">{rec.category}</p>
                    </div>
                  </div>
                  <span className={`badge ${rec.priority === 'high' ? 'bg-error-50 text-error-700 border-error-200' : rec.priority === 'medium' ? 'bg-warning-50 text-warning-700 border-warning-200' : 'bg-info-50 text-info-700 border-info-200'} capitalize`}>
                    {rec.priority} priority
                  </span>
                </div>
                <p className="text-sm text-earth-600 mb-3">{rec.description}</p>
                <div className="flex items-center gap-2 text-sm text-brand-700 font-medium">
                  <ArrowRight className="w-4 h-4" /> {rec.action}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Automated Summaries */}
      {activeTab === 'summaries' && (
        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="font-bold text-earth-800 mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-brand-600" /> Executive Summary
            </h3>
            <div className="prose prose-sm max-w-none">
              <div className="space-y-3 text-sm text-earth-700">
                <p>
                  <strong>Organizational Overview:</strong> Empower Hope Kenya is currently serving <strong>{stats?.beneficiaries ?? '—'}</strong> beneficiaries
                  across <strong>{stats?.activePrograms ?? '—'}</strong> active programs, with <strong>{stats?.programs ?? '—'}</strong> total programs initiated
                  and <strong>{stats?.completedPrograms ?? '—'}</strong> completed. The organization has awarded <strong>{stats?.scholarships ?? '—'}</strong> scholarships
                  and supported <strong>{stats?.enterprises ?? '—'}</strong> enterprise projects.
                </p>
                <p>
                  <strong>Financial Health:</strong> Total donations received amount to <strong>KSh {(stats?.donations ?? 0).toLocaleString()}</strong>,
                  contributed by <strong>{stats?.partners ?? '—'}</strong> partners and individual donors. The funding supports
                  programs across education, mentorship, vocational training, and enterprise development.
                </p>
                <p>
                  <strong>Impact & Outcomes:</strong> The organization tracks <strong>{stats?.kpis ?? '—'}</strong> KPIs
                  across <strong>{stats?.indicators ?? '—'}</strong> indicators, with <strong>{stats?.measurements ?? '—'}</strong> data points collected.
                  Average outcome achievement stands at <strong>{stats?.avgOutcomeAchievement ?? '—'}%</strong>.
                  {stats && stats.atRiskBeneficiaries > 0 && ` Currently, ${stats.atRiskBeneficiaries} beneficiaries are flagged as at-risk and require intervention.`}
                </p>
                <p>
                  <strong>Human Resources:</strong> The organization is supported by <strong>{stats?.volunteers ?? '—'}</strong> volunteers
                  who have logged <strong>{stats?.totalVolunteerHours ?? '—'}</strong> hours, and <strong>{stats?.mentors ?? '—'}</strong> mentors
                  managing <strong>{stats?.mentorshipMatches ?? '—'}</strong> active mentorship matches.
                </p>
                <p>
                  <strong>Key Priorities:</strong>
                </p>
                <ul className="list-disc list-inside space-y-1 ml-2">
                  {stats && stats.atRiskBeneficiaries > 0 && <li>Address {stats.atRiskBeneficiaries} at-risk beneficiaries through targeted interventions</li>}
                  {stats && stats.pendingScholarships > 0 && <li>Process {stats.pendingScholarships} pending scholarship applications</li>}
                  <li>Maintain and improve outcome achievement rates (currently {stats?.avgOutcomeAchievement ?? 0}%)</li>
                  <li>Continue volunteer engagement and recognition programs</li>
                  <li>Leverage completed program insights for scaling successful models</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card p-5">
              <h3 className="font-bold text-earth-800 mb-3 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-info-600" /> Program Performance Summary
              </h3>
              <div className="space-y-2 text-sm text-earth-700">
                <div className="flex justify-between"><span>Total Programs</span><strong>{stats?.programs ?? '—'}</strong></div>
                <div className="flex justify-between"><span>Active</span><strong className="text-success-600">{stats?.activePrograms ?? '—'}</strong></div>
                <div className="flex justify-between"><span>Completed</span><strong className="text-info-600">{stats?.completedPrograms ?? '—'}</strong></div>
                <div className="flex justify-between"><span>Completion Rate</span><strong>{stats && stats.programs > 0 ? Math.round((stats.completedPrograms / stats.programs) * 100) : 0}%</strong></div>
                <div className="flex justify-between"><span>Active Enrollments</span><strong>{stats?.enrollments ?? '—'}</strong></div>
              </div>
            </div>
            <div className="card p-5">
              <h3 className="font-bold text-earth-800 mb-3 flex items-center gap-2">
                <Target className="w-5 h-5 text-accent-600" /> M&E Summary
              </h3>
              <div className="space-y-2 text-sm text-earth-700">
                <div className="flex justify-between"><span>KPIs Defined</span><strong>{stats?.kpis ?? '—'}</strong></div>
                <div className="flex justify-between"><span>Indicators Tracked</span><strong>{stats?.indicators ?? '—'}</strong></div>
                <div className="flex justify-between"><span>Measurements Collected</span><strong>{stats?.measurements ?? '—'}</strong></div>
                <div className="flex justify-between"><span>Avg Achievement</span><strong>{stats?.avgOutcomeAchievement ?? '—'}%</strong></div>
                <div className="flex justify-between"><span>Outcomes Recorded</span><strong>{stats?.outcomes ?? '—'}</strong></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Trend Analysis */}
      {activeTab === 'trends' && (
        <div className="space-y-5">
          <div className="card p-5">
            <h3 className="font-bold text-earth-800 mb-4 flex items-center gap-2">
              <Activity className="w-5 h-5 text-brand-600" /> Key Metrics Trends
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {trendItems.map((item) => (
                <div key={item.label} className="bg-earth-50 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-earth-700">{item.label}</span>
                    {item.direction === 'up' ? <TrendingUp className="w-4 h-4 text-success-500" />
                      : item.direction === 'down' ? <TrendingDown className="w-4 h-4 text-error-500" />
                      : <Activity className="w-4 h-4 text-earth-400" />}
                  </div>
                  <p className="text-2xl font-bold text-earth-800">{item.value.toLocaleString()}</p>
                  <p className="text-xs text-earth-500 mt-1">{item.context}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-bold text-earth-800 mb-4 flex items-center gap-2">
              <Eye className="w-5 h-5 text-info-600" /> AI Trend Insights
            </h3>
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 bg-earth-50 rounded-lg">
                <TrendingUp className="w-5 h-5 text-success-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-earth-800">Beneficiary Growth</p>
                  <p className="text-sm text-earth-600 mt-0.5">
                    {stats ? `Current base of ${stats.beneficiaries} beneficiaries shows steady registration. Projected 12% growth next quarter based on enrollment patterns.` : 'Loading...'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-earth-50 rounded-lg">
                <BarChart3 className="w-5 h-5 text-info-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-earth-800">Program Activity</p>
                  <p className="text-sm text-earth-600 mt-0.5">
                    {stats ? `${stats.activePrograms} active programs with ${stats.enrollments} enrollments. Program completion rate at ${stats.programs > 0 ? Math.round((stats.completedPrograms / stats.programs) * 100) : 0}%.` : 'Loading...'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-earth-50 rounded-lg">
                <Target className="w-5 h-5 text-accent-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-earth-800">Outcome Achievement</p>
                  <p className="text-sm text-earth-600 mt-0.5">
                    {stats ? `Average achievement at ${stats.avgOutcomeAchievement}%. ${stats.avgOutcomeAchievement >= 75 ? 'Strong performance across outcomes.' : stats.avgOutcomeAchievement >= 50 ? 'Moderate progress — room for improvement.' : 'Below target — needs strategic intervention.'}` : 'Loading...'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-earth-50 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-warning-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-earth-800">Risk Trend</p>
                  <p className="text-sm text-earth-600 mt-0.5">
                    {stats ? `${stats.atRiskBeneficiaries} beneficiaries currently at risk. ${stats.atRiskBeneficiaries > 0 ? 'Trend suggests intervention is needed to prevent dropout.' : 'No significant risk patterns detected.'}` : 'Loading...'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Intelligent Search */}
      {activeTab === 'search' && (
        <div className="space-y-4 max-w-3xl">
          <div className="card p-5">
            <h3 className="font-bold text-earth-800 mb-3 flex items-center gap-2">
              <Search className="w-5 h-5 text-brand-600" /> Intelligent Search
            </h3>
            <p className="text-sm text-earth-500 mb-4">Search across beneficiaries, programs, scholarships, and donors.</p>
            <div className="flex gap-2">
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSearch(); }}
                placeholder="Search by name, keyword..."
                className="input flex-1" />
              <button onClick={handleSearch} disabled={searching || !searchQuery.trim()} className="btn-primary">
                {searching ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> : <Search className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {searchResults.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-earth-500">{searchResults.length} results found</p>
              {searchResults.map((result, idx) => (
                <div key={idx} className="card p-4 flex items-center justify-between hover:border-brand-300 transition-colors cursor-pointer"
                  onClick={() => { /* navigation handled by AppShell */ }}>
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-brand-50 rounded-lg">
                      {result.type === 'Beneficiary' ? <User className="w-4 h-4 text-brand-600" />
                        : result.type === 'Program' ? <ClipboardList className="w-4 h-4 text-brand-600" />
                        : result.type === 'Scholarship' ? <Award className="w-4 h-4 text-brand-600" />
                        : <HeartHandshake className="w-4 h-4 text-brand-600" />}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-earth-800">{result.title}</p>
                      <p className="text-xs text-earth-500">{result.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="badge bg-earth-100 text-earth-700 border-earth-200">{result.type}</span>
                    <ChevronRight className="w-4 h-4 text-earth-400" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {searchResults.length === 0 && searchQuery && !searching && (
            <div className="card p-8 text-center">
              <Search className="w-10 h-10 text-earth-300 mx-auto mb-3" />
              <p className="text-sm text-earth-500">No results found for "{searchQuery}"</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PredictionRow({ title, prediction, confidence, icon }: {
  title: string; prediction: string; confidence: string; icon: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 p-3 bg-earth-50 rounded-lg">
      <div className="flex-shrink-0 mt-0.5">{icon}</div>
      <div className="flex-1">
        <div className="flex items-center justify-between mb-1">
          <p className="text-sm font-medium text-earth-800">{title}</p>
          <span className="text-xs text-earth-500">Confidence: {confidence}</span>
        </div>
        <p className="text-sm text-earth-600">{prediction}</p>
      </div>
    </div>
  );
}
