import { AlertTriangle, RefreshCcw } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/** Catches render-time crashes anywhere below it so one broken page can't take down the whole app shell. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <section className="mx-auto flex max-w-xl flex-col items-center gap-5 rounded-[28px] border border-obs-border bg-surface p-10 text-center shadow-soft">
        <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-obs-selected text-rose-600">
          <AlertTriangle className="size-7" aria-hidden />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.03em]">Something went wrong</h1>
          <p className="mt-2 max-w-sm text-sm leading-6 text-obs-muted">
            This part of the page hit an unexpected error. Your other tabs and data are unaffected.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex h-11 items-center gap-2 rounded-control bg-cobalt px-5 text-sm font-semibold text-cobalt-foreground hover:bg-cobalt-hover"
        >
          <RefreshCcw className="size-4" aria-hidden /> Reload page
        </button>
      </section>
    )
  }
}
