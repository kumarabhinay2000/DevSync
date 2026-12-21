import { ArrowUpRight, CircleAlert, FolderGit2, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { ActivityTimeline } from './ActivityTimeline'
import { AiPreviewPanel } from './AiPreviewPanel'
import { RepositoryRows } from './RepositoryRows'
import { WorkflowPanel } from './WorkflowPanel'

function GitHubMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
      <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.34.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.59.23 2.76.11 3.05.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z" />
    </svg>
  )
}

const COLUMNS = 'xl:grid-cols-[minmax(0,59fr)_minmax(0,41fr)]'

export function DashboardPage() {
  return (
    <div className="mx-auto max-w-[1480px]">
      <section className="relative grid min-w-0 gap-8 overflow-hidden rounded-[28px] border border-obs-border bg-surface p-6 shadow-soft sm:p-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(270px,.6fr)] lg:gap-12 lg:p-10">
        <div className="relative z-10 min-w-0">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-cobalt">
            <span className="size-2 rounded-full bg-cobalt" aria-hidden />
            Workspace overview
          </p>
          <h1 className="mt-5 max-w-2xl text-[clamp(2.5rem,5vw,4.5rem)] font-bold leading-[1.04] tracking-[-0.055em]">
            Your code. <span className="text-cobalt">A clear next step.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[16px] leading-7 text-obs-muted">
            Choose a repository, ask a question, and follow the source behind every answer.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/app/repositories" className="inline-flex h-12 items-center gap-2 rounded-control bg-cobalt px-5 text-sm font-bold text-cobalt-foreground transition-colors hover:bg-cobalt-hover">
              <FolderGit2 className="size-4" aria-hidden /> Browse repositories
            </Link>
            <Link to="/app/workspaces" className="inline-flex h-12 items-center gap-2 rounded-control border border-obs-border bg-surface px-5 text-sm font-semibold transition-colors hover:bg-obs-selected">
              Open live workspaces <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          </div>
          <p className="mt-7 flex items-center gap-2 text-[13px] text-obs-muted">
            <GitHubMark /> Example GitHub workspace · 3 sample repositories
          </p>
        </div>
        <div className="relative z-10 self-center rounded-2xl border border-obs-border bg-ivory p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 border-b border-obs-border pb-4">
            <p className="text-xs font-bold uppercase tracking-[0.13em] text-obs-muted">Repository signals</p>
            <span className="text-xs text-obs-muted">Sample data</span>
          </div>
          <div className="space-y-4 pt-5 text-sm">
            <div className="flex items-center justify-between gap-3"><span className="font-mono font-semibold">api-service</span><span className="rounded-full bg-success-bg px-2.5 py-1 font-semibold text-success">Ready</span></div>
            <div className="flex items-center justify-between gap-3"><span className="font-mono font-semibold">web-client</span><span className="rounded-full bg-obs-selected px-2.5 py-1 font-semibold text-cobalt">Indexing</span></div>
            <div className="flex items-center justify-between gap-3"><span className="font-mono font-semibold">ai-service</span><span className="rounded-full bg-danger-bg px-2.5 py-1 font-semibold text-danger">Needs attention</span></div>
          </div>
          <Link to="/app/repositories/ai-service" className="mt-6 flex items-center gap-2 border-t border-obs-border pt-4 text-sm font-semibold text-cobalt hover:underline">
            <CircleAlert className="size-4" aria-hidden /> Review failed reindex <ArrowUpRight className="ml-auto size-4" aria-hidden />
          </Link>
        </div>
      </section>

      <div className={`mt-7 grid min-w-0 items-stretch gap-6 ${COLUMNS}`}>
        <WorkflowPanel />
        <AiPreviewPanel />
      </div>

      <div className={`mt-6 grid min-w-0 items-stretch gap-6 ${COLUMNS}`}>
        <RepositoryRows />
        <ActivityTimeline />
      </div>

      <p className="mt-8 flex items-center gap-2 text-[13px] text-obs-muted">
        <ShieldCheck className="size-4" aria-hidden />
        Only repositories you have access to are shown.
      </p>
    </div>
  )
}
