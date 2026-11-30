import { type ReactNode, useState, useEffect } from 'react';
import {
  LayoutDashboard, Users, GraduationCap, Award, HeartHandshake,
  Briefcase, HandHeart, Building2, BarChart3, Brain, Settings,
  LogOut, Menu, X, ChevronDown, ClipboardList, UserCircle, FileText,
  Handshake, Wrench, TrendingUp, MessagesSquare, ShoppingBag, MessageCircle, Shield,
  Boxes, ClipboardCheck, ArrowLeft, ArrowRight,
  Target, BookOpen, GitBranch, FolderKanban, Paperclip, Lightbulb, BriefcaseBusiness, BookMarked,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { useTracking } from '../lib/tracking';
import { ROLE_LABELS, ROUTE_ACCESS, DEPARTMENT_LABELS, type UserRole } from '../types';

const NAV_LABELS: Record<string, { label: string; icon: ReactNode }> = {
  '/dashboard': { label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
  '/beneficiaries': { label: 'Beneficiaries', icon: <Users className="w-5 h-5" /> },
  '/programs': { label: 'Programs', icon: <ClipboardList className="w-5 h-5" /> },
  '/education': { label: 'Education', icon: <GraduationCap className="w-5 h-5" /> },
  '/scholarships': { label: 'Scholarships', icon: <Award className="w-5 h-5" /> },
  '/mentorship': { label: 'Mentorship', icon: <HeartHandshake className="w-5 h-5" /> },
  '/enterprise': { label: 'Enterprise', icon: <Briefcase className="w-5 h-5" /> },
  '/volunteers': { label: 'Volunteers', icon: <HandHeart className="w-5 h-5" /> },
  '/donors': { label: 'Donors', icon: <Building2 className="w-5 h-5" /> },
  '/donations': { label: 'Donations', icon: <HandHeart className="w-5 h-5" /> },
  '/evaluation': { label: 'M&E', icon: <BarChart3 className="w-5 h-5" /> },
  '/analytics': { label: 'Analytics', icon: <BarChart3 className="w-5 h-5" /> },
  '/ai-assistant': { label: 'AI Assistant', icon: <Brain className="w-5 h-5" /> },
  '/reports': { label: 'Reports', icon: <FileText className="w-5 h-5" /> },
  '/partners': { label: 'Partners', icon: <Handshake className="w-5 h-5" /> },
  '/vocational-training': { label: 'Vocational Training', icon: <Wrench className="w-5 h-5" /> },
  '/cohorts': { label: 'Cohorts', icon: <Users className="w-5 h-5" /> },
  '/student-journey': { label: 'Student Journey', icon: <TrendingUp className="w-5 h-5" /> },
  '/trainee-admissions': { label: 'Admissions', icon: <ClipboardCheck className="w-5 h-5" /> },
  '/reflection-room': { label: 'Reflection Room', icon: <MessagesSquare className="w-5 h-5" /> },
  '/marketplace': { label: 'Job Marketplace', icon: <ShoppingBag className="w-5 h-5" /> },
  '/whatsapp-assistant': { label: 'WhatsApp AI', icon: <MessageCircle className="w-5 h-5" /> },
  '/operational-rules': { label: 'Operational Rules', icon: <Shield className="w-5 h-5" /> },
  '/staff': { label: 'Staff & Duties', icon: <UserCircle className="w-5 h-5" /> },
  '/operations': { label: 'Operations', icon: <Boxes className="w-5 h-5" /> },
  '/admin': { label: 'Administration', icon: <Settings className="w-5 h-5" /> },
  '/competency-framework': { label: 'Competency Framework', icon: <Target className="w-5 h-5" /> },
  '/daily-reflection': { label: 'Daily Reflection', icon: <BookOpen className="w-5 h-5" /> },
  '/learning-timeline': { label: 'Learning Timeline', icon: <GitBranch className="w-5 h-5" /> },
  '/projects': { label: 'Projects', icon: <FolderKanban className="w-5 h-5" /> },
  '/evidence-library': { label: 'Evidence Library', icon: <Paperclip className="w-5 h-5" /> },
  '/innovation-hub': { label: 'Innovation Hub', icon: <Lightbulb className="w-5 h-5" /> },
  '/career-readiness': { label: 'Career Readiness', icon: <BriefcaseBusiness className="w-5 h-5" /> },
  '/learning-passport': { label: 'Learning Passport', icon: <BookMarked className="w-5 h-5" /> },
  '/submissions': { label: 'Submissions', icon: <ClipboardList className="w-5 h-5" /> },
  '/settings': { label: 'Profile Settings', icon: <UserCircle className="w-5 h-5" /> },
};

const NAV_ORDER = Object.keys(NAV_LABELS);

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { profile, signOut } = useAuth();
  const { path, navigate, goBack, goForward, canGoBack, canGoForward } = useRouter();
  const { trackClick } = useTracking();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // Prefetch visible routes on idle so navigation feels instant
  useEffect(() => {
    const idle = (window as Window).requestIdleCallback || ((cb: () => void) => setTimeout(cb, 200));
    idle(() => {
      visibleItems.forEach((item) => {
        const chunk = item.path.slice(1) || 'dashboard';
        import(`../pages/${chunk.charAt(0).toUpperCase() + chunk.slice(1)}Page.tsx`).catch(() => {});
      });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!profile) return null;

  const role = profile.role as UserRole;
  const visibleItems = NAV_ORDER
    .filter((p) => (ROUTE_ACCESS[p] || []).includes(role))
    .map((p) => ({ path: p, ...NAV_LABELS[p] }));

  const currentLabel = visibleItems.find((item) => path.startsWith(item.path))?.label || 'Dashboard';

  const handleNavigate = (p: string) => {
    trackClick(`Nav: ${NAV_LABELS[p]?.label || p}`, 'navigation');
    navigate(p);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-earth-50 flex">
      {/* Desktop Sidebar */}
      <aside className={`fixed lg:sticky top-0 left-0 h-screen w-64 bg-earth-900 text-white flex flex-col z-40 transition-transform duration-300 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="px-5 py-5 border-b border-earth-700/50">
          <div className="flex flex-col items-center gap-1">
            <img src="/empower-hope-logo.svg" alt="Empower Hope" className="h-10 w-auto" />
            <p className="text-xs text-earth-400">Impact Platform</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
          {visibleItems.map((item) => {
            const active = path === item.path || path.startsWith(item.path + '/');
            return (
              <button
                key={item.path}
                onClick={() => handleNavigate(item.path)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  active
                    ? 'bg-brand-500 text-white shadow-md'
                    : 'text-earth-300 hover:bg-earth-800 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-3 py-4 border-t border-earth-700/50">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-9 h-9 rounded-full bg-brand-500 flex items-center justify-center text-sm font-bold">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{profile.full_name}</p>
              <p className="text-xs text-earth-400">
                {ROLE_LABELS[profile.role]}{profile.department && ` · ${DEPARTMENT_LABELS[profile.department as keyof typeof DEPARTMENT_LABELS]}`}
              </p>
            </div>
            <button onClick={signOut} className="p-1.5 rounded-lg hover:bg-earth-800 transition-colors" title="Sign out">
              <LogOut className="w-4 h-4 text-earth-400" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-earth-900/50 z-30 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-earth-200 px-4 lg:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-earth-100"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center gap-1">
              <button
                onClick={goBack}
                disabled={!canGoBack}
                className="p-2 rounded-lg hover:bg-earth-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Go back"
              >
                <ArrowLeft className="w-4 h-4 text-earth-600" />
              </button>
              <button
                onClick={goForward}
                disabled={!canGoForward}
                className="p-2 rounded-lg hover:bg-earth-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Go forward"
              >
                <ArrowRight className="w-4 h-4 text-earth-600" />
              </button>
            </div>
            <h2 className="text-lg font-bold text-earth-800">{currentLabel}</h2>
          </div>

          <div className="relative">
            <button
              onClick={() => setProfileMenuOpen(!profileMenuOpen)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-earth-100 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-bold">
                {profile.full_name.charAt(0).toUpperCase()}
              </div>
              <span className="hidden sm:block text-sm font-medium text-earth-700">{profile.full_name.split(' ')[0]}</span>
              <ChevronDown className="w-4 h-4 text-earth-400" />
            </button>
            {profileMenuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setProfileMenuOpen(false)} />
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-earth-200 z-20 animate-scale-in">
                  <div className="px-4 py-3 border-b border-earth-100">
                    <p className="text-sm font-semibold text-earth-800">{profile.full_name}</p>
                    <p className="text-xs text-earth-500">{profile.email}</p>
                    <span className="inline-block mt-1.5 text-xs font-medium text-brand-700 bg-brand-50 px-2 py-0.5 rounded">
                      {ROLE_LABELS[profile.role]}
                    </span>
                    {profile.department && (
                      <span className="inline-block mt-1.5 ml-1 text-xs font-medium text-accent-700 bg-accent-50 px-2 py-0.5 rounded">
                        {DEPARTMENT_LABELS[profile.department as keyof typeof DEPARTMENT_LABELS]}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => { trackClick('Profile Settings', 'menu'); navigate('/settings'); setProfileMenuOpen(false); }}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-earth-700 hover:bg-earth-50 transition-colors border-t border-earth-100"
                  >
                    <UserCircle className="w-4 h-4" />
                    Profile Settings
                  </button>
                  <button
                    onClick={() => { trackClick('Sign Out', 'menu'); signOut(); setProfileMenuOpen(false); }}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-accent-600 hover:bg-accent-50 transition-colors rounded-b-xl"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 lg:p-6 animate-fade-in">{children}</main>
      </div>
    </div>
  );
}
