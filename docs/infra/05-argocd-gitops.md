# 05 · Argo CD and GitOps

**After this page you can explain:** what GitOps is, how my changes reach the server without me
touching it, what the status words mean, and how to open the dashboard.

---

## 1. The idea: git is the truth

Without Argo CD, I am the delivery service: I edit a file, then remember to apply it. If I forget,
or change the server by hand, the files and reality disagree and nobody notices.

**Argo CD** is a program on the server that does the delivery and keeps checking:

```mermaid
flowchart LR
  ME["I edit files and<br/>open a pull request"] --> GIT["GitHub<br/>what should be running"]
  GIT -->|"checked about every 3 minutes"| ARGO["Argo CD<br/>on the server"]
  ARGO -->|"compares"| LIVE["What is really running"]
  ARGO -->|"if different, fix it"| LIVE
```

Working this way is called **GitOps**. What I get:

| Benefit | Meaning |
|---|---|
| A record | The git history shows every change, who and why |
| Review first | Changes arrive through pull requests |
| Self-repair | A change made by hand on the server is undone |
| Recovery | Rebuild the cluster, point Argo CD at git, and the programs come back |
| A dashboard | Shows what is running and whether it matches |

Programs come back from git. **Data and passwords do not**: they need the database backup and the
secrets to be created again.

## 2. Where each tool stops

```mermaid
flowchart TB
  TF["Terraform<br/>creates the server"] --> AN["Ansible<br/>sets it up and installs k3s"]
  AN --> AR["Argo CD<br/>installed once, by hand"]
  AR -->|"installs and keeps in step"| APPS["Database, website, monitoring"]
```

## 3. How it is arranged: one root, several apps

An **Application** tells Argo CD: "take the files in this folder and keep them applied". I apply one
by hand, called **root**. Root watches a folder and creates all the others.

```mermaid
flowchart TB
  ME["Applied by hand:<br/>root-app.yaml"] --> ROOT["root"]
  ROOT --> P["portfolio project<br/>the fence"]
  ROOT --> A["portfolio<br/>the website"]
  ROOT --> D["postgres<br/>the database"]
  ROOT --> M["monitoring"]
```

```
infra/k8s/
├─ argocd/
│  ├─ root-app.yaml              applied by hand
│  └─ applications/
│     ├─ 00-project.yaml         the fence
│     ├─ portfolio.yaml
│     ├─ postgres.yaml
│     └─ monitoring.yaml
├─ apps/                         the files each application applies
│  ├─ portfolio/
│  ├─ postgres/
│  └─ monitoring/
├─ cert-manager/                 applied by hand (section 9)
├─ hello/                        the early test page, kept for the lesson
└─ ops/                          one-off jobs, such as the restore test
```

To add an application, add a file to `applications/` and merge it.

### The fence (an AppProject)

It limits what the applications may do: read only this repository, write only to the listed
namespaces, and create no server-wide objects except namespaces and storage volumes. So a bad change
cannot reach the system's own parts.

### The sync settings

| Setting | Meaning |
|---|---|
| `automated` | Apply changes without being asked |
| `prune: true` | If I **delete** a file from git, **delete** the thing from the cluster |
| `selfHeal: true` | Undo changes made by hand |
| `resources-finalizer` | "Deleting the application deletes its contents." The website and database applications deliberately do **not** have this |

## 4. Which branch it follows

Argo CD follows **`main`**. So a merge to `main` **is** a deployment.

1. A feature branch goes into `staging` through a pull request, and checks run.
2. If website files changed, GitHub builds two **images** (the packaged program) for that change.
3. A bot opens a small **release pull request** into `staging` naming those images, and merges it
   when its checks pass.
4. A **promote pull request** takes `staging` to `main`. I approve and merge it.
5. Argo CD notices and updates the server.

Details: [release and rollback](runbooks/03-release-and-rollback.md).

Two catches:

- Argo CD only sees what is **on GitHub**, not what is on my laptop.
- `root-app.yaml` was applied by hand, so changing it in git does nothing until it is applied again:
  `kubectl apply -f infra/k8s/argocd/root-app.yaml`.

**History:** while I was building this server, `main` still held my old AWS website, so Argo CD
followed a branch called `develop`. On 3 October 2026 everything moved to `main`, and `staging`
replaced `develop`.

## 5. Installing it

Done once, in a terminal where `hetzner` has been run:

```bash
kubectl config current-context        # must print: hetzner-portfolio
kubectl create namespace argocd
kubectl apply -n argocd --server-side --force-conflicts \
  -f https://raw.githubusercontent.com/argoproj/argo-cd/v3.5.3/manifests/install.yaml
kubectl -n argocd get pods -w
```

The version is fixed (`v3.5.3`). `--server-side` is needed because the install file is too big for
the ordinary method. Wait until the pods say `Running`, then press Ctrl-C.

| Pod | Job |
|---|---|
| `argocd-server` | The dashboard |
| `argocd-repo-server` | Fetches the files from GitHub |
| `argocd-application-controller` | Compares and applies |
| `argocd-redis` | Short-term memory |
| `argocd-applicationset-controller`, `argocd-dex-server`, `argocd-notifications-controller` | Extras I do not use |

**What it cost me:** the server went from about 1.0 GB of memory in use to about 2.1 GB, out of 4.
If memory gets tight, switch off the extras:

```bash
kubectl -n argocd scale deploy argocd-dex-server argocd-notifications-controller --replicas=0
```

## 6. Opening the dashboard

It is **not** on the public internet, on purpose: Argo CD can change anything on the server. I reach
it through a temporary link from my laptop:

```bash
kubectl -n argocd port-forward svc/argocd-server 8080:443
```

Leave that running and open `https://localhost:8080`. The browser warns about the certificate,
because it is Argo CD's own. Log in as `admin`.

On a new install, read the first password, change it in the dashboard (**User Info**, **Update
Password**), save it in a password manager, then delete the first one:

```bash
kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d; echo
kubectl -n argocd delete secret argocd-initial-admin-secret
```

### If I forget the password

I control the cluster, so I can set a new one. Argo CD stores only a scrambled form of it (a
**bcrypt hash**):

```bash
read -s -p "New Argo CD password: " NEWPW; echo
HASH=$(htpasswd -nbBC 10 "" "$NEWPW" | tr -d ':\n' | sed 's/\$2y/$2a/')
kubectl -n argocd patch secret argocd-secret -p "{\"stringData\": {\"admin.password\": \"$HASH\", \"admin.passwordMtime\": \"$(date +%FT%T%Z)\"}}"
unset NEWPW HASH
```

`read -s` hides the typing. `htpasswd` scrambles it. `passwordMtime` signs out old sessions. If the
login is still refused, run `kubectl -n argocd rollout restart deploy argocd-server` and start the
link again.

## 7. Handing over to git

The only file applied by hand:

```bash
kubectl apply -f infra/k8s/argocd/root-app.yaml
kubectl -n argocd get applications
```

Soon you should see `root`, `portfolio`, `postgres` and `monitoring`, each `Synced` and `Healthy`.
The website and database also need their secrets and storage first
([page 06](06-postgres.md) and [page 07](07-the-application.md)).

## 8. Proof that it works

I tested this with the early test page, `hello`, in October 2026.

| Experiment | What happened |
|---|---|
| **Self-repair:** I raised the copies from 1 to 3 by hand | Two seconds later Argo CD removed the extra two |
| **Change through git:** I merged a change to 2 copies | Applied 81 seconds after the merge |
| **Undo through git:** I merged the reverse | Applied 33 seconds after the merge |
| **Delete through git** | Removing an application's file removes the application (`prune`) |

The delay is usually up to about three minutes, because Argo CD checks on a timer. **Refresh** in
the dashboard removes the wait.

## 9. What Argo CD does not manage

| Thing | How it is managed |
|---|---|
| cert-manager and the certificate issuers | Applied by hand ([page 04](04-domain-and-https.md)) |
| Argo CD itself | Installed by hand |
| Passwords and keys | Created by hand with scripts. They **never** go in git |

## 10. Reading the status words

Argo CD answers two separate questions: **does it match git?** and **is it working?**

| Word | Meaning |
|---|---|
| Synced | Matches git |
| OutOfSync | Differs from git |
| Healthy | Running properly |
| Progressing | Still starting or updating |
| Degraded | Something is failing |
| Missing | In git but not on the server |
| Unknown | Argo CD cannot tell |
| Sync failed | Kubernetes refused the change: read the message |

## 11. When things go wrong

| Symptom | Cause and fix |
|---|---|
| Install fails with `metadata.annotations: Too long` | `--server-side` was left out |
| Argo CD pods `Pending` or `OOMKilled` | Out of memory: `kubectl top nodes` |
| The dashboard link fails | Is the `port-forward` still running? If 8080 is busy, use `9090:443` |
| `app path does not exist` | The files are not on `main` yet |
| `destination ... not permitted` | The namespace is missing from `00-project.yaml` |
| `violates PodSecurity "restricted"` | The pod needs safer settings |
| An application is `Degraded` | `kubectl -n <namespace> get pods`, then `describe` the failing one |
| My hand-made change keeps disappearing | That is self-repair. Change it in git |

## 12. Safety notes

- Treat the Argo CD login like full control of the server.
- The repository is **public**, so Argo CD needs no password to read it. Never put a secret in it.
- The fence limits the damage a mistaken change can do.
- Merging to `main` deploys. Read what you are approving.

## 13. Cost

Nothing, apart from memory.

## 14. What comes next

[Page 06](06-postgres.md): the database.

## Check yourself

1. What happens if you change the running website by hand?
2. Which branch decides what is live?
3. What is the difference between "Synced" and "Healthy"?
