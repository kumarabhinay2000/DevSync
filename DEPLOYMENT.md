# Deployment

This covers the parts of DevSync AI that are actually implemented today: the Spring Boot
backend (health, auth, workspaces, projects, insights) and the React frontend. Pages still
backed by sample data (repositories, environments, assistant, dashboard) ship as-is and are
labeled as such in the UI — see `frontend/src/features/app/AppShell.tsx`.

## Prerequisites

- Docker and Docker Compose. That's it to run the stack below — it now bundles its own
  OIDC provider (Keycloak) for local use, in addition to Postgres, the backend and the
  frontend.

For a real deployment you'll eventually swap the bundled Keycloak for your own identity
provider (see below); `docs/08-deployment-and-operations.md` describes the broader intended
architecture (Redis, Kafka, etc.) but only Postgres + an OIDC provider are required to run
what's actually built.

## Run with Docker Compose

```bash
cp .env.example .env
# edit .env: set DATABASE_PASSWORD and KEYCLOAK_ADMIN_PASSWORD at minimum

docker compose up --build
```

This starts four services:

- **postgres** — the application database (migrated automatically by Flyway on backend startup).
- **keycloak** — a bundled dev OIDC provider at http://localhost:8081, auto-seeded from
  `keycloak/realm-export.json` with realm `devsync`, public client `devsync-web`, and a
  test user `demo` / `DemoPass123!`. Admin console: http://localhost:8081 (login with
  `KEYCLOAK_ADMIN` / `KEYCLOAK_ADMIN_PASSWORD` from `.env`).
- **backend** — http://localhost:8080 (`GET /api/v1/health` is public; everything else
  needs a JWT, validated against the Keycloak realm above by default).
- **frontend** — http://localhost:5173, proxies `/api/*` to the backend container
  internally (see `frontend/nginx.conf`), so no CORS setup is needed for this compose stack.

Sign in at http://localhost:5173 with `demo` / `DemoPass123!` to exercise the real
login → workspaces → insights flow end to end.

**This bundled Keycloak is for local/dev use only** (`start-dev` mode, trust-based admin
bootstrap, no TLS). For an actual production deployment, either harden it (real TLS,
`start` instead of `start-dev`, a managed Postgres backing store) or point at a managed
OIDC provider instead — see the next section.

## Deploying frontend and backend separately, or against a real OIDC provider

If you're not using the bundled Keycloak (e.g. deploying against Auth0, a managed Keycloak,
or hosting the frontend on a CDN separate from the backend), same-origin `/api` proxying
and the bundled realm won't apply. Instead:

1. Build the frontend image (or `npm run build`) with `VITE_API_BASE_URL` set to the
   backend's public URL, e.g. `https://api.example.com`, and `VITE_OIDC_AUTHORITY` /
   `VITE_OIDC_CLIENT_ID` pointing at your real realm/client.
2. Set `ALLOWED_ORIGINS` on the backend to the frontend's public origin(s), comma-separated
   for more than one (see `backend/src/main/java/ai/devsync/backend/CorsConfig.java`).
3. Set `OIDC_ISSUER_URI` / `OIDC_JWKS_URI` on the backend to the same real OIDC realm. Note
   `OIDC_ISSUER_URI` must exactly match the `iss` claim your provider puts in its tokens.
4. Remove the `keycloak` service from `docker-compose.yml` (or just don't start it).

## Environment variables

### Backend

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `PORT` | no | `8080` | HTTP port Spring Boot binds to. |
| `DATABASE_URL` | yes in prod | `jdbc:postgresql://localhost:5432/devsync` | Postgres JDBC URL. |
| `DATABASE_USER` | yes in prod | `devsync` | Postgres user. |
| `DATABASE_PASSWORD` | yes | — | Postgres password. |
| `OIDC_ISSUER_URI` | yes in prod | bundled Keycloak realm | JWT issuer for the resource server; must match the `iss` claim exactly. |
| `OIDC_JWKS_URI` | yes in prod | bundled Keycloak realm | JWKS endpoint for JWT validation. |
| `ALLOWED_ORIGINS` | yes if cross-origin | `http://localhost:5173` | Comma-separated origins allowed by CORS. |

The `localhost`/`8081` defaults in `backend/src/main/resources/application.properties` exist
for local development only — set real values via environment variables in any shared or
production environment.

### Frontend (baked in at build time, since Vite inlines `VITE_*` vars)

| Variable | Required | Purpose |
|---|---|---|
| `VITE_OIDC_AUTHORITY` | yes in prod | bundled Keycloak realm URL (or your own OIDC realm). |
| `VITE_OIDC_CLIENT_ID` | yes in prod | bundled client id `devsync-web` (or your own). |
| `VITE_GOOGLE_IDP_ALIAS` | no | Enables the "Sign in with Google" shortcut if set. |
| `VITE_API_BASE_URL` | no | Backend origin. Leave empty for same-origin / compose-proxied deployments. |

## Kubernetes, CI/CD, and monitoring

Docker Compose above is the quickest path to a running stack. For Kubernetes manifests,
Jenkins and GitHub Actions pipelines, and a Prometheus/Grafana monitoring stack wired to the
backend's real Actuator metrics, see [`deployment/README.md`](deployment/README.md) - it
also states plainly which of those were actually tested in this environment versus only
authored and reviewed.

## What's not covered here

TLS termination and autoscaling aren't set up in this repo. Put a reverse proxy, load
balancer, or ingress controller in front of the `backend` and `frontend` containers for TLS
in production.
