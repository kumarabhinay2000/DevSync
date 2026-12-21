import { ArrowRight, Check, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from 'react-oidc-context'
import { Link } from 'react-router'
import { Brand } from '@/components/domain/BrandMark'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { googleIdpAlias, googleLoginConfigured, googleSignInArgs, liveAuthConfigured } from './authConfig'

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.75 2.98-4.33 2.98-7.35Z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.24-2.5c-.9.6-2.05.97-3.38.97-2.6 0-4.8-1.75-5.59-4.1H3.07v2.57A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.41 13.95a6 6 0 0 1 0-3.9V7.48H3.07a10 10 0 0 0 0 9.04l3.34-2.57Z" />
      <path fill="#EA4335" d="M12 5.95c1.47 0 2.79.51 3.83 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.48l3.34 2.57c.79-2.35 2.99-4.1 5.59-4.1Z" />
    </svg>
  )
}

function ConfiguredLogin({ register = false }: { register?: boolean }) {
  const auth = useAuth()
  const [error, setError] = useState<string | null>(null)

  const begin = async (google: boolean) => {
    setError(null)
    try {
      await auth.signinRedirect(register ? { prompt: 'create' } : google ? googleSignInArgs(googleIdpAlias!) : undefined)
    } catch {
      setError('Sign-in could not start. Check that the identity provider is available and try again.')
    }
  }

  if (auth.isLoading) return <p role="status" className="text-obs-muted">Checking your session…</p>
  if (auth.isAuthenticated) return (
    <div className="space-y-5">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-success-bg text-success"><Check className="size-7" aria-hidden /></div>
      <h2 className="text-2xl font-bold tracking-tight">You are signed in</h2>
      <p className="text-obs-muted">Continue to your workspaces and projects.</p>
      <Link to="/app/workspaces" className="inline-flex h-12 items-center gap-2 rounded-control bg-cobalt px-5 font-semibold text-cobalt-foreground hover:bg-cobalt-hover">Open workspaces <ArrowRight className="size-4" aria-hidden /></Link>
    </div>
  )

  return (
    <div className="space-y-4">
      {auth.error && <p role="alert" className="rounded-control bg-danger-bg p-3 text-sm text-danger">Sign-in failed. Please try again.</p>}
      {error && <p role="alert" className="rounded-control bg-danger-bg p-3 text-sm text-danger">{error}</p>}
      {!register && <><button type="button" disabled={!googleLoginConfigured} onClick={() => void begin(true)} className="flex h-12 w-full items-center justify-center gap-3 rounded-control border border-obs-border bg-surface px-4 font-semibold transition-colors hover:border-cobalt hover:bg-obs-selected disabled:cursor-not-allowed disabled:opacity-50">
        <GoogleMark /> Continue with Google
      </button>
      {!googleLoginConfigured && <p className="text-sm text-obs-muted">Google sign-in needs a configured Google identity provider.</p>}</>}
      <button type="button" onClick={() => void begin(false)} className="flex h-12 w-full items-center justify-center gap-2 rounded-control bg-cobalt px-4 font-semibold text-cobalt-foreground transition-colors hover:bg-cobalt-hover">{register ? 'Create account' : 'Continue with organization sign-in'} <ArrowRight className="size-4" aria-hidden /></button>
      <p className="pt-2 text-xs leading-5 text-obs-muted">{register ? 'Registration opens through your identity provider when self-registration is enabled.' : 'Sign-in uses your organization’s identity provider. Your project access remains controlled by workspace permissions.'}</p>
    </div>
  )
}

export function LoginPage({ register = false }: { register?: boolean }) {
  return (
    <div className="min-h-screen bg-ivory text-obs-text">
      <header className="mx-auto flex h-[76px] max-w-[1280px] items-center justify-between px-5 sm:px-8">
        <Link to="/" aria-label="Baseline home"><Brand /></Link>
        <div className="flex items-center gap-3"><ThemeToggle /><Link to="/app/dashboard" className="hidden text-sm font-semibold text-obs-muted hover:text-cobalt sm:inline">Explore demo</Link></div>
      </header>
      <main className="mx-auto grid max-w-[1280px] gap-8 px-5 pb-16 pt-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,.9fr)] lg:pt-16">
        <section className="rounded-[28px] border border-obs-border bg-surface p-7 shadow-soft sm:p-10 lg:p-12">
          <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-obs-selected text-cobalt"><LockKeyhole className="size-7" aria-hidden /></span>
          <p className="mt-8 text-xs font-bold uppercase tracking-[0.15em] text-cobalt">Secure access</p>
          <h1 className="mt-3 max-w-xl text-[clamp(2.5rem,5vw,4rem)] font-bold leading-[1.06] tracking-[-0.045em]">{register ? 'Create your account.' : 'Welcome back to your code.'}</h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-obs-muted">{register ? 'Register through your identity provider to get started with Baseline.' : 'Sign in to open your real workspaces, projects and source insights.'}</p>
          <div className="mt-9 max-w-md">
            {liveAuthConfigured ? <ConfiguredLogin register={register} /> : <div className="space-y-5"><p role="status" className="rounded-xl border border-warning/30 bg-warning-bg p-4 text-sm text-warning">{register ? 'Registration needs an identity provider and self-registration enabled for this environment.' : 'Google sign-in is ready to connect, but this environment still needs its identity provider settings.'}</p>{!register && <button type="button" disabled className="flex h-12 w-full items-center justify-center gap-3 rounded-control border border-obs-border bg-surface font-semibold opacity-50"><GoogleMark /> Continue with Google</button>}<Link to="/app/dashboard" className="inline-flex h-12 items-center gap-2 rounded-control bg-cobalt px-5 font-semibold text-cobalt-foreground hover:bg-cobalt-hover">Explore sample dashboard <ArrowRight className="size-4" aria-hidden /></Link></div>}
            <p className="mt-6 text-sm text-obs-muted">{register ? 'Already have an account?' : 'New to Baseline?'} <Link className="font-semibold text-cobalt hover:underline" to={register ? '/login' : '/register'}>{register ? 'Login' : 'Register'}</Link></p>
          </div>
        </section>
        <aside className="flex flex-col justify-between rounded-[28px] border border-ink-border bg-ink p-8 text-white sm:p-10 lg:p-12">
          <div><ShieldCheck className="size-9 text-mint" strokeWidth={1.6} aria-hidden /><p className="mt-12 text-xs font-bold uppercase tracking-[0.15em] text-mint">Identity → access → evidence</p><h2 className="mt-4 max-w-md text-[clamp(2rem,3vw,3rem)] font-bold leading-tight tracking-[-0.04em]">One account. Scoped access.</h2><p className="mt-5 max-w-md leading-7 text-ink-muted">Your sign-in identifies you. Baseline then checks workspace membership before showing private code and insights.</p></div>
          <div className="mt-14 space-y-3 border-t border-ink-border pt-6 text-sm text-ink-muted"><p className="flex items-center gap-3"><Check className="size-4 text-mint" aria-hidden /> Google identity through your provider</p><p className="flex items-center gap-3"><Check className="size-4 text-mint" aria-hidden /> Backend-validated access token</p><p className="flex items-center gap-3"><Check className="size-4 text-mint" aria-hidden /> Project-scoped permissions</p></div>
        </aside>
      </main>
    </div>
  )
}
