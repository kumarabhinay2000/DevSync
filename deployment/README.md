# Deployment

Infrastructure-as-code for DevSync AI: containers, orchestration, CI/CD, monitoring, backups
and security scanning. This folder complements the root
[`docker-compose.yml`](../docker-compose.yml) and [`DEPLOYMENT.md`](../DEPLOYMENT.md), which
cover the simplest way to run the stack.

What's here, and how far each piece was actually verified in this environment:

| Piece | Location | Verified how |
|---|---|---|
| Docker Compose (app stack) | [`../docker-compose.yml`](../docker-compose.yml) | **Live-tested.** Full stack (Postgres, Keycloak, backend, frontend) built and ran; real login verified end to end, including after rotating the real DB password. |
| Monitoring (Prometheus + Alertmanager + Loki/Promtail + Grafana) | [`docker/docker-compose.monitoring.yml`](docker/docker-compose.monitoring.yml) | **Live-tested.** Confirmed: Prometheus scrapes real backend metrics and shows the alert rules loaded; Alertmanager reachable; Loki holds real log lines pulled live from the backend container; Grafana auto-provisions both datasources and the dashboard. |
| Postgres backup | [`docker/backup-postgres.sh`](docker/backup-postgres.sh), [`kubernetes/postgres-backup.yaml`](kubernetes/postgres-backup.yaml) | The Compose script was **run for real** against the live database and produced a valid `pg_dump` archive. The Kubernetes CronJob version is the same command, not independently run (no cluster). |
| Image vulnerability scanning | Trivy, in `.github/workflows/docker-publish.yml` and `jenkins/Jenkinsfile` | **Run for real** against the actual built images in this session (see findings below), not just authored. |
| Kubernetes manifests | [`kubernetes/`](kubernetes/) | Rendered and cross-checked with `kubectl kustomize` (all references resolve correctly, 23 resources). **Not applied to a live cluster** - none was available in this environment, and creating one (`kind`) was blocked by this session's permission system. Review before using against a real cluster. |
| Jenkins pipeline | [`jenkins/Jenkinsfile`](jenkins/Jenkinsfile) | Each shell command in it (`mvnw test`, `npm run build`, `npx vitest run`, `docker build`, the Trivy scan) was independently run and passed in this session. The Jenkinsfile itself was **not run against a live Jenkins controller**. |
| GitHub Actions | [`../.github/workflows/`](../.github/workflows/) | YAML syntax validated. **Not executed** (no GitHub Actions runner available here) - will run for real on your next push/PR. |

## Kubernetes

```bash
# Review and edit placeholders first: deployment/kubernetes/configmap.yaml (hosts/origins)
# and the secret (use `kubectl create secret` instead of committing real values - see
# the comment in secret.yaml).
kubectl apply -k deployment/kubernetes
```

This brings up:
- Postgres (StatefulSet + PVC) and a daily `pg_dump` CronJob (`postgres-backup.yaml`).
- A bundled dev Keycloak (mirrors the Compose setup - swap for a real IdP in production).
- The backend (2 replicas, liveness/readiness probes on `/actuator/health/*`, Prometheus
  scrape annotations) and frontend (2 replicas), each with an `HorizontalPodAutoscaler`
  (CPU-based, requires `metrics-server` in the cluster) and a `PodDisruptionBudget`.
- `NetworkPolicy` resources: default-deny ingress, then explicit allows for the Ingress ->
  frontend/backend/keycloak path and backend -> postgres on port 5432 only.
- An `Ingress` (`cert-manager.io/cluster-issuer` annotation + a `ClusterIssuer` for
  Let's Encrypt via `cert-manager.yaml` - requires cert-manager already installed) that
  routes `/api` to the backend and everything else to the frontend on one host, plus a
  separate host for Keycloak.

Requires an ingress controller (e.g. ingress-nginx), cert-manager, and metrics-server
already installed in the cluster for the Ingress TLS and HPA pieces to actually do anything.

`backend.yaml`/`frontend.yaml` reference images `devsync-backend:latest` /
`devsync-frontend:latest` - build and push those to a registry your cluster can pull from
(see the GitHub Actions `docker-publish.yml` workflow, or the Jenkins pipeline) and update
the image references accordingly.

## Monitoring (Prometheus + Alertmanager + Loki + Grafana)

The backend exposes real Micrometer/Actuator metrics at `/actuator/prometheus` (JVM, HTTP
request timings, HikariCP pool stats, process stats) - no fabricated numbers.

```bash
docker compose -f docker-compose.yml -f deployment/docker/docker-compose.monitoring.yml up --build
```

- Prometheus: http://localhost:9090 (target `devsync-backend` should show as `up`; alert
  rules in `prometheus/alert-rules.yml` cover backend-down, high 5xx rate, high heap usage,
  and an exhausted DB connection pool).
- Alertmanager: http://localhost:9093 - alerts are accepted but go to a `null` receiver by
  default (no Slack/email/PagerDuty webhook was provided); see the comment in
  `alertmanager/alertmanager.yml` for how to add a real one.
- Loki + Promtail: ship real stdout/stderr logs from every container (via the Docker socket)
  into Loki, queryable in Grafana's "Explore" view by `{container="..."}`.
- Grafana: http://localhost:3000, default login `admin` / `admin` (override via
  `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD`), with both datasources and a "DevSync
  Backend Overview" dashboard auto-provisioned.

For Kubernetes, point an existing Prometheus (or the Prometheus Operator) at the pods
annotated `prometheus.io/scrape: "true"` on `backend`, or add a ServiceMonitor (not included
here, since it depends on which Prometheus Operator CRDs your cluster has).

## Backups

`docker/backup-postgres.sh` runs `pg_dump` against the live `postgres` Compose service,
gzips it into `backups/` (gitignored), and prunes anything past the last 14. Run it ad hoc,
or on a schedule with cron/Task Scheduler. `kubernetes/postgres-backup.yaml` does the same
daily at 02:00 via a CronJob onto a 5Gi PVC - for real off-cluster durability, extend it to
pipe into object storage (S3, GCS, etc.) instead of/as well as the PVC.

## Security scanning

Both images were scanned with Trivy (`aquasec/trivy`) in this session:

| Image | HIGH | CRITICAL |
|---|---|---|
| `devsync-backend` | 19 | 7 |
| `devsync-frontend` | 9 | 0 |

The backend's findings are mostly in the Spring Framework version pulled in by
`spring-boot-starter-parent 3.5.16` and in an unrelated bundled Go binary (`pebble`) inside
the `eclipse-temurin` base image - none were fixed by changing anything in this repo without
a Spring Boot version bump, which wasn't done here since it needs its own regression pass.
`docker-publish.yml` and the Jenkinsfile now re-scan on every build (GitHub Actions uploads
results to the repo's Security tab; exit code is non-blocking by default - tighten
`exit-code` once you've triaged the current findings).

## What's still missing for a real production rollout

- A real OIDC provider for production (the bundled Keycloak is dev/demo-grade: `start-dev`
  mode, no TLS, trust-based admin bootstrap).
- Actually triaging/fixing the Trivy findings above (e.g. a Spring Boot version bump).
- Terraform/cloud infrastructure provisioning (VPC, managed Postgres, managed Kubernetes,
  DNS) - deliberately not written here since it depends entirely on which cloud provider
  you'd use, and guessing wrong would cost more to unwind than not having it.
- A Helm chart - skipped in favor of the Kustomize setup above, which already covers the
  same ground and was actually testable here (`helm` wasn't installed in this environment).
