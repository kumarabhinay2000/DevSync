export type Membership = { workspaceId: string; role: 'OWNER' | 'ADMIN' | 'MEMBER' }
export type Me = { id: string; displayName: string; memberships: Membership[] }
export type Workspace = { id: string; name: string }
export type WorkspacePage = { items: Workspace[]; nextCursor: string | null }
export type Project = { id: string; workspaceId: string; name: string; repositoryExternalId: string; defaultBranch: string; activeGenerationId: string | null; desiredGenerationId: string | null }
export type ProjectPage = { items: Project[]; nextCursor: string | null }

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

export async function api<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiBaseUrl}/api/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  })
  if (!response.ok) {
    const problem = await response.json().catch(() => null) as { title?: string; detail?: string } | null
    throw new Error(problem?.detail ?? problem?.title ?? `Request failed (${response.status})`)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}
