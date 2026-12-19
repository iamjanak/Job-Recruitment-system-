import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { GuestOnly, RequireRole } from './auth/guards'
import { useAuth } from './auth/AuthContext'
import { AppShell } from './layouts/AppShell'
import { PublicLayout } from './layouts/PublicLayout'
import { FullPageSpinner } from './components/ui/Spinner'
import { EmptyState } from './components/ui/Feedback'
import { Button } from './components/ui/Button'

const LandingPage = lazy(() => import('./features/public/LandingPage'))
const JobSearchPage = lazy(() => import('./features/public/JobSearchPage'))
const JobDetailPage = lazy(() => import('./features/public/JobDetailPage'))
const CompanyPage = lazy(() => import('./features/public/CompanyPage'))
const LoginPage = lazy(() => import('./features/auth/LoginPage'))
const RegisterPage = lazy(() => import('./features/auth/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('./features/auth/PasswordResetPages').then((m) => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('./features/auth/PasswordResetPages').then((m) => ({ default: m.ResetPasswordPage })))
const SeekerHome = lazy(() => import('./features/seeker/SeekerHome'))
const OnboardingPage = lazy(() => import('./features/seeker/OnboardingPage'))
const ApplicationsPage = lazy(() => import('./features/seeker/ApplicationsPage'))
const ApplicationDetailPage = lazy(() => import('./features/seeker/ApplicationDetailPage'))
const ProfilePage = lazy(() => import('./features/seeker/ProfilePage'))
const SavedJobsPage = lazy(() => import('./features/seeker/SavedJobsPage'))
const MessagesPage = lazy(() => import('./features/messages/MessagesPage'))
const NotificationsPage = lazy(() => import('./features/notifications/NotificationsPage'))
const RecruiterDashboard = lazy(() => import('./features/recruiter/RecruiterDashboard'))
const RecruiterOnboarding = lazy(() => import('./features/recruiter/CompanyForm').then((m) => ({ default: m.RecruiterOnboarding })))
const CompanySettingsPage = lazy(() => import('./features/recruiter/CompanyForm'))
const JobsPage = lazy(() => import('./features/recruiter/JobsPage'))
const JobFormPage = lazy(() => import('./features/recruiter/JobFormPage'))
const JobManagePage = lazy(() => import('./features/recruiter/JobManagePage'))
const CandidatesPage = lazy(() => import('./features/recruiter/CandidatesPage'))
const ApplicationReviewPage = lazy(() => import('./features/recruiter/ApplicationReviewPage'))
const InterviewsPage = lazy(() => import('./features/interviews/InterviewsPage'))
const InterviewDetailPage = lazy(() => import('./features/interviews/InterviewDetailPage'))
const CallPage = lazy(() => import('./features/interviews/CallPage'))
const CVBuilderPage = lazy(() => import('./features/cvbuilder/CVBuilderPage'))
const CentralPipelinePage = lazy(() => import('./features/recruiter/CentralPipelinePage'))
const RecruiterAnalyticsPage = lazy(() => import('./features/analytics/AnalyticsPages').then((m) => ({ default: m.RecruiterAnalyticsPage })))
const AdminAnalyticsPage = lazy(() => import('./features/analytics/AnalyticsPages').then((m) => ({ default: m.AdminAnalyticsPage })))
const adminPage = (name) => lazy(() => import('./features/admin/AdminPages').then((m) => ({ default: m[name] })))
const AdminOverview = adminPage('AdminOverview')
const AdminEmployers = adminPage('AdminEmployers')
const AdminReports = adminPage('AdminReports')
const AdminUsers = adminPage('AdminUsers')
const AdminJobs = adminPage('AdminJobs')
const AdminAudit = adminPage('AdminAudit')
const AdminApplications = adminPage('AdminApplications')
const AdminApplicationDetail = adminPage('AdminApplicationDetail')
const AdminCategories = adminPage('AdminCategories')

function NotFound() {
  return <EmptyState className="min-h-[60dvh] justify-center" title="Page not found" body="The link may be broken or the page may have moved." action={<Button to="/" size="md">Go home</Button>} />
}

/** Public pages use the app shell when signed in, so navigation stays consistent. */
function AdaptiveLayout() {
  const { user, ready } = useAuth()
  if (!ready) return <FullPageSpinner />
  return user ? <AppShell /> : <PublicLayout />
}

export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<LandingPage />} />
        </Route>
        <Route element={<AdaptiveLayout />}>
          <Route path="jobs" element={<JobSearchPage />} />
          <Route path="jobs/:slug" element={<JobDetailPage />} />
          <Route path="companies/:slug" element={<CompanyPage />} />
        </Route>
        <Route element={<GuestOnly />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
        </Route>
        <Route path="reset-password" element={<ResetPasswordPage />} />

        <Route element={<RequireRole roles={['JOBSEEKER']} />}>
          <Route path="onboarding" element={<OnboardingPage />} />
          <Route element={<AppShell />}>
            <Route path="home" element={<SeekerHome />} />
            <Route path="applications" element={<ApplicationsPage />} />
            <Route path="applications/:id" element={<ApplicationDetailPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="saved" element={<SavedJobsPage />} />
            <Route path="cv-builder" element={<CVBuilderPage />} />
          </Route>
        </Route>

        <Route element={<RequireRole roles={['JOBSEEKER', 'RECRUITER', 'ADMIN']} />}>
          <Route element={<AppShell />}>
            <Route path="messages" element={<MessagesPage />} />
            <Route path="messages/:id" element={<MessagesPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
        </Route>

        <Route element={<RequireRole roles={['JOBSEEKER', 'RECRUITER']} />}>
          <Route path="interviews/:id/call" element={<CallPage />} />
          <Route element={<AppShell />}>
            <Route path="interviews" element={<InterviewsPage />} />
            <Route path="interviews/:id" element={<InterviewDetailPage />} />
          </Route>
        </Route>

        <Route path="recruiter" element={<RequireRole roles={['RECRUITER']} />}>
          <Route path="onboarding" element={<RecruiterOnboarding />} />
          <Route element={<AppShell />}>
            <Route index element={<RecruiterDashboard />} />
            <Route path="jobs" element={<JobsPage />} />
            <Route path="jobs/new" element={<JobFormPage />} />
            <Route path="jobs/:id" element={<JobManagePage />} />
            <Route path="jobs/:id/edit" element={<JobFormPage />} />
            <Route path="candidates" element={<CandidatesPage />} />
            <Route path="pipeline" element={<CentralPipelinePage />} />
            <Route path="analytics" element={<RecruiterAnalyticsPage />} />
            <Route path="applications/:id" element={<ApplicationReviewPage />} />
            <Route path="company" element={<CompanySettingsPage />} />
          </Route>
        </Route>

        <Route path="admin" element={<RequireRole roles={['ADMIN']} />}>
          <Route element={<AppShell />}>
            <Route index element={<AdminOverview />} />
            <Route path="employers" element={<AdminEmployers />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="jobs" element={<AdminJobs />} />
            <Route path="audit" element={<AdminAudit />} />
            <Route path="applications" element={<AdminApplications />} />
            <Route path="applications/:id" element={<AdminApplicationDetail />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
