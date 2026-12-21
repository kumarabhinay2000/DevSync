import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { InsightsPage } from './InsightsPage'

vi.mock('@/features/app/authConfig', () => ({ liveAuthConfigured: true }))
vi.mock('react-oidc-context', () => ({
  useAuth: () => ({ isLoading: false, isAuthenticated: true, user: { access_token: 'test-token' } }),
}))

afterEach(() => vi.unstubAllGlobals())

it('loads a live source project and runs an evidence-backed insight', async () => {
  const fetchMock = vi.fn(async (url: string) => {
    let value: unknown
    if (url.endsWith('/me')) value = { id: 'user-1', displayName: 'Developer', memberships: [] }
    else if (url.endsWith('/projects/project-1')) value = { id: 'project-1', name: 'core-service', workspaceId: 'workspace-1', repositoryExternalId: 'snapshot:project-1', defaultBranch: 'uploaded' }
    else if (url.endsWith('/source-snapshots')) value = [{ revision: 'abcdef1', fileCount: 1, createdAt: '2026-11-15T00:00:00Z' }]
    else if (url.includes('/source-snapshots/files')) value = ['src/Service.java']
    else if (url.includes('/insights/impact')) value = { feature: 'impact', title: 'Change impact candidates', summary: '1 source file mentions Service.', limitation: 'Text references are candidates.', items: [{ label: 'src/Controller.java', detail: 'References Service.', evidence: { revision: 'abcdef1', path: 'src/Controller.java', startLine: 2, endLine: 2, excerpt: 'Service service;' } }] }
    else if (url.includes('/insights/notes')) value = [{ id: 'note-1', authorId: 'user-1', body: 'Check access path', sourceRevision: 'abcdef1', sourcePath: 'src/Service.java', sourceLine: 1, createdAt: '2026-11-15T00:00:00Z', citationStatus: 'MOVED' }]
    else throw new Error(`Unexpected request: ${url}`)
    return { ok: true, status: 200, json: async () => value }
  })
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()
  render(<MemoryRouter initialEntries={['/app/projects/project-1/insights']}><Routes>
    <Route path="/app/projects/:projectId/insights" element={<InsightsPage />} />
  </Routes></MemoryRouter>)

  expect(await screen.findByRole('heading', { name: 'core-service' })).toBeInTheDocument()
  expect(screen.getByRole('navigation', { name: 'Insight tools' }).querySelectorAll('button')).toHaveLength(10)
  await screen.findByRole('option', { name: 'src/Service.java' })
  await user.click(screen.getByRole('button', { name: 'Find evidence' }))
  expect(await screen.findByText('src/Controller.java:2 · abcdef1')).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/insights/impact?'), expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-token' }) }))
  await user.click(screen.getByRole('button', { name: /Investigation notes/ }))
  expect(await screen.findByText('Source moved')).toBeInTheDocument()
})
