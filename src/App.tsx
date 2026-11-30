import { lazy, Suspense, useEffect, type LazyExoticComponent, type ComponentType } from 'react';
import { useAuth } from './context/AuthContext';
import { useRouter } from './context/RouterContext';
import { AppShell } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { ROUTE_ACCESS, type UserRole } from './types';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const BeneficiariesPage = lazy(() => import('./pages/BeneficiariesPage').then(m => ({ default: m.BeneficiariesPage })));
const ProgramsPage = lazy(() => import('./pages/ProgramsPage').then(m => ({ default: m.ProgramsPage })));
const EducationPage = lazy(() => import('./pages/EducationPage').then(m => ({ default: m.EducationPage })));
const ScholarshipsPage = lazy(() => import('./pages/ScholarshipsPage').then(m => ({ default: m.ScholarshipsPage })));
const MentorshipPage = lazy(() => import('./pages/MentorshipPage').then(m => ({ default: m.MentorshipPage })));
const EnterprisePage = lazy(() => import('./pages/EnterprisePage').then(m => ({ default: m.EnterprisePage })));
const VolunteersPage = lazy(() => import('./pages/VolunteersPage').then(m => ({ default: m.VolunteersPage })));
const DonorsPage = lazy(() => import('./pages/DonorsPage').then(m => ({ default: m.DonorsPage })));
const DonationsPage = lazy(() => import('./pages/DonationsPage').then(m => ({ default: m.DonationsPage })));
const EvaluationPage = lazy(() => import('./pages/EvaluationPage').then(m => ({ default: m.EvaluationPage })));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then(m => ({ default: m.AnalyticsPage })));
const AiAssistantPage = lazy(() => import('./pages/AiAssistantPage').then(m => ({ default: m.AiAssistantPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then(m => ({ default: m.ReportsPage })));
const PartnersPage = lazy(() => import('./pages/PartnersPage').then(m => ({ default: m.PartnersPage })));
const VocationalTrainingPage = lazy(() => import('./pages/VocationalTrainingPage').then(m => ({ default: m.VocationalTrainingPage })));
const CohortsPage = lazy(() => import('./pages/CohortsPage').then(m => ({ default: m.CohortsPage })));
const StudentJourneyPage = lazy(() => import('./pages/StudentJourneyPage').then(m => ({ default: m.StudentJourneyPage })));
const TraineeAdmissionsPage = lazy(() => import('./pages/TraineeAdmissionsPage').then(m => ({ default: m.TraineeAdmissionsPage })));
const ReflectionRoomPage = lazy(() => import('./pages/ReflectionRoomPage').then(m => ({ default: m.ReflectionRoomPage })));
const MarketplacePage = lazy(() => import('./pages/MarketplacePage').then(m => ({ default: m.MarketplacePage })));
const WhatsAppAssistantPage = lazy(() => import('./pages/WhatsAppAssistantPage').then(m => ({ default: m.WhatsAppAssistantPage })));
const OperationalRulesPage = lazy(() => import('./pages/OperationalRulesPage').then(m => ({ default: m.OperationalRulesPage })));
const StaffPage = lazy(() => import('./pages/StaffPage').then(m => ({ default: m.StaffPage })));
const OperationsPage = lazy(() => import('./pages/OperationsPage').then(m => ({ default: m.OperationsPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then(m => ({ default: m.AdminPage })));
const ProfileSettingsPage = lazy(() => import('./pages/ProfileSettingsPage').then(m => ({ default: m.ProfileSettingsPage })));
const CompetencyFrameworkPage = lazy(() => import('./pages/CompetencyFrameworkPage').then(m => ({ default: m.CompetencyFrameworkPage })));
const DailyReflectionPage = lazy(() => import('./pages/DailyReflectionPage').then(m => ({ default: m.DailyReflectionPage })));
const LearningTimelinePage = lazy(() => import('./pages/LearningTimelinePage').then(m => ({ default: m.LearningTimelinePage })));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage').then(m => ({ default: m.ProjectsPage })));
const EvidenceLibraryPage = lazy(() => import('./pages/EvidenceLibraryPage').then(m => ({ default: m.EvidenceLibraryPage })));
const InnovationHubPage = lazy(() => import('./pages/InnovationHubPage').then(m => ({ default: m.InnovationHubPage })));
const CareerReadinessPage = lazy(() => import('./pages/CareerReadinessPage').then(m => ({ default: m.CareerReadinessPage })));
const LearningPassportPage = lazy(() => import('./pages/LearningPassportPage').then(m => ({ default: m.LearningPassportPage })));
const SubmissionsPage = lazy(() => import('./pages/SubmissionsPage').then(m => ({ default: m.SubmissionsPage })));

const ROUTES: Record<string, LazyExoticComponent<ComponentType>> = {
  '/dashboard': DashboardPage,
  '/beneficiaries': BeneficiariesPage,
  '/programs': ProgramsPage,
  '/education': EducationPage,
  '/scholarships': ScholarshipsPage,
  '/mentorship': MentorshipPage,
  '/enterprise': EnterprisePage,
  '/volunteers': VolunteersPage,
  '/donors': DonorsPage,
  '/donations': DonationsPage,
  '/evaluation': EvaluationPage,
  '/analytics': AnalyticsPage,
  '/ai-assistant': AiAssistantPage,
  '/reports': ReportsPage,
  '/partners': PartnersPage,
  '/vocational-training': VocationalTrainingPage,
  '/cohorts': CohortsPage,
  '/student-journey': StudentJourneyPage,
  '/trainee-admissions': TraineeAdmissionsPage,
  '/reflection-room': ReflectionRoomPage,
  '/marketplace': MarketplacePage,
  '/whatsapp-assistant': WhatsAppAssistantPage,
  '/operational-rules': OperationalRulesPage,
  '/staff': StaffPage,
  '/operations': OperationsPage,
  '/admin': AdminPage,
  '/settings': ProfileSettingsPage,
  '/competency-framework': CompetencyFrameworkPage,
  '/daily-reflection': DailyReflectionPage,
  '/learning-timeline': LearningTimelinePage,
  '/projects': ProjectsPage,
  '/evidence-library': EvidenceLibraryPage,
  '/innovation-hub': InnovationHubPage,
  '/career-readiness': CareerReadinessPage,
  '/learning-passport': LearningPassportPage,
  '/submissions': SubmissionsPage,
};

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
    </div>
  );
}

export default function App() {
  const { profile, loading } = useAuth();
  const { path, navigate } = useRouter();

  useEffect(() => {
    if (profile) {
      const role = profile.role as UserRole;
      const allowedRoutes = ROUTE_ACCESS[path] || [];
      const hasAccess = allowedRoutes.includes(role);
      if (!hasAccess && path !== '/dashboard') {
        navigate('/dashboard');
      }
    }
  }, [profile, path, navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
      </div>
    );
  }

  if (!profile) {
    return <LoginPage />;
  }

  const role = profile.role as UserRole;
  const allowedRoutes = ROUTE_ACCESS[path] || [];
  const hasAccess = allowedRoutes.includes(role);

  let PageComponent = ROUTES[path];
  if (!PageComponent || !hasAccess) {
    PageComponent = ROUTES['/dashboard'] || DashboardPage;
  }

  return (
    <AppShell>
      <Suspense fallback={<PageLoader />}>
        <PageComponent />
      </Suspense>
    </AppShell>
  );
}
