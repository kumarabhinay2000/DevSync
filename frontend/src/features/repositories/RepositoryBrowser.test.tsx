import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { RepositoryBrowser } from './RepositoryBrowser'

describe('RepositoryBrowser', () => {
  it('filters by repository name and reports empty results', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <RepositoryBrowser selectedId="api-service" onSelect={vi.fn()} />
      </MemoryRouter>,
    )

    await user.type(screen.getByRole('searchbox'), 'web-client')
    expect(screen.getByText('1 repository')).toBeInTheDocument()
    expect(screen.getByText('web-client')).toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox'))
    await user.type(screen.getByRole('searchbox'), 'missing-repo')
    expect(screen.getByText('No loaded repositories match your filters.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByText('3 repositories')).toBeInTheDocument()
  })
})
