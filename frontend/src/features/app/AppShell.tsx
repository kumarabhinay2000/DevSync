import { Menu, UserRound, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { Sidebar } from './Sidebar'
import { BackendConnection } from './BackendConnection'

const titles: Record<string, string> = {
  dashboard: 'Dashboard',
  workspaces: 'Live workspaces',
  projects: 'Source insights',
  repositories: 'Repositories',
  environments: 'Environments',
  assistant: 'AI Assistant',
  team: 'Team members',
  billing: 'Billing & usage',
  integrations: 'Integrations',
  settings: 'Settings',
}

export function AppShell() {
  const [drawer, setDrawer] = useState(false)
  const { pathname } = useLocation()
  const [, , section = '', sub] = pathname.split('/')
  const page = titles[section] ?? 'Dashboard'
  const isSample = section !== 'workspaces' && section !== 'projects'

  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawer])

  return (
    <div className="min-h-screen bg-ivory text-obs-text">
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-control focus:bg-cobalt focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      {/* Permanent sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] lg:block">
        <Sidebar isSample={isSample} />
      </aside>

      {/* Drawer (tablet / mobile) */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button
            type="button"
            className="absolute inset-0 bg-ink/60"
            aria-label="Close navigation"
            onClick={() => setDrawer(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[260px] shadow-panel">
            <Sidebar isSample={isSample} onNavigate={() => setDrawer(false)} />
            <button
              type="button"
              onClick={() => setDrawer(false)}
              className="absolute right-3 top-4 flex size-9 items-center justify-center rounded-control text-ink-muted hover:text-white"
              aria-label="Close navigation"
              autoFocus
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
      )}

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center gap-4 border-b border-obs-border bg-surface px-5 sm:px-6 lg:px-9">
          <button
            type="button"
            className="flex size-10 items-center justify-center rounded-control border border-obs-border bg-surface-muted lg:hidden"
            aria-label="Open navigation"
            onClick={() => setDrawer(true)}
          >
            <Menu className="size-5" />
          </button>

          <nav aria-label="Breadcrumb" className="min-w-0 text-sm text-obs-muted">
            <span className="hidden sm:inline">Workspace <span aria-hidden>/</span>{' '}</span>
            {sub ? (
              <>
                <Link to={`/app/${section}`} className="hover:text-obs-text">
                  {page}
                </Link>{' '}
                <span aria-hidden>/</span>{' '}
                <span
                  className={section === 'environments' ? 'font-semibold text-obs-text' : 'font-mono font-semibold text-obs-text'}
                  aria-current="page"
                >
                  {sub === 'connect'
                    ? 'Connect repository'
                    : section === 'environments'
                      ? sub.charAt(0).toUpperCase() + sub.slice(1)
                      : sub}
                </span>
              </>
            ) : (
              <span className="font-semibold text-obs-text" aria-current="page">
                {page}
              </span>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            {isSample && <span className="hidden rounded-full border border-obs-border bg-surface-muted px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-obs-muted xl:inline">Sample workspace</span>}
            <BackendConnection />
            <ThemeToggle />
            <span className="flex size-10 items-center justify-center rounded-full border-2 border-mint/60 bg-ink text-sm font-bold text-mint" role="img" aria-label={isSample ? 'Sample account: Abhinay Kumar' : 'Your account'}>
              {isSample ? 'AK' : <UserRound className="size-5" aria-hidden />}
            </span>
          </div>
        </header>

        <main id="workspace-main" className="min-w-0 px-5 pb-20 pt-9 sm:px-6 lg:px-9 lg:pt-11">
          {/* Keyed by route so a crash on one page doesn't keep showing the error after navigating away. */}
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  )
}
