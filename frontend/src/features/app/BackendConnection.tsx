import { useEffect, useState } from 'react'

type Connection = 'checking' | 'connected' | 'unavailable'

export function BackendConnection() {
  const [connection, setConnection] = useState<Connection>('checking')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/v1/health', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Health request failed')
        return response.json() as Promise<{ status: string }>
      })
      .then((health) => setConnection(health.status === 'up' ? 'connected' : 'unavailable'))
      .catch(() => {
        if (!controller.signal.aborted) setConnection('unavailable')
      })
    return () => controller.abort()
  }, [])

  return (
    <span role="status" className="hidden items-center gap-2 text-xs font-medium text-obs-muted sm:inline-flex">
      <span
        className={`size-2 rounded-full ${connection === 'connected' ? 'bg-success' : connection === 'checking' ? 'bg-warning' : 'bg-obs-muted'}`}
        aria-hidden
      />
      {connection === 'checking' ? 'Checking API' : connection === 'connected' ? 'API connected' : 'API unavailable · demo data'}
    </span>
  )
}
