import type { ReactNode } from 'react'
import { AuthProvider } from 'react-oidc-context'
import { oidcAuthority, oidcClientId } from './authConfig'

export function LiveAuthProvider({ children }: { children: ReactNode }) {
  if (!oidcAuthority || !oidcClientId) return children
  return (
    <AuthProvider
      authority={oidcAuthority}
      client_id={oidcClientId}
      redirect_uri={`${window.location.origin}/app/workspaces`}
      response_type="code"
      scope="openid profile"
      onSigninCallback={() => window.history.replaceState({}, document.title, '/app/workspaces')}
    >
      {children}
    </AuthProvider>
  )
}
