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
| Terraform (AWS: VPC, EKS, RDS, ECR) | [`terraform/`](terraform/) | **`terraform validate` passed** (via the official `hashicorp/terraform` Docker image, no AWS credentials needed for that). **Never `plan`'d or `apply`'d** - no AWS account was available, and doing so would create real, billable cloud resources. Treat it as a reviewed starting point, not something to run blind. |
| Ansible (Docker install + Compose deploy playbook) | [`ansible/`](ansible/) | **`ansible-playbook --syntax-check` passed** (via the `willhallonline/ansible` Docker image). **Not run against a real target host** - no SSH-reachable server was available in this environment. |
| Helm chart (converted from the Kustomize manifests above) | [`helm/devsync/`](helm/devsync/) | **Live-tested**: `helm lint` passed, and `helm template` rendered all 24 resources cleanly (matching the Kustomize resource count) - both via the `alpine/helm` Docker image. **Not `helm install`'d to a live cluster**, same constraint as the Kustomize manifests. |
| ArgoCD `Application` (GitOps) | [`argocd/application.yaml`](argocd/application.yaml) | YAML syntax validated only. **Not applied** - needs a live cluster with ArgoCD already installed, neither of which was available here. |
| HashiCorp Vault (secrets management) | [`vault/`](vault/) | **Live-tested end to end**: started a real dev-mode Vault container, wrote a real secret (`DATABASE_PASSWORD`), read it back successfully, and applied the least-privilege `devsync-read` policy - then tore the container down. |
| SonarQube (static analysis) | [`sonarqube/`](sonarqube/), manual-trigger workflow at [`../.github/workflows/sonarqube.yml`](../.github/workflows/sonarqube.yml) | **Live-tested end to end**: started a real SonarQube container, ran `sonar-scanner` against this actual repo, and got real findings back (8,395 lines analyzed; 7 bugs, 0 vulnerabilities, 97 code smells, 4 security hotspots) - then tore the container down. The GitHub Actions workflow is `workflow_dispatch`-only since it needs `SONAR_TOKEN`/`SONAR_HOST_URL` secrets pointing at a real, persistent SonarQube/SonarCloud instance, which doesn't exist yet. |
| Vagrant (local VM provisioning) | [`vagrant/Vagrantfile`](vagrant/Vagrantfile) | **Reference-only, not tested** - no VirtualBox/hypervisor was available in this environment to run `vagrant up` against. |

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

## Infrastructure as Code (Terraform)

[`terraform/`](terraform/) provisions the AWS side a Kubernetes rollout needs: a VPC
(public/private subnets across 2 AZs, NAT gateway), an EKS cluster + managed node group (to
run everything in `kubernetes/` or `helm/devsync/`), a Multi-AZ RDS Postgres instance (to
replace the in-cluster `postgres.yaml` StatefulSet in production), and two ECR
repositories with scan-on-push and an untagged-image expiry policy.

```bash
cd deployment/terraform
cp terraform.tfvars.example terraform.tfvars   # fill in non-secret values
export TF_VAR_db_password='...'                 # never put this in a file you commit
terraform init
terraform plan   # review carefully - this creates real, billable AWS resources
terraform apply
```

AWS was picked as a reasonable default since none was specified; re-point `main.tf`'s
provider block at GCP/Azure instead if that's what you actually use.

## Helm

[`helm/devsync/`](helm/devsync/) is the same application as `kubernetes/`, packaged as a
chart so it can be versioned, templated with `--set`/`-f`, and handed to ArgoCD (below).

```bash
helm install devsync deployment/helm/devsync \
  --namespace devsync --create-namespace \
  --set secrets.databasePassword=... \
  --set secrets.keycloakAdminPassword=...
```

## GitOps (ArgoCD)

[`argocd/application.yaml`](argocd/application.yaml) points ArgoCD at the Helm chart above and
this repo's `main` branch, with automated sync/prune/self-heal. Apply it once to a cluster
that already has ArgoCD installed:

```bash
kubectl apply -f deployment/argocd/application.yaml
```

Real secrets must come from a vault plugin or External Secrets Operator in this flow, never
from values committed to git - see the comments in the file.

## Secrets management (Vault)

[`vault/`](vault/) runs a local dev-mode Vault for trying out `vault kv put`/`get` and policy
design before wiring a real Vault (or AWS Secrets Manager, etc.) into CI/CD:

```bash
docker compose -f deployment/vault/docker-compose.vault.yml up -d
export VAULT_ADDR=http://localhost:8200 VAULT_TOKEN=devsync-dev-root-token
vault kv put secret/devsync DATABASE_PASSWORD=... KEYCLOAK_ADMIN_PASSWORD=...
vault policy write devsync-read deployment/vault/devsync-policy.hcl
```

Dev mode only: in-memory, auto-unsealed, fixed root token - never use it, or that token, for
anything real.

## Code quality (SonarQube)

[`sonarqube/`](sonarqube/) runs a local SonarQube to try static analysis before pointing CI at
a real, persistent instance:

```bash
docker compose -f deployment/sonarqube/docker-compose.sonarqube.yml up -d
# open http://localhost:9000, log in, create a project + token
docker run --rm -v "$(pwd):/usr/src" --add-host=host.docker.internal:host-gateway \
  sonarsource/sonar-scanner-cli:11 \
  -Dsonar.host.url=http://host.docker.internal:9000 -Dsonar.token=... \
  -Dproject.settings=deployment/sonarqube/sonar-project.properties
```

[`../.github/workflows/sonarqube.yml`](../.github/workflows/sonarqube.yml) runs the same scan
in CI, manually triggered, once `SONAR_TOKEN`/`SONAR_HOST_URL` secrets point at a real
SonarQube/SonarCloud instance.

## Local VM (Vagrant)

[`vagrant/Vagrantfile`](vagrant/Vagrantfile) is a reference for trying the stack on a real
Linux VM instead of directly in your host's Docker - untested here (no hypervisor available),
intended for a machine that has Vagrant + VirtualBox installed.

## What's still missing for a real production rollout

- A real OIDC provider for production (the bundled Keycloak is dev/demo-grade: `start-dev`
  mode, no TLS, trust-based admin bootstrap).
- Actually triaging/fixing the Trivy findings above (e.g. a Spring Boot version bump), and the
  SonarQube findings above (7 bugs, 97 code smells, 4 security hotspots).
- Running the Terraform, Ansible, Helm and ArgoCD pieces above against a real cloud
  account/cluster - everything here was validated for correctness (`validate`/`lint`/
  `template`/`syntax-check`), but none of it was applied for real, since none was available in
  this environment.
