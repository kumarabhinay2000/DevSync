# Deployment

This covers the parts of DevSync AI that are actually implemented today: the Spring Boot
backend (health, auth, workspaces, projects, insights) and the React frontend. Pages still
backed by sample data (repositories, environments, assistant, dashboard) ship as-is and are
labeled as such in the UI — see `frontend/src/features/app/AppShell.tsx`.

## Prerequisites

- A PostgreSQL database.
- An OIDC provider (e.g. Keycloak) with a realm serving:
  - an issuer URL (`OIDC_ISSUER_URI`)
  - a JWKS endpoint (`OIDC_JWKS_URI`)
  - a public client for the frontend (`VITE_OIDC_CLIENT_ID`) at `VITE_OIDC_AUTHORITY`
- Docker and Docker Compose, for the containerized path below.

Nothing in this repo stands up an OIDC provider for you; `docs/08-deployment-and-operations.md`
describes the broader intended architecture (Keycloak, Redis, Kafka, etc.) but only the
pieces above are required to run what's actually built.

## Run with Docker Compose

```bash
cp .env.example .env
# edit .env: set DATABASE_PASSWORD, OIDC_ISSUER_URI, OIDC_JWKS_URI,
# VITE_OIDC_AUTHORITY, VITE_OIDC_CLIENT_ID (and ALLOWED_ORIGINS if the
# frontend won't be served from http://localhost:5173)

docker compose up --build
```

- Backend: http://localhost:8080 (`GET /api/v1/health` is public; everything else needs a
  JWT from the configured OIDC provider).
- Frontend: http://localhost:5173, proxies `/api/*` to the backend container internally
  (see `frontend/nginx.conf`), so no CORS setup is needed for this compose stack.

Flyway migrations run automatically against the `postgres` service on backend startup.

## Deploying frontend and backend separately

If the frontend is built and hosted somewhere else (a CDN, a different container platform),
same-origin `/api` proxying won't apply. Instead:

1. Build the frontend image (or `npm run build`) with `VITE_API_BASE_URL` set to the
   backend's public URL, e.g. `https://api.example.com`.
2. Set `ALLOWED_ORIGINS` on the backend to the frontend's public origin(s), comma-separated
   for more than one (see `backend/src/main/java/ai/devsync/backend/CorsConfig.java`).
3. Set `OIDC_ISSUER_URI` / `OIDC_JWKS_URI` on the backend and `VITE_OIDC_AUTHORITY` /
   `VITE_OIDC_CLIENT_ID` on the frontend to the same real OIDC realm.

## Environment variables

### Backend

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `PORT` | no | `8080` | HTTP port Spring Boot binds to. |
| `DATABASE_URL` | yes in prod | `jdbc:postgresql://localhost:5432/devsync` | Postgres JDBC URL. |
| `DATABASE_USER` | yes in prod | `devsync` | Postgres user. |
| `DATABASE_PASSWORD` | yes | — | Postgres password. |
| `OIDC_ISSUER_URI` | yes in prod | `http://localhost:8081/realms/devsync` | JWT issuer for the resource server. |
| `OIDC_JWKS_URI` | yes in prod | `http://localhost:8081/realms/devsync/protocol/openid-connect/certs` | JWKS endpoint for JWT validation. |
| `ALLOWED_ORIGINS` | yes if cross-origin | `http://localhost:5173` | Comma-separated origins allowed by CORS. |

The `localhost`/`8081` defaults in `backend/src/main/resources/application.properties` exist
for local development only — set real values via environment variables in any shared or
production environment.

### Frontend (baked in at build time, since Vite inlines `VITE_*` vars)

| Variable | Required | Purpose |
|---|---|---|
| `VITE_OIDC_AUTHORITY` | yes | Keycloak (or other OIDC) realm URL. |
| `VITE_OIDC_CLIENT_ID` | yes | Public OIDC client id. |
| `VITE_GOOGLE_IDP_ALIAS` | no | Enables the "Sign in with Google" shortcut if set. |
| `VITE_API_BASE_URL` | no | Backend origin. Leave empty for same-origin / compose-proxied deployments. |

## What's not covered here

CI/CD pipelines, TLS termination, autoscaling, and observability (metrics/tracing/logs
shipping) aren't set up in this repo. Put a reverse proxy or load balancer in front of the
`backend` and `frontend` containers for TLS in production.
