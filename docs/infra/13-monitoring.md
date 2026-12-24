# 12 · Monitoring: Prometheus and Grafana

> **Kind: Learn.** Where this fits: [map of all the docs](../README.md).

**Code to review** (click to open the real files):

- Manifests: [00-namespace.yaml](../../infra/k8s/apps/monitoring/00-namespace.yaml) · [10-prometheus-config.yaml](../../infra/k8s/apps/monitoring/10-prometheus-config.yaml) · [20-prometheus.yaml](../../infra/k8s/apps/monitoring/20-prometheus.yaml) · [25-alertmanager.yaml](../../infra/k8s/apps/monitoring/25-alertmanager.yaml) · [30-node-exporter.yaml](../../infra/k8s/apps/monitoring/30-node-exporter.yaml) · [40-grafana-config.yaml](../../infra/k8s/apps/monitoring/40-grafana-config.yaml) · [45-grafana-dashboard.yaml](../../infra/k8s/apps/monitoring/45-grafana-dashboard.yaml) · [50-grafana.yaml](../../infra/k8s/apps/monitoring/50-grafana.yaml) · [60-networkpolicy.yaml](../../infra/k8s/apps/monitoring/60-networkpolicy.yaml)
- ArgoCD application: [monitoring.yaml](../../infra/k8s/argocd/applications/monitoring.yaml)
- Secrets: [create-grafana-secret.sh](../../infra/scripts/create-grafana-secret.sh) · [create-alert-secret.sh](../../infra/scripts/create-alert-secret.sh)

**After this page you can explain:** what is being watched, where the numbers come from, and how to
look at them.

## The four programs

| Program | In everyday words |
|---|---|
| **Prometheus** | The meter reader: collects numbers every 30 seconds and checks them against warning rules |
| **node-exporter** | The meter: reports the server's processor, memory, load and free disk space |
| **Grafana** | The dashboard: draws the numbers as graphs. **Switched off now**, see below |
| **Alertmanager** | The messenger: turns a Prometheus warning into an email |

Prometheus and Grafana alone never contact anyone: they only show a warning to a person who is
already looking. Alertmanager is the part that sends it.

They run in the `monitoring` namespace. Argo CD installs them from `infra/k8s/apps/monitoring/`.

```mermaid
flowchart LR
  N["node-exporter<br/>the server"] --> P["Prometheus<br/>collects and keeps"]
  A["Argo CD<br/>is each app healthy?"] --> P
  P --> G["Grafana<br/>graphs"]
  P -->|"a warning"| M["Alertmanager<br/>sends"]
  M -->|"email, through Resend"| Y["Your inbox"]
  M -->|"ping every 5 minutes"| H["Healthchecks.io<br/>outside the server"]
  B["Nightly backup"] -->|"ping when it worked"| H
  H -->|"email when pings stop"| Y
```

## Grafana is off

Grafana was the hungriest program on the server (268 MB, more than the website and the database
together), and it only draws. Since 24 December 2026 it is set to zero copies, to leave room for
[Kyverno](15-kyverno.md). **Warnings still work:** Prometheus and Alertmanager send them.

Prometheus' own page still shows numbers and simple graphs (see "Look at it").

To use Grafana again, in one pull request:

1. `50-grafana.yaml`: `replicas: 1`.
2. `10-prometheus-config.yaml`: put the job back under `scrape_configs`:

   ```yaml
      - job_name: grafana
        static_configs:
          - targets: ['grafana:3000']
   ```

3. `20-prometheus.yaml`: raise `config-version`.

Do not use `kubectl scale`: Argo CD sets it back to what git says. The job was removed because
Prometheus would otherwise warn for ever that Grafana does not answer.

## What is watched

- The server's processor, memory, load and main disk (not the database's separate disk)
- Whether each thing being watched answers
- Whether each Argo CD application is healthy and in step

These warnings appear on Prometheus' alerts page and are emailed. A reminder follows every 12 hours
while the problem lasts, and one more email says when it is over.

| Warning | Means |
|---|---|
| `TargetDown` | Something stopped answering |
| `ServerMemoryHigh` | Memory is more than 85% full |
| `ApplicationNotHealthy` | Argo CD says an application is not healthy |
| `ServerDiskFilling` | The server's main disk is more than 85% full |
| `Watchdog` | Always on, on purpose, and never emailed. See below |

## When the server cannot send its own warning

A dead server cannot send an email. So the server sends a **heartbeat**: a small web request (a
"ping") to [Healthchecks.io](https://healthchecks.io), a service outside the server. When the pings
stop, that service sends the email. This is called a **dead man's switch**.

| Heartbeat | Sent | Silence means |
|---|---|---|
| Server | Every 5 minutes, by the `Watchdog` warning | The server, Prometheus or Alertmanager stopped, or a warning email could not be sent |
| Backup | Each night, only after the backup is uploaded | Last night's backup failed or never ran |

Neither one opens the website from outside, so a problem at Cloudflare or with the domain would be
missed. A free uptime monitor (a service that visits the site every few minutes) covers that.

## Turn on the emails (once)

Do this **before** the change reaches `main`. Without the Secret, Alertmanager waits and Argo CD
shows `monitoring` as not healthy.

1. In Healthchecks.io, create a free account and two checks:

   | Check | Period | Grace (how late is allowed) |
   |---|---|---|
   | Portfolio server | 5 minutes | 15 minutes |
   | Portfolio backup | 1 day | 3 hours |

2. In Resend, create an API key with **Sending access** only.
3. Save both, from the repository root, with the tunnel up. It asks for each value and does not
   show the secret ones:

   ```bash
   bash infra/scripts/create-alert-secret.sh
   ```

4. Release the usual way (branch, `staging`, then `main`).
5. Send yourself a test. This starts a made-up warning, which ends by itself after about 5 minutes:

   ```bash
   kubectl -n monitoring exec deploy/alertmanager -- amtool alert add TestEmail --annotation=summary="This is only a test" --alertmanager.url=http://localhost:9093
   ```

   An email should arrive within a minute. If not:
   `kubectl -n monitoring logs deploy/alertmanager`.

If the Secret changes later: `kubectl -n monitoring rollout restart deployment/alertmanager`.

Numbers are kept for **3 days** and start again if Prometheus restarts.

## Look at it

**The first command needs Grafana switched on** (see "Grafana is off"). The dashboards are not on the public internet. Make a temporary link from the laptop (tunnel up,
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
and node-exporter about 25 MB. Alertmanager used about 31 MB in a local test. Prometheus grows with use. Check with:

```bash
kubectl top nodes
```

If the server stays above 80%, it is time for a bigger one.

## Turning it on (for a rebuild)

1. Check memory with `kubectl top nodes`.
2. Create the Grafana login: `bash infra/scripts/create-grafana-secret.sh`, and the email settings:
   `bash infra/scripts/create-alert-secret.sh`.
3. Release the usual way (branch, `staging`, then `main`).
4. `kubectl -n argocd get applications` should show `monitoring` as Synced and Healthy.

After changing Prometheus' or Alertmanager's settings, raise `config-version` in the same pull
request (in `20-prometheus.yaml` or `25-alertmanager.yaml`). The pod then restarts by itself.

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
| Alertmanager | The program that sends Prometheus' warnings |
| Heartbeat, ping | A small web request that says "I ran and it worked" |
| Dead man's switch | A service that raises the alarm when an expected ping does not arrive |
| Grace | How late a ping may be before the alarm |
| Uptime monitor | An outside service that keeps visiting the site and warns when it does not answer |

## What was tested

On 23 December 2026, on a temporary local cluster with a made-up mailbox and a made-up heartbeat
service (shorter waiting times than the real ones):

- Stopping node-exporter sent a warning email, and starting it again sent the "resolved" email.
- The server heartbeat arrived at every interval.
- With a wrong email key, the warning could not be sent and the heartbeat stopped, as intended.

Not tested yet: a real email through Resend, and Healthchecks.io itself.

## Check yourself

1. Which program collects, and which draws?
2. Why can nobody on the internet see my dashboards?
3. If the whole server stops, who sends the email, and how does it know?
