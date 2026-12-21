# DevSync AI — Frontend

Landing page for DevSync AI. Stack follows [docs/DEVELOPMENT-SETUP.md](../docs/DEVELOPMENT-SETUP.md):
React + TypeScript, Vite, Tailwind CSS v4 (semantic tokens in `src/styles/index.css`), Radix primitives.

## Commands

Run from this directory (Node 22.12+):

```powershell
npm ci          # install exact lockfile dependencies
npm run dev     # http://localhost:5173
npm run build   # type-check + production build
npm run lint
npm run test   # component tests
npm run test:e2e # Playwright navigation test
```

## Layout

- `src/features/landing/` — page sections (Header, Hero, Workflow, Features, ContextDetail, Trust, Integrations, Faq, FinalCta, Footer)
- `src/components/ui/` — Button, Accordion
- `src/components/domain/` — BrandMark, CodeBlock, Citation
- `src/styles/index.css` — design tokens

All code, paths and commit references on the page are illustrative sample data.

`/app/workspaces` is the live backend-backed workspace and accessible-project screen. Workspace owners can create an upload-only source project there. `/app/projects/:projectId/insights` uploads bounded source snapshots and runs ten backend-backed inspection tools. Copy `.env.example` to `.env.local` and set the OIDC public client values to enable sign in. Vite proxies `/api` to the backend on port 8080. The repository, environment, dashboard and assistant pages still use illustrative data. Uploaded revision labels are not GitHub-verified commits; the insight tools report deterministic source matches and their limits.

## Google sign-in

Google login uses **Google → Keycloak → DevSync AI**. The browser starts an OIDC authorization-code flow with PKCE and sends `kc_idp_hint=google` to Keycloak. After Google authenticates the user, Keycloak issues the access token accepted by the Spring Boot API. Do not send a Google ID token to `/api/v1` or put a Google client secret in a `VITE_` variable.

1. In the Keycloak `devsync` realm, create or confirm the public `devsync-web` client. Enable Standard Flow, require PKCE `S256`, and register the **exact** frontend callback URL, `${frontendOrigin}/app/workspaces` (for example `http://127.0.0.1:5174/app/workspaces`). Set Web Origins to the matching frontend origin.
2. In **Identity Providers → Google**, use alias `google` and copy the Redirect URI shown by Keycloak. Create a **Web application** OAuth client in Google Cloud with that exact URI as an authorized redirect URI. Configure the consent screen and permitted test users as appropriate. Paste the Google client ID and secret into Keycloak's Google identity provider settings only.
3. Copy `.env.example` to `.env.local`, keep `VITE_GOOGLE_IDP_ALIAS=google`, and set `VITE_OIDC_AUTHORITY` and `VITE_OIDC_CLIENT_ID` to the running Keycloak realm/client. Restart Vite. Keep `OIDC_ISSUER_URI` and `OIDC_JWKS_URI` on the backend pointed at the same Keycloak realm.
4. Open `/login` and choose **Continue with Google**. After authentication, the app returns to `/app/workspaces` and uses the Keycloak access token for backend requests.

Google Cloud OAuth credentials and a running Keycloak realm are required for a real sign-in. Without them, `/login` shows a setup state and the sample dashboard remains available.
