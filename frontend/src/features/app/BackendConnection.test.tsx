import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { BackendConnection } from './BackendConnection'

afterEach(() => vi.unstubAllGlobals())

it('shows a healthy backend connection', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: 'up' }) }))
  render(<BackendConnection />)
  expect(await screen.findByText('API connected')).toBeInTheDocument()
})

it('shows unavailable when the API fails', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
  render(<BackendConnection />)
  expect(await screen.findByText('API unavailable · demo data')).toBeInTheDocument()
})
