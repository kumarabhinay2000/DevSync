import { ArrowUpRight, FolderGit2 } from 'lucide-react'
import { Link } from 'react-router'
import { Reveal } from '@/components/domain/Reveal'

export function FinalCta() {
  return (
    <section id="get-started" aria-labelledby="cta-title" className="scroll-mt-20 pb-24">
      <Reveal className="container-page">
        <div className="flex flex-col items-start justify-between gap-8 rounded-[28px] border border-ink-border bg-ink px-8 py-14 text-white md:flex-row md:items-center md:px-16">
          <div className="max-w-2xl">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.16em] text-mint">Your next step</p>
            <h2 id="cta-title" className="text-[32px] font-bold leading-[1.15] tracking-[-0.015em] md:text-[40px]">
              Your codebase, clearly understood.
            </h2>
            <p className="mt-4 text-lg text-ink-muted">
              Explore your repository, get answers grounded in your code, and review changes with
              confidence.
            </p>
          </div>
          <Link to="/app/dashboard" className="inline-flex h-12 shrink-0 items-center gap-2 rounded-control bg-mint px-6 text-base font-semibold text-ink transition-colors hover:bg-mint/80">
            <FolderGit2 className="size-4" aria-hidden /> Get started <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </Reveal>
    </section>
  )
}
