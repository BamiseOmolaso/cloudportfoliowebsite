# 00 · The big picture: how everything fits together

> **Kind: Learn.** Where this fits: [map of all the docs](../README.md).

**Code to review** (click to open the real files):

- Terraform: [envs/prod/main.tf](../../infra/terraform/envs/prod/main.tf)
- Ansible: [01-bootstrap.yml](../../infra/ansible/playbooks/01-bootstrap.yml) · [03-k3s.yml](../../infra/ansible/playbooks/03-k3s.yml)
- Delivery: [root-app.yaml](../../infra/k8s/argocd/root-app.yaml) · [portfolio.yaml](../../infra/k8s/argocd/applications/portfolio.yaml) · [build-image.yml](../../.github/workflows/build-image.yml) · [release.sh](../../scripts/release.sh)
- Apps: [30-deployment.yaml](../../infra/charts/portfolio/templates/30-deployment.yaml) · [40-statefulset.yaml](../../infra/k8s/apps/postgres/40-statefulset.yaml) · [Dockerfile](../../Dockerfile)
- Diagram source: [architecture.mmd](../diagrams/architecture.mmd)

Read this after [Start here](../START-HERE.md). It shows the whole system in pictures. Pages 01
onwards each explain one part. Everything drawn here is running today.

![Architecture of the platform](../images/architecture.png)

(To edit the picture, change `docs/diagrams/architecture.mmd`. The other diagrams are written in
**Mermaid**, a way of drawing with text. GitHub shows them automatically.)

---

## 1. The big picture

My goal: a website on a server that is **described completely in files**, so I can rebuild it from
nothing, at a small cost.

```
 Visitor ──HTTPS──► Cloudflare ──HTTPS──► [Hetzner cloud firewall]
 (browser)          (DNS, CDN, TLS)                  │
                                                     ▼
 ┌─────────────── Hetzner Cloud project "portfolio" ───────────────────┐
 │  Server "portfolio-prod-node"  (Ubuntu 24.04, 2 vCPU / 4 GB)        │
 │  ┌───────────────────── k3s (Kubernetes) ────────────────────────┐  │
 │  │  Traefik (front door) ──► Next.js app ──► PostgreSQL          │  │
 │  │  cert-manager (HTTPS certificates)                            │  │
 │  │  Prometheus + Grafana (monitoring)                             │  │
 │  └───────────────────────────────────────────────────────────────┘  │
 │  Data disk (10 GB) mounted at /srv/data  ◄── database files         │
 └──────────────────────────────────────────────────────────────────────┘
                                                     │
                                     Redis Cloud (rate limiting) [existing]
```

The same thing as a diagram:

```mermaid
flowchart LR
  V["Visitor's browser"] -->|"HTTPS"| CF["Cloudflare<br/>DNS, CDN, TLS"]
  CF -->|"HTTPS, ports 80 and 443"| FW["Hetzner cloud firewall"]

  subgraph HZ["Hetzner Cloud project: portfolio"]
    FW --> TR
    subgraph NODE["Server: portfolio-prod-node, Ubuntu 24.04"]
      subgraph K3S["k3s, a small Kubernetes"]
        TR["Traefik<br/>the front door"]
        CM["cert-manager<br/>HTTPS certificates"]
        APP["Next.js app"]
        PG["PostgreSQL"]
        MON["Prometheus and Grafana"]
        TR --> APP
        APP --> PG
      end
      VOL[("Data disk<br/>/srv/data")]
    end
  end

  APP --> RD["Redis Cloud<br/>rate limiting"]
  PG --- VOL
```

### What each part is for

| Part | In everyday words | Why I chose it |
|---|---|---|
| **Cloudflare** | Stands in front of the site: answers for the web address and passes visitors on | Free, and hides the server's real address |
| **Hetzner firewall** | A filter that drops unwanted connections | It sits outside the server, so a mistake on the server cannot switch it off |
| **Server** | The one rented computer that runs everything | Cheap, and one is enough for a portfolio |
| **k3s** | A small version of Kubernetes, a supervisor for programs | Real Kubernetes that fits on a 4 GB machine |
| **Traefik** | The receptionist: sends each request to the right program | Comes with k3s |
| **cert-manager** | Gets and renews the certificates behind the padlock (HTTPS) | I never renew them by hand |
| **Data disk** | A separate disk holding the database files | The server can be replaced without losing them |

## 2. What happens when someone visits

```mermaid
sequenceDiagram
  autonumber
  participant B as Visitor's browser
  participant D as Cloudflare DNS
  participant C as Cloudflare edge
  participant F as Hetzner firewall
  participant T as Traefik
  participant A as App pod

  B->>D: Where is oluwabamiseomolaso.com.ng?
  D-->>B: Cloudflare's address (the real server IP stays hidden)
  B->>C: HTTPS request (encrypted hop 1)
  C->>F: HTTPS request (encrypted hop 2)
  F->>T: Allowed: port 443 is open to Cloudflare's addresses only
  T->>A: Routes by hostname (an Ingress rule)
  A-->>T: The page
  T-->>C: The page
  C-->>B: The page
```

The first path was proven with a test page at `test.oluwabamiseomolaso.com.ng`
([page 04](05-domain-and-https.md)). The website reads the visitor's real address from a
label Cloudflare adds, `CF-Connecting-IP` ([page 07](08-the-application.md)).

In words: the visitor asks where the site is, and gets **Cloudflare's** address, not mine. Cloudflare
passes the request through the firewall to Traefik, which hands it to the website. The page goes
back the same way. This takes a fraction of a second.

## 3. Who builds what

Three tools, in layers. Each one needs the layer above it to exist first.

```mermaid
flowchart TB
  subgraph L1["Layer 1: Terraform, doc 01. Creates the THINGS"]
    T1["Server, disk, firewall, private network"]
    T2["DNS records in Cloudflare"]
  end
  subgraph L2["Layer 2: Ansible, doc 03. Sets up the INSIDE of the server"]
    A1["Admin user, SSH lock-down"]
    A2["Updates, fail2ban, disk mount"]
  end
  subgraph L3["Layer 3: Kubernetes, doc 04. Runs the apps"]
    K1["k3s, Traefik"]
    K2["cert-manager, then the app and database"]
  end
  L1 --> L2 --> L3
```

| Tool | What it does | Talks to | Think of it as |
|---|---|---|---|
| **Terraform** | Creates the server, disk, firewall and web address records | Hetzner and Cloudflare | The builder who puts up the house |
| **Ansible** | Sets up the inside of the server | The server, over SSH (a secure remote login) | The person who furnishes the rooms |
| **Kubernetes** | Keeps the programs running | Its own control point on the server | The manager who runs the house |

Terraform keeps a record of what it built (its **state**) in Cloudflare R2, a file store.

## 4. How changes arrive

```mermaid
flowchart LR
  ME["You, on your laptop"] -->|"git push, pull request"| GH["GitHub repository"]
  GH --> CI["GitHub Actions<br/>checks, then plan"]
  CI -->|"after your approval"| TF["Terraform apply"]
  TF -->|"API"| HC["Hetzner Cloud"]
  TF -->|"API"| CFD["Cloudflare DNS"]
  TF -.->|"state file"| R2[("Cloudflare R2")]
  ME -->|"SSH"| ANS["Ansible"] -->|"configures"| SRV["Server"]
  ME -->|"kubectl"| API["k3s API"]
  GH -->|"ArgoCD watches the repo and deploys"| ARGO["ArgoCD"]
  ARGO --> API
```

| Change to | How it gets applied |
|---|---|
| The server, firewall or DNS | GitHub shows a **plan** (a preview). I approve, then Terraform applies it |
| Settings inside the server | I run Ansible from my laptop |
| The website and other programs | **Argo CD** watches the `main` branch and updates the cluster by itself |

The last idea is called **GitOps**: the files in `main` say what should be running, and a tool makes
it so. I do not change the running programs by hand.

## 5. Who may connect

```mermaid
flowchart LR
  CFL["Cloudflare's address ranges only"] -->|"80 and 443"| S["Server"]
  I["The whole internet"] -->|"ping"| S
  T["The private tunnel<br/>WireGuard, UDP"] -->|"SSH and kubectl inside it"| S
  M["Allowed IP addresses<br/>(fallback)"] -->|"22 and 6443"| S
  X["Everyone else, on any other port"] -.-x|"dropped"| S
```

| Port (a numbered door) | Used for | Who may use it |
|---|---|---|
| 80 | Web, redirected to the secure version | Cloudflare only |
| 443 | Secure web (HTTPS) | Cloudflare only |
| 51820 (UDP) | The private tunnel, WireGuard | Anyone can send to it, but only known keys get a reply ([page 11](12-wireguard.md)) |
| 22 | Remote login (SSH): keys only, no root, no passwords | Through the tunnel, or from allowed addresses (`admin_cidrs`) |
| 6443 | Controlling Kubernetes (`kubectl`) | Through the tunnel, or from allowed addresses (`admin_cidrs`) |
| Everything else | Nothing | Dropped (ping is allowed) |

On the server itself there is a second guard: SSH accepts keys only, and **fail2ban** blocks
addresses that keep failing.

- Visitors **must** come through Cloudflare. So every DNS record for this server stays "proxied"
  (the orange cloud). A grey-cloud record would not work.
- Day to day I use the tunnel, so a new home internet address does not matter. If the tunnel breaks,
  follow [runbook 01](runbooks/01-my-ip-changed.md).

## 6. What must not be lost

Most of the system can be rebuilt from the files. These cannot, so they are what to protect.

| What | Where it lives | If it is lost |
|---|---|---|
| Terraform's record of what it built | Cloudflare R2 | Terraform forgets the server exists |
| Database data | The data disk, with a nightly backup | The site's content is gone, back to the last backup |
| Passwords and keys used by the programs | On the server | Create them again |
| My SSH key, cluster login file and access tokens | My laptop and password manager | Make new ones |
| The code | Git and GitHub | It is the recipe for rebuilding, so keep it safe |

## 7. What costs money

| Item | Cost |
|---|---|
| Server and data disk | Charged by the hour while they exist, even when switched off |
| Public internet address | May be charged on top |
| Cloudflare (web address, protection, R2 file store) | Free plan |
| Certificates (Let's Encrypt) | Free |
| Redis Cloud (counts requests to stop abuse) | Free plan |

Check current prices in the Hetzner console.

## 8. Reading order

| Page | Subject |
|---|---|
| **00** | This page |
| [01](01-terraform-hetzner.md) | Terraform: creating the server |
| [02](02-docker.md) | Docker: the container images |
| [03](03-ansible-harden-server.md) | Ansible: locking the server down |
| [04](04-k3s-kubernetes.md) | Kubernetes, and a first test page |
| [05](05-domain-and-https.md) | The web address and HTTPS |
| [06](06-argocd-gitops.md) | Argo CD and GitOps |
| [07](07-postgres.md) | The database and its backups |
| [08](08-the-application.md) | The website itself |
| [09](09-domain-cutover.md) | Moving the real address to the new server |
| [10](10-site-structure-and-content.md) | Where each piece of content lives |
| [11](11-images-and-media.md) | Pictures and CVs |
| [12](12-wireguard.md) | The private tunnel |
| [13](13-monitoring.md) | Watching the system |
| [18](18-reliability-target.md) | How reliable the site promises to be |

To bring the whole thing back after a loss, follow the [rebuild runbook](runbooks/04-rebuild-from-nothing.md).

## Check yourself

1. Why does a visitor never learn the server's real address?
2. Which tool creates the server, and which one sets up its inside?
3. Name two things that cannot be rebuilt from the files.
