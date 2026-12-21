import { AlertCircle, ArrowLeft, ArrowRight, BookOpen, Braces, Bug, CheckCircle2, CircleHelp,
  ClipboardList, Code2, FileCode2, FileDiff, FileQuestion, GitCompareArrows, Layers3,
  LoaderCircle, Network, NotebookPen, ShieldCheck, Upload, Users, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { useAuth } from 'react-oidc-context'
import { Link, useParams } from 'react-router'
import { api, type Me, type Project } from '@/lib/api'
import { liveAuthConfigured } from '@/features/app/authConfig'

type ToolId = 'impact' | 'issue' | 'apiFlow' | 'dependencies' | 'compare' | 'freshness' | 'tests' | 'owners' | 'ci' | 'notes'
type Evidence = { revision: string; path: string; startLine: number; endLine: number; excerpt: string }
type Item = { label: string; detail: string; evidence: Evidence | null }
type InsightResult = { feature: string; title: string; summary: string; items: Item[]; limitation: string }
type Freshness = { current: boolean; status: string; checkedRevision: string; latestRevision: string; latestEvidence: Evidence | null }
type Snapshot = { revision: string; createdAt: string; fileCount: number }
type Note = { id: string; authorId: string; body: string; sourceRevision: string | null; sourcePath: string | null; sourceLine: number | null; createdAt: string; citationStatus: string | null }

const tools: { id: ToolId; name: string; hint: string; icon: LucideIcon }[] = [
  { id: 'impact', name: 'Change impact', hint: 'Find source references to a file', icon: Network },
  { id: 'issue', name: 'Issue to code', hint: 'Locate likely investigation files', icon: Bug },
  { id: 'apiFlow', name: 'API flow', hint: 'Trace a route and direct calls', icon: Braces },
  { id: 'dependencies', name: 'Cross-project links', hint: 'Find references in accessible projects', icon: Layers3 },
  { id: 'compare', name: 'Revision compare', hint: 'See changed source files', icon: GitCompareArrows },
  { id: 'freshness', name: 'Citation freshness', hint: 'Check if cited lines changed', icon: FileQuestion },
  { id: 'tests', name: 'Related tests', hint: 'Find possible test files', icon: ClipboardList },
  { id: 'owners', name: 'Code owners', hint: 'Read matching CODEOWNERS rules', icon: Users },
  { id: 'ci', name: 'CI failure explainer', hint: 'Classify a log and link source', icon: FileCode2 },
  { id: 'notes', name: 'Investigation notes', hint: 'Share findings with project members', icon: NotebookPen },
]

function EvidenceRow({ evidence }: { evidence: Evidence }) {
  return <div className="mt-2 rounded-lg border border-obs-border bg-ivory px-3 py-2">
    <p className="break-all font-mono text-xs font-semibold text-cobalt">{evidence.path}:{evidence.startLine} · {evidence.revision}</p>
    <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-xs text-obs-muted">{evidence.excerpt || '(blank line)'}</pre>
  </div>
}

function ResultView({ result }: { result: InsightResult }) {
  return <section aria-live="polite" className="mt-6 rounded-2xl border border-obs-border bg-surface p-6 shadow-soft">
    <h3 className="text-xl font-bold">{result.title}</h3>
    <p className="mt-1 text-obs-muted">{result.summary}</p>
    {result.items.length ? <ol className="mt-5 space-y-3">{result.items.map((item, index) =>
      <li key={`${item.label}-${index}`} className="rounded-xl border border-obs-border p-4">
        <div className="flex items-start gap-3"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-obs-selected text-xs font-bold text-cobalt">{index + 1}</span>
          <div className="min-w-0 flex-1"><p className="break-all font-semibold">{item.label}</p><p className="text-sm text-obs-muted">{item.detail}</p>{item.evidence && <EvidenceRow evidence={item.evidence} />}</div></div>
      </li>)}</ol> : <p className="mt-5 rounded-xl bg-ivory p-5 text-obs-muted">No matching evidence in this source snapshot.</p>}
    <p className="mt-5 flex items-start gap-2 text-sm text-obs-muted"><CircleHelp className="mt-0.5 size-4 shrink-0" />{result.limitation}</p>
  </section>
}

function InsightsContent() {
  const auth = useAuth()
  const { projectId = '' } = useParams()
  const token = auth.user?.access_token
  const [project, setProject] = useState<Project | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const [revision, setRevision] = useState('')
  const [fromRevision, setFromRevision] = useState('')
  const [paths, setPaths] = useState<string[]>([])
  const [path, setPath] = useState('')
  const [citationPaths, setCitationPaths] = useState<string[]>([])
  const [citationPath, setCitationPath] = useState('')
  const [tool, setTool] = useState<ToolId>('impact')
  const [issueText, setIssueText] = useState('')
  const [route, setRoute] = useState('')
  const [ciLog, setCiLog] = useState('')
  const [startLine, setStartLine] = useState(1)
  const [endLine, setEndLine] = useState(1)
  const [noteBody, setNoteBody] = useState('')
  const [noteLine, setNoteLine] = useState('')
  const [notes, setNotes] = useState<Note[]>([])
  const [uploadRevision, setUploadRevision] = useState('')
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [result, setResult] = useState<InsightResult | null>(null)
  const [freshness, setFreshness] = useState<Freshness | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const base = `/projects/${projectId}`
  const currentTool = tools.find((entry) => entry.id === tool) ?? tools[0]

  useEffect(() => {
    if (!token || !projectId) return
    const controller = new AbortController()
    Promise.all([
      api<Me>('/me', token, { signal: controller.signal }),
      api<Project>(base, token, { signal: controller.signal }),
      api<Snapshot[]>(`${base}/source-snapshots`, token, { signal: controller.signal }),
    ]).then(([identity, p, s]) => {
      setMe(identity); setProject(p); setSnapshots(s); setRevision(s[0]?.revision ?? ''); setFromRevision(s[1]?.revision ?? s[0]?.revision ?? '')
      setLoading(false)
    }).catch((cause: unknown) => { if (!controller.signal.aborted) { setError(cause instanceof Error ? cause.message : 'Unable to load project'); setLoading(false) } })
    return () => controller.abort()
  }, [token, projectId, base])

  useEffect(() => {
    if (!token || !revision) return
    const controller = new AbortController()
    api<string[]>(`${base}/source-snapshots/files?revision=${encodeURIComponent(revision)}`, token, { signal: controller.signal })
      .then((items) => { setPaths(items); setPath((selected) => items.includes(selected) ? selected : items[0] ?? '') })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load source paths') })
    return () => controller.abort()
  }, [token, revision, base])

  useEffect(() => {
    if (tool !== 'notes' || !token) return
    const controller = new AbortController()
    api<Note[]>(`${base}/insights/notes`, token, { signal: controller.signal }).then(setNotes)
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load notes') })
    return () => controller.abort()
  }, [tool, token, base])

  useEffect(() => {
    if (tool !== 'freshness' || !token || !fromRevision) return
    const controller = new AbortController()
    api<string[]>(`${base}/source-snapshots/files?revision=${encodeURIComponent(fromRevision)}`, token,
      { signal: controller.signal })
      .then((items) => { setCitationPaths(items); setCitationPath((selected) => items.includes(selected) ? selected : items[0] ?? '') })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load citation paths') })
    return () => controller.abort()
  }, [tool, token, fromRevision, base])

  function chooseFiles(event: ChangeEvent<HTMLInputElement>) {
    setUploadFiles(Array.from(event.target.files ?? []))
  }

  async function upload(event: FormEvent) {
    event.preventDefault()
    if (!token || !uploadFiles.length || busy) return
    setBusy(true); setError(null)
    try {
      if (uploadFiles.length > 100) throw new Error('Choose at most 100 files.')
      const files = await Promise.all(uploadFiles.map(async (file) => {
        const relative = file.webkitRelativePath || file.name
        const sourcePath = file.webkitRelativePath ? relative.split('/').slice(1).join('/') : relative
        if (!sourcePath || file.size > 64 * 1024) throw new Error(`${file.name} is too large or has no relative path.`)
        return { path: sourcePath, content: await file.text() }
      }))
      if (new TextEncoder().encode(JSON.stringify(files)).length > 240 * 1024) throw new Error('Selected source exceeds the 240 KiB snapshot limit.')
      const saved = await api<Snapshot>(`${base}/source-snapshots`, token, {
        method: 'POST', body: JSON.stringify({ revision: uploadRevision.trim(), files }),
      })
      const all = await api<Snapshot[]>(`${base}/source-snapshots`, token)
      setSnapshots(all); setPaths([]); setPath(''); setRevision(saved.revision); setFromRevision(all.find((entry) => entry.revision !== saved.revision)?.revision ?? saved.revision)
      if (tool === 'notes') setNotes(await api<Note[]>(`${base}/insights/notes`, token))
      setUploadFiles([]); setUploadRevision(''); setResult(null); setFreshness(null)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to upload source') }
    finally { setBusy(false) }
  }

  async function run() {
    if (!token || !revision || busy) return
    setBusy(true); setError(null); setResult(null); setFreshness(null)
    const query = (values: Record<string, string>) => new URLSearchParams(values).toString()
    const rev = { revision }
    try {
      if (tool === 'freshness') {
        if (!citationPath) throw new Error('Select a cited source file.')
        setFreshness(await api<Freshness>(`${base}/insights/freshness?${query({ revision: fromRevision, path: citationPath, startLine: String(startLine), endLine: String(endLine) })}`, token))
      } else {
        let url = `${base}/insights/`
        let init: RequestInit = {}
        switch (tool) {
          case 'impact': url += `impact?${query({ ...rev, path })}`; break
          case 'issue': url += `issue?${query(rev)}`; init = { method: 'POST', body: JSON.stringify({ text: issueText }) }; break
          case 'apiFlow': url += `api-flow?${query({ ...rev, route })}`; break
          case 'dependencies': url += 'dependencies'; break
          case 'compare': url += `compare?${query({ from: fromRevision, to: revision })}`; break
          case 'tests': url += `tests?${query({ ...rev, path })}`; break
          case 'owners': url += `owners?${query({ ...rev, path })}`; break
          case 'ci': url += `ci?${query(rev)}`; init = { method: 'POST', body: JSON.stringify({ text: ciLog }) }; break
          default: return
        }
        setResult(await api<InsightResult>(url, token, init))
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to run insight') }
    finally { setBusy(false) }
  }

  async function addNote(event: FormEvent) {
    event.preventDefault()
    if (!token || !noteBody.trim() || busy) return
    setBusy(true); setError(null)
    try {
      const source = noteLine.trim() ? { sourceRevision: revision, sourcePath: path, sourceLine: Number(noteLine) } : {}
      const note = await api<Note>(`${base}/insights/notes`, token, { method: 'POST', body: JSON.stringify({ body: noteBody.trim(), ...source }) })
      setNotes((current) => [note, ...current]); setNoteBody(''); setNoteLine('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save note') }
    finally { setBusy(false) }
  }

  async function removeNote(id: string) {
    if (!token || busy) return
    setBusy(true); setError(null)
    try { await api<void>(`${base}/insights/notes/${id}`, token, { method: 'DELETE' }); setNotes((current) => current.filter((note) => note.id !== id)) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete note') }
    finally { setBusy(false) }
  }

  if (auth.isLoading) return <p role="status">Checking sign in…</p>
  if (auth.error) return <p role="alert">Sign in failed: {auth.error.message}</p>
  if (!auth.isAuthenticated) return <section className="mx-auto max-w-xl rounded-2xl border border-obs-border bg-surface p-8"><h1 className="text-2xl font-bold">Sign in to inspect source</h1><p className="mt-2 text-obs-muted">Insights use only projects you can access.</p><button onClick={() => void auth.signinRedirect()} className="mt-5 rounded-control bg-cobalt px-5 py-3 font-semibold text-white">Sign in</button></section>
  if (loading) return <p role="status">Loading project insights…</p>
  if (!project) return <p role="alert">{error ?? 'Project unavailable.'}</p>

  return <div className="mx-auto max-w-[1480px]">
    <Link to="/app/workspaces" className="inline-flex items-center gap-1 text-sm font-semibold text-cobalt hover:underline"><ArrowLeft className="size-4" /> Live workspaces</Link>
    <div className="mt-4 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-cobalt">Source insights · live project</p><h1 className="mt-2 text-4xl font-bold tracking-tight">{project.name}</h1><p className="mt-2 text-obs-muted">Explore source evidence from uploaded, revision-labelled snapshots.</p></div><span className="inline-flex items-center gap-2 rounded-full bg-success-bg px-4 py-2 text-sm font-semibold text-success"><ShieldCheck className="size-4" /> Project access checked</span></div>
    {error && <p role="alert" className="mt-5 flex items-start gap-2 rounded-xl bg-warning-bg p-4 text-warning"><AlertCircle className="mt-0.5 size-5 shrink-0" />{error}</p>}

    <section aria-label="Source snapshots" className="mt-7 rounded-2xl border border-obs-border bg-surface p-6 shadow-soft">
      <div className="flex flex-wrap items-end justify-between gap-5"><div><h2 className="text-xl font-bold">Source snapshots</h2><p className="mt-1 text-sm text-obs-muted">Upload source files for a revision. Revision labels are supplied by you and are not verified against GitHub.</p></div><span className="rounded-full bg-ivory px-3 py-1 text-sm font-medium">{snapshots.length} revisions</span></div>
      <form onSubmit={(event) => void upload(event)} className="mt-5 grid gap-4 border-t border-obs-border pt-5 lg:grid-cols-[220px_1fr_auto] lg:items-end">
        <label><span className="mb-1 block text-sm font-semibold">Revision hash</span><input required pattern="[a-fA-F0-9]{7,64}" value={uploadRevision} onChange={(event) => setUploadRevision(event.target.value)} placeholder="e.g. a3f82c1" className="h-11 w-full rounded-control border border-obs-border px-3 font-mono" /></label>
        <div className="flex flex-wrap gap-3"><label className="flex-1 text-sm font-semibold">Choose files<input type="file" multiple onChange={chooseFiles} className="mt-1 block w-full text-sm font-normal" /></label><label className="flex-1 text-sm font-semibold">Or choose folder<input type="file" multiple ref={(element) => { if (element) element.setAttribute('webkitdirectory', '') }} onChange={chooseFiles} className="mt-1 block w-full text-sm font-normal" /></label></div>
        <button disabled={busy || !uploadFiles.length || !uploadRevision.trim()} className="inline-flex h-11 items-center justify-center gap-2 rounded-control bg-cobalt px-5 font-semibold text-white disabled:opacity-50"><Upload className="size-4" />{busy ? 'Working…' : `Upload ${uploadFiles.length || ''} files`}</button>
      </form>
      <p className="mt-2 text-xs text-obs-muted">Up to 100 text files, 64 KiB each, 240 KiB total. Avoid secrets and generated files.</p>
    </section>

    {snapshots.length === 0 ? <section className="mt-6 rounded-2xl border border-dashed border-obs-border bg-surface p-8 text-center"><BookOpen className="mx-auto size-9 text-cobalt" /><h2 className="mt-3 text-xl font-bold">Add a source snapshot to begin</h2><p className="mt-1 text-obs-muted">The ten insight tools will use its actual files and show evidence with each result.</p></section> : <>
      <div className="mt-6 grid gap-5 rounded-2xl border border-obs-border bg-surface p-5 sm:grid-cols-2"><label className="text-sm font-semibold">Selected revision<select value={revision} onChange={(event) => { setPaths([]); setPath(''); setRevision(event.target.value); setResult(null); setFreshness(null) }} className="mt-1 block h-11 w-full rounded-control border border-obs-border bg-surface px-3 font-mono font-normal">{snapshots.map((snapshot) => <option key={snapshot.revision} value={snapshot.revision}>{snapshot.revision} · {snapshot.fileCount} files</option>)}</select></label><label className="text-sm font-semibold">Selected source file<select value={path} onChange={(event) => { setPath(event.target.value); setResult(null); setFreshness(null) }} className="mt-1 block h-11 w-full rounded-control border border-obs-border bg-surface px-3 font-mono font-normal">{paths.map((sourcePath) => <option key={sourcePath} value={sourcePath}>{sourcePath}</option>)}</select></label></div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <nav aria-label="Insight tools" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">{tools.map((entry) => <button key={entry.id} type="button" aria-current={tool === entry.id ? 'page' : undefined} onClick={() => { setTool(entry.id); setResult(null); setFreshness(null); setError(null) }} className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${tool === entry.id ? 'border-cobalt bg-obs-selected' : 'border-obs-border bg-surface hover:bg-ivory'}`}><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface text-cobalt"><entry.icon className="size-5" /></span><span><span className="block text-sm font-bold">{entry.name}</span><span className="block text-xs text-obs-muted">{entry.hint}</span></span></button>)}</nav>
        <div className="min-w-0"><section className="rounded-2xl bg-ink p-6 text-white"><div className="flex items-start gap-4"><span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-mint text-ink"><currentTool.icon className="size-6" /></span><div><p className="text-xs font-semibold uppercase tracking-wider text-mint">Tool {tools.findIndex((entry) => entry.id === tool) + 1} of 10</p><h2 className="mt-1 text-2xl font-bold">{currentTool.name}</h2><p className="mt-1 text-sm text-ink-muted">{currentTool.hint}</p></div></div>
          {tool === 'notes' ? <form onSubmit={(event) => void addNote(event)} className="mt-6 space-y-3"><label className="block text-sm font-semibold">Your finding<textarea required maxLength={2000} rows={3} value={noteBody} onChange={(event) => setNoteBody(event.target.value)} placeholder="What did you find?" className="mt-1 block w-full rounded-control bg-surface p-3 text-obs-text" /></label><label className="block text-sm font-semibold">Optional citation line in selected file<input type="number" min="1" value={noteLine} onChange={(event) => setNoteLine(event.target.value)} placeholder="Leave blank for no citation" className="mt-1 block h-11 w-full rounded-control bg-surface px-3 text-obs-text" /></label><button disabled={busy || !noteBody.trim()} className="inline-flex h-11 items-center gap-2 rounded-control bg-cobalt px-5 font-semibold disabled:opacity-50"><NotebookPen className="size-4" />Save note</button></form> : <div className="mt-6 space-y-4">
            {(tool === 'issue' || tool === 'ci') && <label className="block text-sm font-semibold">{tool === 'issue' ? 'Describe the issue' : 'Paste a CI failure log'}<textarea rows={5} maxLength={tool === 'issue' ? 4000 : 10000} value={tool === 'issue' ? issueText : ciLog} onChange={(event) => tool === 'issue' ? setIssueText(event.target.value) : setCiLog(event.target.value)} placeholder={tool === 'issue' ? 'e.g. Project access fails after sign in' : 'Paste the error lines with source filenames…'} className="mt-1 block w-full rounded-control bg-surface p-3 font-mono text-sm text-obs-text" /></label>}
            {tool === 'apiFlow' && <label className="block text-sm font-semibold">API route<input value={route} onChange={(event) => setRoute(event.target.value)} placeholder="e.g. /api/projects" className="mt-1 block h-11 w-full rounded-control bg-surface px-3 font-mono text-obs-text" /></label>}
            {(tool === 'compare' || tool === 'freshness') && <label className="block text-sm font-semibold">{tool === 'compare' ? 'Compare from revision' : 'Citation revision'}<select value={fromRevision} onChange={(event) => { setFromRevision(event.target.value); setCitationPaths([]); setCitationPath('') }} className="mt-1 block h-11 w-full rounded-control bg-surface px-3 font-mono text-obs-text">{snapshots.map((snapshot) => <option key={snapshot.revision} value={snapshot.revision}>{snapshot.revision}</option>)}</select></label>}
            {tool === 'freshness' && <label className="block text-sm font-semibold">Cited file<select value={citationPath} onChange={(event) => setCitationPath(event.target.value)} className="mt-1 block h-11 w-full rounded-control bg-surface px-3 font-mono text-obs-text">{citationPaths.map((sourcePath) => <option key={sourcePath} value={sourcePath}>{sourcePath}</option>)}</select></label>}
            {tool === 'freshness' && <div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">Start line<input type="number" min="1" value={startLine} onChange={(event) => setStartLine(Number(event.target.value))} className="mt-1 block h-11 w-full rounded-control bg-surface px-3 text-obs-text" /></label><label className="text-sm font-semibold">End line<input type="number" min="1" value={endLine} onChange={(event) => setEndLine(Number(event.target.value))} className="mt-1 block h-11 w-full rounded-control bg-surface px-3 text-obs-text" /></label></div>}
            <p className="flex items-start gap-2 text-xs text-ink-muted"><Code2 className="mt-0.5 size-4 shrink-0" />{tool === 'dependencies' ? 'Searches accessible projects in this workspace.' : tool === 'compare' ? `Compares source with selected revision ${revision}.` : tool === 'freshness' ? `Checks ${citationPath || 'the cited file'} from ${fromRevision} against the latest snapshot.` : `Uses ${path || 'the selected source'} at ${revision}.`}</p>
            <button type="button" onClick={() => void run()} disabled={busy || (tool === 'issue' && !issueText.trim()) || (tool === 'ci' && !ciLog.trim()) || (tool === 'apiFlow' && !route.trim()) || ((tool === 'compare' || tool === 'freshness') && !fromRevision)} className="inline-flex h-11 items-center gap-2 rounded-control bg-cobalt px-5 font-semibold text-white disabled:opacity-50">{busy ? <LoaderCircle className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}{busy ? 'Checking source…' : 'Find evidence'}</button>
          </div>}
        </section>
        {result && <ResultView result={result} />}
        {freshness && <section aria-live="polite" className={`mt-6 rounded-2xl border p-6 ${freshness.current ? 'border-success bg-success-bg' : 'border-warning bg-warning-bg'}`}><div className="flex items-center gap-3">{freshness.current ? <CheckCircle2 className="size-6 text-success" /> : <AlertCircle className="size-6 text-warning" />}<h3 className="text-xl font-bold">{freshness.current ? 'Citation lines unchanged' : `Citation ${freshness.status.toLowerCase()}`}</h3></div><p className="mt-2 text-sm">Checked {freshness.checkedRevision} against latest snapshot {freshness.latestRevision}.</p>{freshness.latestEvidence && <EvidenceRow evidence={freshness.latestEvidence} />}</section>}
        {tool === 'notes' && (
          <section className="mt-6 rounded-2xl border border-obs-border bg-surface p-6">
            <h3 className="text-xl font-bold">Shared notes</h3>
            {notes.length ? (
              <ul className="mt-4 space-y-3">
                {notes.map((note) => (
                  <li key={note.id} className="rounded-xl border border-obs-border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="whitespace-pre-wrap">{note.body}</p>
                      {me?.id === note.authorId && (
                        <button type="button" onClick={() => void removeNote(note.id)} className="shrink-0 text-sm font-semibold text-cobalt hover:underline">Delete mine</button>
                      )}
                    </div>
                    {note.sourcePath && <p className="mt-2 break-all font-mono text-xs text-obs-muted">{note.sourcePath}:{note.sourceLine} · {note.sourceRevision}</p>}
                    {note.citationStatus && note.citationStatus !== 'UNCHANGED' && (
                      <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-warning-bg px-2.5 py-1 text-xs font-semibold text-warning">
                        <AlertCircle className="size-3" /> Source {note.citationStatus.toLowerCase()}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-obs-muted">{new Date(note.createdAt).toLocaleString()}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-obs-muted">No shared findings yet.</p>}
          </section>
        )}
        </div>
      </div>
    </>}
    <p className="mt-8 flex items-start gap-2 text-sm text-obs-muted"><FileDiff className="mt-0.5 size-4 shrink-0" />Results are deterministic source matches with visible limitations. They do not run code, verify GitHub revisions, or diagnose a root cause automatically.</p>
  </div>
}

export function InsightsPage() {
  if (!liveAuthConfigured) return <section className="mx-auto max-w-2xl rounded-2xl border border-obs-border bg-surface p-8"><h1 className="text-2xl font-bold">Live insights need identity setup</h1><p className="mt-3 text-obs-muted">Set VITE_OIDC_AUTHORITY and VITE_OIDC_CLIENT_ID, then sign in to use source insights.</p><Link to="/app/workspaces" className="mt-5 inline-block font-semibold text-cobalt">Back to workspaces →</Link></section>
  return <InsightsContent />
}
