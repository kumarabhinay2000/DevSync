export const oidcAuthority = import.meta.env.VITE_OIDC_AUTHORITY as string | undefined
export const oidcClientId = import.meta.env.VITE_OIDC_CLIENT_ID as string | undefined
export const liveAuthConfigured = Boolean(oidcAuthority && oidcClientId)
export const googleIdpAlias = (import.meta.env.VITE_GOOGLE_IDP_ALIAS as string | undefined)?.trim()
export const googleLoginConfigured = liveAuthConfigured && Boolean(googleIdpAlias)

export function googleSignInArgs(alias: string) {
  return { extraQueryParams: { kc_idp_hint: alias } }
}
