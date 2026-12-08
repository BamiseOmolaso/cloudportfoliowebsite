# 12 · Monitoring: Prometheus and Grafana

> **Kind: Learn.** Where this fits: [map of all the docs](../README.md).

**Code to review** (click to open the real files):

- Manifests: [00-namespace.yaml](../../infra/k8s/apps/monitoring/00-namespace.yaml) · [10-prometheus-config.yaml](../../infra/k8s/apps/monitoring/10-prometheus-config.yaml) · [20-prometheus.yaml](../../infra/k8s/apps/monitoring/20-prometheus.yaml) · [30-node-exporter.yaml](../../infra/k8s/apps/monitoring/30-node-exporter.yaml) · [40-grafana-config.yaml](../../infra/k8s/apps/monitoring/40-grafana-config.yaml) · [45-grafana-dashboard.yaml](../../infra/k8s/apps/monitoring/45-grafana-dashboard.yaml) · [50-grafana.yaml](../../infra/k8s/apps/monitoring/50-grafana.yaml) · [60-networkpolicy.yaml](../../infra/k8s/apps/monitoring/60-networkpolicy.yaml)
- ArgoCD application: [monitoring.yaml](../../infra/k8s/argocd/applications/monitoring.yaml)
- Secret: [create-grafana-secret.sh](../../infra/scripts/create-grafana-secret.sh)

**After this page you can explain:** what is being watched, where the numbers come from, and how to
look at them.

## The three programs

| Program | In everyday words |
|---|---|
| **Prometheus** | The meter reader: collects numbers every 30 seconds and checks them against warning rules |
| **node-exporter** | The meter: reports the server's processor, memory and load |
| **Grafana** | The dashboard: draws the numbers as graphs |

They run in the `monitoring` namespace. Argo CD installs them from `infra/k8s/apps/monitoring/`.

```mermaid
flowchart LR
  N["node-exporter<br/>the server"] --> P["Prometheus<br/>collects and keeps"]
  A["Argo CD<br/>is each app healthy?"] --> P
  P --> G["Grafana<br/>graphs"]
```

## What is watched

- The server's processor, memory and load
- Whether each thing being watched answers
- Whether each Argo CD application is healthy and in step

Three warnings are defined. They appear on Prometheus' alerts page.

| Warning | Means |
|---|---|
| `TargetDown` | Something stopped answering |
| `ServerMemoryHigh` | Memory is more than 85% full |
| `ApplicationNotHealthy` | Argo CD says an application is not healthy |

Numbers are kept for **3 days** and start again if Prometheus restarts.

## Look at it

The dashboards are not on the public internet. Make a temporary link from the laptop (tunnel up,
`hetzner` run):

```bash
kubectl -n monitoring port-forward svc/grafana 3001:3000
```

The laptop must be pointed at the cluster first:
`export KUBECONFIG=~/.kube/hetzner-portfolio.yaml`.

Open http://localhost:3001, sign in as `admin`, then **Dashboards**, **Platform overview**.

```bash
kubectl -n monitoring port-forward svc/prometheus 9090:9090
```

Open http://localhost:9090/targets (what is being read) and http://localhost:9090/alerts
(warnings). Press Ctrl-C to close a link.

## Memory

Monitoring is the hungriest extra. In a trial, Grafana used about 360 MB, Prometheus about 105 MB
and node-exporter about 25 MB. Prometheus grows with use. Check with:

```bash
kubectl top nodes
```

If the server stays above 80%, it is time for a bigger one.

## Turning it on (for a rebuild)

1. Check memory with `kubectl top nodes`.
2. Create the Grafana login: `bash infra/scripts/create-grafana-secret.sh`.
3. Release the usual way (branch, `staging`, then `main`).
4. `kubectl -n argocd get applications` should show `monitoring` as Synced and Healthy.

After changing Prometheus' settings:

```bash
kubectl -n monitoring rollout restart deployment/prometheus
```

## Turning it off

Undo the change with a revert pull request. Argo CD forgets the application, but the programs keep
running until you delete them: `kubectl delete namespace monitoring`.

## Why written by hand

There are large ready-made packages for this. Mine is a few small files: less memory, and no
server-wide powers.

## Words

| Word | Meaning |
|---|---|
| Scrape | Prometheus reading numbers from something |
| Target | The thing being read |
| Retention | How long numbers are kept |

## Check yourself

1. Which program collects, and which draws?
2. Why can nobody on the internet see my dashboards?
