# 13 · Monitoring: Prometheus and Grafana

**Code to review** (click to open the real files):

- Manifests: [00-namespace.yaml](../../infra/k8s/apps/monitoring/00-namespace.yaml) · [10-prometheus-config.yaml](../../infra/k8s/apps/monitoring/10-prometheus-config.yaml) · [20-prometheus.yaml](../../infra/k8s/apps/monitoring/20-prometheus.yaml) · [30-node-exporter.yaml](../../infra/k8s/apps/monitoring/30-node-exporter.yaml) · [40-grafana-config.yaml](../../infra/k8s/apps/monitoring/40-grafana-config.yaml) · [45-grafana-dashboard.yaml](../../infra/k8s/apps/monitoring/45-grafana-dashboard.yaml) · [50-grafana.yaml](../../infra/k8s/apps/monitoring/50-grafana.yaml) · [60-networkpolicy.yaml](../../infra/k8s/apps/monitoring/60-networkpolicy.yaml)
- ArgoCD application: [monitoring.yaml](../../infra/k8s/argocd/applications/monitoring.yaml)
- Secret: [create-grafana-secret.sh](../../infra/scripts/create-grafana-secret.sh)

**Prometheus** collects measurements every 30 seconds. **Grafana** draws them as dashboards.
**node-exporter** reports the server's CPU, memory and load. All three live in the
`monitoring` namespace and are deployed by ArgoCD from `infra/k8s/apps/monitoring/`.

## What is watched

- Server CPU, memory and load
- Whether each target answers
- ArgoCD application health and syncs
- Three alert rules: target down, memory above 85%, application not healthy.
  Alerts show in Prometheus only. Nothing sends email yet.

Not watched yet: disk, network, the website's own request figures, Traefik.

## Memory

On a throwaway test cluster: Grafana about 360 MiB, Prometheus about 105 MiB,
node-exporter about 25 MiB. Prometheus grows with use. The server has 4 GB, so check
`kubectl top nodes` before and after, and move to a larger server type if it passes 80%.

## Turn it on

1. Check memory: `export KUBECONFIG=~/.kube/hetzner-portfolio.yaml` then `kubectl top nodes`.
2. Create the login: `bash infra/scripts/create-grafana-secret.sh`.
3. Release in the usual way (feature branch, `staging`, then `main`).
4. `kubectl -n argocd get applications` should show `monitoring` Synced and Healthy.

## Look at it

Grafana is not published on the internet.

    kubectl -n monitoring port-forward svc/grafana 3001:3000

Open http://localhost:3001, sign in as `admin`, then Dashboards, **Platform overview**.

    kubectl -n monitoring port-forward svc/prometheus 9090:9090

Open http://localhost:9090/targets and http://localhost:9090/alerts.

## Choices and limits

- Hand-written manifests, not the large community chart: smaller, and no cluster-wide permissions.
- History is kept for 3 days and is lost if the Prometheus pod restarts.
- After editing the Prometheus config: `kubectl -n monitoring rollout restart deployment/prometheus`.

## Roll back

Revert the pull request. ArgoCD removes the `monitoring` application, but the running pods
stay because it has no finalizer. Delete them with `kubectl delete namespace monitoring`.

## Words

**Scrape:** Prometheus reading figures from a target. **Retention:** how long figures are kept.
