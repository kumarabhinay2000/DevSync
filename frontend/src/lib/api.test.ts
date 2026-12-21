import { afterEach, expect, it, vi } from 'vitest'
import { api, type WorkspacePage } from './api'

afterEach(() => vi.unstubAllGlobals())

it('sends the bearer token and parses a workspace page', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [], nextCursor: null }) })
  vi.stubGlobal('fetch', fetchMock)
  const page = await api<WorkspacePage>('/workspaces', 'access-token')
  expect(page.items).toEqual([])
  expect(fetchMock).toHaveBeenCalledWith('/api/v1/workspaces', expect.objectContaining({
    headers: expect.objectContaining({ Authorization: 'Bearer access-token' }),
  }))
})

it('surfaces a backend problem title', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403, json: async () => ({ title: 'Access denied' }) }))
  await expect(api('/workspaces', 'access-token')).rejects.toThrow('Access denied')
})
