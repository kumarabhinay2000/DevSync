import { ArrowRight, Building2, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from 'react-oidc-context'
import { Link } from 'react-router'
import { api, type Me, type Project, type ProjectPage, type Workspace, type WorkspacePage } from '@/lib/api'
import { liveAuthConfigured } from './authConfig'

function WorkspaceContent() {
  const auth = useAuth()
  const token = auth.user?.access_token
  const [me, setMe] = useState<Me | null>(null)
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [projectState, setProjectState] = useState<{ workspaceId: string; items: Project[] } | null>(null)
  const [name, setName] = useState('')
  const [projectName, setProjectName] = useState('')
  const [busy, setBusy] = useState(false)
  const [projectBusy, setProjectBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const projects = projectState?.workspaceId === selectedId ? projectState.items : []
  const selectedRole = me?.memberships.find((membership) => membership.workspaceId === selectedId)?.role
  const canCreateProject = selectedRole === 'OWNER' || selectedRole === 'ADMIN'

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    Promise.all([
      api<Me>('/me', token, { signal: controller.signal }),
      api<WorkspacePage>('/workspaces', token, { signal: controller.signal }),
    ]).then(([identity, page]) => {
      setMe(identity)
      setWorkspaces(page.items)
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load workspace')
    })
    return () => controller.abort()
  }, [token])

  useEffect(() => {
    if (!token || !selectedId) return
    const controller = new AbortController()
    api<ProjectPage>(`/workspaces/${selectedId}/projects`, token, { signal: controller.signal })
      .then((page) => setProjectState({ workspaceId: selectedId, items: page.items }))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load projects')
      })
    return () => controller.abort()
  }, [token, selectedId])

  async function create(event: FormEvent) {
    event.preventDefault()
    if (!token || !name.trim() || busy) return
    setBusy(true)
    setError(null)
    try {
      const workspace = await api<Workspace>('/workspaces', token, {
        method: 'POST', body: JSON.stringify({ name: name.trim() }),
      })
      setWorkspaces((current) => [...current, workspace])
      setSelectedId(workspace.id)
      setName('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create workspace')
    } finally {
      setBusy(false)
    }
  }

  async function createProject(event: FormEvent) {
    event.preventDefault()
    if (!token || !selectedId || !projectName.trim() || projectBusy) return
    setProjectBusy(true)
    setError(null)
    try {
      const project = await api<Project>(`/workspaces/${selectedId}/projects/source-projects`, token, {
        method: 'POST', body: JSON.stringify({ name: projectName.trim() }),
      })
      setProjectState((current) => ({ workspaceId: selectedId,
        items: [...(current?.workspaceId === selectedId ? current.items : []), project] }))
      setProjectName('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create source project')
    } finally {
      setProjectBusy(false)
    }
  }

  if (auth.isLoading) return <p role="status" className="rounded-2xl border border-obs-border bg-surface p-8 text-obs-muted">Checking sign in…</p>
  if (auth.error) return <p role="alert" className="rounded-2xl border border-obs-border bg-surface p-8 text-danger">Sign in failed: {auth.error.message}</p>
  if (!auth.isAuthenticated) {
    return <section className="mx-auto max-w-2xl rounded-[28px] border border-obs-border bg-surface p-8 shadow-soft sm:p-10"><span className="flex size-14 items-center justify-center rounded-2xl bg-obs-selected text-cobalt"><LockKeyhole className="size-7" aria-hidden /></span><p className="mt-7 text-xs font-bold uppercase tracking-[0.14em] text-cobalt">Live workspace</p><h1 className="mt-3 text-3xl font-bold tracking-tight">Sign in to continue</h1><p className="mt-3 text-obs-muted">Your real workspaces and projects appear here after sign in.</p><Link to="/login" className="mt-7 inline-flex items-center rounded-control bg-cobalt px-5 py-3 font-semibold text-cobalt-foreground hover:bg-cobalt-hover">Choose sign-in method <ArrowRight className="ml-2 size-4" aria-hidden /></Link></section>
  }

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-cobalt"><Building2 className="size-4" aria-hidden /> Connected workspace</p><h1 className="mt-3 text-[clamp(2.25rem,5vw,3.5rem)] font-bold leading-tight tracking-[-0.04em]">Your workspaces</h1><p className="mt-2 text-obs-muted">{me ? `Signed in as ${me.displayName}` : 'Loading identity…'}</p></div>
        <button className="rounded-control border border-obs-border px-4 py-2" onClick={() => void auth.signoutRedirect()}>Sign out</button>
      </div>
      {error && <p role="alert" className="rounded-control bg-warning-bg p-4 text-warning">{error}</p>}
      <ul className="space-y-3" aria-label="Your workspaces">
        {workspaces.map((workspace) => <li key={workspace.id}><button onClick={() => setSelectedId(workspace.id)} aria-pressed={selectedId === workspace.id} className="w-full rounded-xl border border-obs-border bg-surface p-5 text-left hover:border-cobalt"><span className="font-semibold">{workspace.name}</span><span className="ml-3 font-mono text-xs text-obs-muted">{workspace.id}</span></button></li>)}
      </ul>
      {me && workspaces.length === 0 && <p className="rounded-xl border border-dashed border-obs-border p-6 text-obs-muted">No workspaces yet. Create one below.</p>}
      {selectedId && (
        <section aria-label="Workspace projects" className="rounded-xl border border-obs-border bg-surface p-5">
          <h2 className="text-xl font-bold">Accessible projects</h2>
          {projects.length ? (
            <ul className="mt-3 space-y-2">
              {projects.map((project) => (
                <li key={project.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-ivory p-3">
                  <span><span className="font-semibold">{project.name}</span><span className="ml-3 font-mono text-xs text-obs-muted">{project.defaultBranch}</span></span>
                  {project.repositoryExternalId.startsWith('snapshot:') && (
                    <Link to={`/app/projects/${project.id}/insights`} className="font-semibold text-cobalt hover:underline">Open source insights →</Link>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-obs-muted">No accessible projects in this workspace yet.</p>}
          {canCreateProject && (
            <>
              <form onSubmit={(event) => void createProject(event)} className="mt-5 flex flex-wrap gap-3 border-t border-obs-border pt-5">
                <label className="flex-1"><span className="mb-1 block text-sm font-semibold">New source project</span><input required maxLength={120} value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="e.g. payment-service" className="h-11 w-full rounded-control border border-obs-border bg-surface px-3" /></label>
                <button disabled={projectBusy || !projectName.trim()} className="self-end rounded-control bg-cobalt px-5 py-3 font-semibold text-white disabled:opacity-50">{projectBusy ? 'Creating…' : 'Create project'}</button>
              </form>
              <p className="mt-2 text-sm text-obs-muted">Upload source snapshots inside the project to use the ten insight tools.</p>
            </>
          )}
        </section>
      )}
      <form onSubmit={(event) => void create(event)} className="flex flex-wrap gap-3 rounded-2xl border border-obs-border bg-surface p-5">
        <label className="flex-1"><span className="mb-1 block text-sm font-semibold">Workspace name</span><input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="h-11 w-full rounded-control border border-obs-border bg-surface px-3" /></label>
        <button disabled={busy || !name.trim()} className="self-end rounded-control bg-cobalt px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Creating…' : 'Create workspace'}</button>
      </form>
    </section>
  )
}

export function LiveWorkspacesPage() {
  if (!liveAuthConfigured) {
    return <section className="mx-auto grid max-w-5xl gap-8 overflow-hidden rounded-[28px] border border-obs-border bg-surface p-7 shadow-soft sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(270px,.7fr)] lg:p-12">
      <div>
        <span className="flex size-14 items-center justify-center rounded-2xl bg-obs-selected text-cobalt"><ShieldCheck className="size-7" aria-hidden /></span>
        <p className="mt-8 text-xs font-bold uppercase tracking-[0.14em] text-cobalt">Live workspace</p>
        <h1 className="mt-3 text-[clamp(2.25rem,5vw,3.75rem)] font-bold leading-[1.08] tracking-[-0.045em]">Sign-in setup is pending.</h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-obs-muted">Live projects need your organization’s identity connection. You can explore the sample workspace now.</p>
        <Link to="/app/dashboard" className="mt-8 inline-flex h-12 items-center gap-2 rounded-control bg-cobalt px-5 text-sm font-semibold text-cobalt-foreground hover:bg-cobalt-hover">Explore sample dashboard <ArrowRight className="size-4" aria-hidden /></Link>
      </div>
      <div className="self-center rounded-2xl border border-obs-border bg-ivory p-6">
        <p className="text-xs font-bold uppercase tracking-[0.13em] text-obs-muted">For workspace admins</p>
        <h2 className="mt-4 text-lg font-bold">Connect identity to go live</h2>
        <p className="mt-2 text-sm leading-6 text-obs-muted">Configure an OIDC provider and restart the frontend to enable sign in.</p>
        <div className="mt-5 space-y-2 font-mono text-xs text-obs-text"><p className="rounded-lg border border-obs-border bg-surface px-3 py-2">VITE_OIDC_AUTHORITY</p><p className="rounded-lg border border-obs-border bg-surface px-3 py-2">VITE_OIDC_CLIENT_ID</p></div>
      </div>
    </section>
  }
  return <WorkspaceContent />
}
