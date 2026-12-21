import { ArrowRight, Construction, FolderGit2 } from 'lucide-react'
import { Link } from 'react-router'

/** Destination reserved in the sidebar; the page itself is designed in a later step. */
export function PageStub({ title }: { title: string }) {
  return (
    <section className="mx-auto max-w-5xl overflow-hidden rounded-[28px] border border-obs-border bg-surface shadow-soft">
      <div className="grid gap-10 p-7 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(260px,.7fr)] lg:p-14">
        <div>
          <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-obs-selected text-cobalt"><Construction className="size-7" aria-hidden /></span>
          <p className="mt-8 text-xs font-bold uppercase tracking-[0.15em] text-cobalt">Workspace area</p>
          <h1 className="mt-3 text-[clamp(2.5rem,5vw,4rem)] font-bold leading-[1.05] tracking-[-0.045em]">{title}</h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-obs-muted">This area is being prepared. Explore the sample repositories and source-linked answers while it is in progress.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/app/repositories" className="inline-flex h-11 items-center gap-2 rounded-control bg-cobalt px-5 text-sm font-semibold text-cobalt-foreground hover:bg-cobalt-hover"><FolderGit2 className="size-4" aria-hidden /> Explore repositories</Link>
            <Link to="/app/dashboard" className="inline-flex h-11 items-center gap-2 rounded-control border border-obs-border px-5 text-sm font-semibold hover:bg-obs-selected">Dashboard <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
        </div>
        <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-obs-border bg-ivory p-7">
          <div className="w-full max-w-[260px] rounded-2xl border border-obs-border bg-surface p-5 shadow-soft" aria-hidden>
            <div className="flex items-center gap-2 border-b border-obs-border pb-4"><span className="size-2 rounded-full bg-cobalt" /><span className="size-2 rounded-full bg-mint" /><span className="size-2 rounded-full bg-obs-border" /></div>
            <div className="mt-6 h-3 w-2/3 rounded-full bg-obs-selected" /><div className="mt-3 h-2 w-full rounded-full bg-surface-muted" /><div className="mt-2 h-2 w-4/5 rounded-full bg-surface-muted" />
            <div className="mt-6 flex items-center gap-2 rounded-lg border border-dashed border-obs-border px-3 py-4 text-xs font-semibold text-obs-muted"><Construction className="size-4" /> Coming soon</div>
          </div>
        </div>
      </div>
    </section>
  )
}
