# 00 · Architecture overview: how everything fits together

Read this first. It explains the whole system in pictures, then each numbered doc
(01, 02, 03, ...) zooms into one part.

> **How to see the diagrams.** They are written in Mermaid, which GitHub draws
> automatically. In VS Code, install the extension **"Markdown Preview Mermaid
> Support"** and open the Markdown preview. Section 1 also has a plain-text
> picture that always works.

**The system today** is drawn below. Everything in it is running.

![Architecture of the platform](../images/architecture.png)

(The editable source is `docs/diagrams/architecture.mmd`.)

---

## 1. The big picture

The goal: a portfolio site that runs on infrastructure that is described entirely
in code, so it can be rebuilt from scratch, and whose cost stays small.

Plain-text picture (always visible):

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

| Part | Job | Why we chose it |
|---|---|---|
| **Cloudflare** | Holds the domain's DNS, shields and speeds up the site, does the visitor's HTTPS | Free, and hides the server's real address |
| **Hetzner firewall** | Drops unwanted traffic before it reaches the server | Runs outside the server, so a mistake on the server cannot switch it off |
| **Server** | The one machine everything runs on | Cheap; one node is enough for a portfolio |
| **k3s** | Runs and supervises containers | A real Kubernetes, small enough for 4 GB |
| **Traefik** | Receives web traffic and sends it to the right app | Bundled with k3s |
| **cert-manager** | Gets and renews HTTPS certificates automatically | No manual certificate renewals |
| **Data disk** | Holds the database files, separate from the server | The server can be rebuilt without losing data |

## 2. What path does a visitor's request take?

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

Steps 2 to 9 happen in a fraction of a second. The path was first proven with a test page
(doc 04); the real website now answers it.

## 3. How the system gets built: who creates what

Everything is created by code, in layers. Each layer uses the one below it.

```mermaid
flowchart TB
  subgraph L1["Layer 1: Terraform, doc 01. Creates the THINGS"]
    T1["Server, disk, firewall, private network"]
    T2["DNS records in Cloudflare"]
  end
  subgraph L2["Layer 2: Ansible, doc 02. Sets up the INSIDE of the server"]
    A1["Admin user, SSH lock-down"]
    A2["Updates, fail2ban, disk mount"]
  end
  subgraph L3["Layer 3: Kubernetes, doc 03. Runs the apps"]
    K1["k3s, Traefik"]
    K2["cert-manager, then the app and database"]
  end
  L1 --> L2 --> L3
```

| Tool | Talks to | Remembers | Think of it as |
|---|---|---|---|
| Terraform | Hetzner and Cloudflare APIs | A state file in Cloudflare R2 | The builder who puts up the house |
| Ansible | The server over SSH | Nothing (checks each time) | The person who furnishes the rooms |
| kubectl and Kubernetes | The k3s API on port 6443 | The cluster's own database | The manager who keeps the apps running |

## 4. Where changes come from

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

You run Ansible and `kubectl` from your laptop. Terraform changes are planned by the CI
pipeline and applied after your approval. ArgoCD watches git and deploys the apps by
itself, so a change to the repo is the only way a change reaches the cluster. That
idea is called **GitOps**.

## 5. Who may connect to what (the firewall)

```mermaid
flowchart LR
  CFL["Cloudflare's address ranges only"] -->|"80 and 443"| S["Server"]
  I["The whole internet"] -->|"ping"| S
  T["The private tunnel<br/>WireGuard, UDP"] -->|"SSH and kubectl inside it"| S
  M["Allowed IP addresses<br/>(fallback)"] -->|"22 and 6443"| S
  X["Everyone else, on any other port"] -.-x|"dropped"| S
```

| Port | Used for | Who may reach it |
|---|---|---|
| 80 | Web (redirected to HTTPS) | Cloudflare only |
| 443 | Web over HTTPS | Cloudflare only |
| 51820 (UDP) | The WireGuard tunnel | Anyone can send to it, but only known keys get a reply (doc 11) |
| 22 | SSH (key only, no root, no passwords) | The allowed addresses (`admin_cidrs`), or through the tunnel |
| 6443 | Kubernetes API (`kubectl`) | The allowed addresses (`admin_cidrs`), or through the tunnel |
| Everything else | Nothing | Dropped |

A second layer exists on the server itself: SSH accepts keys only, and fail2ban bans
addresses that keep failing. Layers matter: if one fails, another still protects.

> **Why web ports are Cloudflare-only:** visitors must come through Cloudflare, so
> nobody can talk to the server directly and the visitor-address header
> (`CF-Connecting-IP`) can only come from Cloudflare (doc 07, section 7). Terraform
> reads Cloudflare's published ranges, so they stay current when you run it. **Every
> DNS record for this server must stay proxied (orange cloud)**: a grey-cloud
> record would be unreachable.

> **Day to day, use the tunnel.** Then a change of home IP does not matter. If the tunnel
> breaks, see [runbook 01](runbooks/01-my-ip-changed.md).

## 6. Where is each piece of state kept?

State is the thing you cannot recreate from code, so it is the thing to protect.

| What | Where it lives | If lost |
|---|---|---|
| Terraform's record of what it built | Cloudflare R2 bucket | Terraform forgets the servers exist |
| Database data | The data disk | The site's content (so: back it up) |
| Cluster Secrets | The server (encrypted) | Re-create them |
| Your SSH key, kubeconfig, API tokens | Your laptop and password manager | Make new ones |
| All the code | Git | Nothing: it is the rebuild recipe |

Everything else (the server, the cluster, the apps) is **disposable**: it can be
destroyed and rebuilt from code. That is the point of the whole design.

## 7. Cost shape

| Item | Cost shape |
|---|---|
| Server and data disk | Billed hourly while they exist (also when powered off) |
| Public IPv4 address | Possibly billed on top; check the console |
| Cloudflare (DNS, CDN, TLS) | Free plan |
| Cloudflare R2 (Terraform state) | Free tier |
| Let's Encrypt certificates | Free |
| Redis Cloud | Existing free tier |

Check current Hetzner prices in the console; we do not quote numbers from memory.

## 8. Reading order

1. **00** this page
2. **01** Terraform on Hetzner: the server, firewall, disk, state
3. **02** Ansible: lock down and prepare the server
4. **03** k3s: Kubernetes, and a test page
5. **04** Domain and HTTPS: DNS, certificates, Cloudflare
6. **05** ArgoCD and GitOps: git becomes the only way a change reaches the cluster
7. **06** PostgreSQL on the data disk, with nightly backups to R2 and a tested restore
8. **07** the application: images, migrations, secrets, deploy
9. **08** the cut-over: how the real domain was moved to the new site
10. **09** how the site is organised and where each piece of content lives
11. **10** images and CVs: uploads and storage
12. **11** the WireGuard tunnel
13. **12** monitoring
