import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { LoginPage } from './LoginPage'

const signinRedirect = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))

vi.mock('react-oidc-context', () => ({
  useAuth: () => ({ isLoading: false, isAuthenticated: false, error: null, signinRedirect }),
}))

vi.mock('./authConfig', async (importOriginal) => ({
  ...await importOriginal<typeof import('./authConfig')>(),
  googleIdpAlias: 'google',
  googleLoginConfigured: true,
  liveAuthConfigured: true,
}))

it('starts Keycloak Google login with the broker hint', async () => {
  render(<MemoryRouter><LoginPage /></MemoryRouter>)
  await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
  expect(signinRedirect).toHaveBeenCalledWith({ extraQueryParams: { kc_idp_hint: 'google' } })
})

it('opens the registration flow with the OIDC create prompt', async () => {
  render(<MemoryRouter><LoginPage register /></MemoryRouter>)
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(signinRedirect).toHaveBeenCalledWith({ prompt: 'create' })
})
