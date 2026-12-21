# Backend scaffold

Spring Boot 3.5.16 / Java 21 API foundation. This is not the repository indexing or AI service implementation.

`GET /api/v1/health` is public. `/api/v1/me`, `/api/v1/workspaces`, and `GET /api/v1/workspaces/{workspaceId}/projects` implement authenticated identity, workspace membership, and grant-filtered project listing with Flyway migrations. PostgreSQL and an OIDC issuer/JWKS endpoint must be configured before normal startup.

Environment variables: `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, `OIDC_ISSUER_URI`, `OIDC_JWKS_URI`.

### Run from Windows PowerShell

From the `backend` directory, create the local settings file once.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `.env` and set `DATABASE_PASSWORD` to the PostgreSQL password for `DATABASE_USER`. The example connects to the `devsync` database as `devsync` on `localhost:5432`. Adjust `DATABASE_URL` and `DATABASE_USER` if your database differs. Spring Boot reads this Git-ignored file on startup. Environment variables take precedence.

Start the backend with the included Maven wrapper.

```powershell
.\mvnw.cmd spring-boot:run
```

In a second PowerShell window, run `Invoke-RestMethod http://localhost:8080/api/v1/health`. A running backend returns `status` equal to `up`.

Run tests with `./mvnw test` (`.\mvnw.cmd test` on Windows). Tests use an isolated H2 database and verify health, authentication, workspace creation, membership isolation, project grants, source snapshot validation, and the insight APIs.

Workspace owners and administrators can create an upload-only source project at `POST /api/v1/workspaces/{workspaceId}/projects/source-projects`. Project maintainers can upload a bounded source snapshot at `POST /api/v1/projects/{projectId}/source-snapshots`. A snapshot needs a user-supplied hexadecimal revision label and 1–100 eligible text files (64 KiB per file, 240 KiB total). The label is not verified against GitHub. The backend rejects generated directories and common key/secret file types. Source reads and all insight endpoints require both current workspace membership and an explicit project grant.

`/api/v1/projects/{projectId}/insights` provides change-reference candidates, issue-to-code matches, API route call candidates, cross-project references, revision comparison, citation freshness, related tests, CODEOWNERS matching, transient CI log classification, and shared investigation notes. Results are deterministic source matches with stated limits, not AI diagnoses. GitHub integration, actual repository indexing jobs, and live AI conversations remain future work.
