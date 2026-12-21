import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Brand } from '@/components/domain/BrandMark'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { Button } from '@/components/ui/button'

const links = [
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#integrations', label: 'Integrations' },
  { href: '#faq', label: 'FAQ' },
]

export function Header() {
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-surface">
      <div className="container-page flex h-[76px] items-center justify-between gap-4">
        <a href="#top" aria-label="DevSync AI home" className="shrink-0">
          <Brand />
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-10 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-[15px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild variant="link" size="sm" className="hidden sm:inline-flex">
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link to="/app/dashboard">Get started</Link>
          </Button>
          <button type="button" className="inline-flex size-10 items-center justify-center rounded-control border border-border text-foreground md:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
      {open && <nav aria-label="Mobile primary" className="container-page grid gap-1 border-t border-border py-3 md:hidden">
        {links.map((link) => <a key={link.href} href={link.href} onClick={() => setOpen(false)} className="rounded-control px-3 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-muted">{link.label}</a>)}
        <Link to="/login" onClick={() => setOpen(false)} className="rounded-control px-3 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-muted">Sign in</Link>
        <Link to="/app/dashboard" onClick={() => setOpen(false)} className="mt-2 rounded-control bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground">Get started</Link>
      </nav>}
    </header>
  )
}
