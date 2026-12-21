import { cn } from '@/lib/utils'

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn('size-8 shrink-0', className)}
      role="img"
      aria-label="Baseline"
    >
      <path d="M16 2 29 9.5v13L16 30 3 22.5v-13L16 2Z" fill="none" stroke="#00AEB9" strokeWidth="2" strokeLinejoin="round" />
      <path
        d="m3 9.5 13 7.5 13-7.5M16 17v13"
        fill="none"
        stroke="#00AEB9"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Brand({ className, tone = 'light' }: { className?: string; tone?: 'light' | 'dark' }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <BrandMark />
      <span
        className={cn(
          'text-[19px] font-bold tracking-tight',
          tone === 'dark' ? 'text-white' : 'text-foreground',
        )}
      >
        Baseline
      </span>
    </span>
  )
}
