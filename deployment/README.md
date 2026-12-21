# Deployment

Infrastructure-as-code for DevSync AI: containers, orchestration, CI/CD, and monitoring.
This folder complements the root [`docker-compose.yml`](../docker-compose.yml) and
[`DEPLOYMENT.md`](../DEPLOYMENT.md), which cover the simplest way to run the stack.

What's here, and how far each piece was actually verified in this environment:

| Piece | Location | Verified how |
|---|---|---|
| Docker Compose (app stack) | [`../docker-compose.yml`](../docker-compose.yml) | **Live-tested.** Full stack (Postgres, Keycloak, backend, frontend) built and ran; real login verified end to end. |
| Docker Compose (monitoring) | [`docker/docker-compose.monitoring.yml`](docker/docker-compose.monitoring.yml) | **Live-tested.** Ran alongside the app stack; confirmed Prometheus scrapes real backend metrics and Grafana's datasource/dashboard auto-provision. |
| Kubernetes manifests | [`kubernetes/`](kubernetes/) | Rendered and cross-checked with `kubectl kustomize` (all references resolve correctly). **Not applied to a live cluster** - none was available in this environment, and creating one was out of scope for this session. Review before using against a real cluster. |
| Jenkins pipeline | [`jenkins/Jenkinsfile`](jenkins/Jenkinsfile) | Each shell command in it (`mvnw test`, `npm run build`, `npx vitest run`, `docker build`) was independently run and passed in this session. The Jenkinsfile itself was **not run against a live Jenkins controller**. |
| GitHub Actions | [`../.github/workflows/`](../.github/workflows/) | YAML syntax validated. **Not executed** (no GitHub Actions runner available here) - will run for real on your next push/PR. |

## Kubernetes

```bash
# Review and edit placeholders first: deployment/kubernetes/configmap.yaml (hosts/origins)
# and the secret (use `kubectl create secret` instead of committing real values - see
# the comment in secret.yaml).
kubectl apply -k deployment/kubernetes
```

This brings up Postgres (StatefulSet + PVC), a bundled dev Keycloak (mirroring the Compose
setup - swap for a real IdP in production), the backend (2 replicas, liveness/readiness
probes on `/actuator/health/*`), the frontend (2 replicas), and an Ingress that routes
`/api` to the backend and everything else to the frontend on one host, plus a separate host
for Keycloak. Requires an ingress controller (e.g. ingress-nginx) already installed.

`backend.yaml`/`frontend.yaml` reference images `devsync-backend:latest` /
`devsync-frontend:latest` - build and push those to a registry your cluster can pull from
(see the GitHub Actions `docker-publish.yml` workflow, or the Jenkins pipeline) and update
the image references accordingly.

## Monitoring (Prometheus + Grafana)

The backend exposes real Micrometer/Actuator metrics at `/actuator/prometheus` (JVM, HTTP
request timings, HikariCP pool stats, process stats) - no fabricated numbers.

```bash
docker compose -f docker-compose.yml -f deployment/docker/docker-compose.monitoring.yml up --build
```

- Prometheus: http://localhost:9090 (target `devsync-backend` should show as `up`)
- Grafana: http://localhost:3000, default login `admin` / `admin` (override via
  `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD`), with a "DevSync Backend Overview"
  dashboard auto-provisioned.

For Kubernetes, point an existing Prometheus (or the Prometheus Operator via a
ServiceMonitor, not included here) at the `backend` Service's `/actuator/prometheus` path.

## CI/CD

- **GitHub Actions** (`.github/workflows/ci.yml`): runs backend tests (`mvnw test`) and
  frontend build + tests (`npm run build`, `vitest run`) on every push and PR.
- **GitHub Actions** (`.github/workflows/docker-publish.yml`): builds and pushes
  `devsync-backend`/`devsync-frontend` images to GHCR on push to `main`.
- **Jenkins** (`jenkins/Jenkinsfile`): same build/test stages using per-stage Docker agents
  (so the Jenkins controller itself only needs Docker installed), plus optional
  push-to-registry and `kubectl set image` deploy stages gated to the `main` branch. Those
  last two stages need a `devsync-registry-credentials` Jenkins credential and a configured
  `kubectl` context - fill those in for your actual Jenkins instance before relying on them.

## What's still missing for a real production rollout

- TLS certificates for the Ingress (`devsync-tls` secret referenced in `ingress.yaml` isn't
  created here - use cert-manager or your cloud provider's certificate service).
- A real OIDC provider for production (the bundled Keycloak is dev/demo-grade: `start-dev`
  mode, no TLS, trust-based admin bootstrap).
- Log aggregation (nothing here ships logs anywhere; container stdout only).
- Alerting rules in Prometheus/Alertmanager (none defined - only scraping + a dashboard).
