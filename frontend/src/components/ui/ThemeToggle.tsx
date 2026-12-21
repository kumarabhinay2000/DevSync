import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getTheme, setTheme, type Theme } from '@/lib/theme'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, updateTheme] = useState<Theme>(getTheme)

  useEffect(() => {
    const onChange = (event: Event) => updateTheme((event as CustomEvent<Theme>).detail)
    window.addEventListener('devsync-theme-change', onChange)
    return () => window.removeEventListener('devsync-theme-change', onChange)
  }, [])

  const nextTheme = theme === 'light' ? 'dark' : 'light'
  return (
    <button
      type="button"
      onClick={() => { setTheme(nextTheme); updateTheme(nextTheme) }}
      className={`inline-flex size-10 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-foreground transition-colors hover:border-primary hover:text-primary ${className}`}
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Switch to ${nextTheme} mode`}
    >
      {theme === 'light' ? <Moon className="size-[18px]" aria-hidden /> : <Sun className="size-[18px]" aria-hidden />}
    </button>
  )
}
