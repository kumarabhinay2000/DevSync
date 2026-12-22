import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { CursorGlobe } from '@/components/ui/CursorGlobe'
import { AppShell } from '@/features/app/AppShell'
import { PageStub } from '@/features/app/PageStub'
import { LiveWorkspacesPage } from '@/features/app/LiveWorkspacesPage'
import { LiveAuthProvider } from '@/features/app/LiveAuthProvider'
import { LoginPage } from '@/features/app/LoginPage'
import { InsightsPage } from '@/features/insights/InsightsPage'
import { AssistantPage } from '@/features/assistant/AssistantPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { EnvironmentsPage } from '@/features/environments/EnvironmentsPage'
import { EnvironmentDetailPage } from '@/features/environments/detail/EnvironmentDetailPage'
import { LandingPage } from '@/features/landing/LandingPage'
import { RepositoriesPage } from '@/features/repositories/RepositoriesPage'
import { RepositoryDetailPage } from '@/features/repositories/detail/RepositoryDetailPage'

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <LiveAuthProvider>
        <CursorGlobe />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<LoginPage register />} />

          <Route path="/app" element={<AppShell />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="workspaces" element={<LiveWorkspacesPage />} />
            <Route path="projects/:projectId/insights" element={<InsightsPage />} />
            <Route path="repositories" element={<RepositoriesPage />} />
            <Route path="repositories/connect" element={<PageStub title="Connect repository" />} />
            <Route path="repositories/:repoId" element={<RepositoryDetailPage />} />
            <Route path="environments" element={<EnvironmentsPage />} />
            <Route path="environments/:envId" element={<EnvironmentDetailPage />} />
            <Route path="assistant" element={<AssistantPage />} />
            <Route path="team" element={<PageStub title="Team members" />} />
            <Route path="billing" element={<PageStub title="Billing & usage" />} />
            <Route path="integrations" element={<PageStub title="Integrations" />} />
            <Route path="settings" element={<PageStub title="Settings" />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </LiveAuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
