# 08 · The application: from a commit to a running website

> **Kind: Learn.** Where this fits: [map of all the docs](../README.md).

**Code to review** (click to open the real files):

- Images: [Dockerfile](../../Dockerfile) · [build-image.yml](../../.github/workflows/build-image.yml) · [02-docker.md](02-docker.md)
- Manifests: [10-configmap.yaml](../../infra/charts/portfolio/templates/10-configmap.yaml) · [20-migrate-job.yaml](../../infra/charts/portfolio/templates/20-migrate-job.yaml) · [30-deployment.yaml](../../infra/charts/portfolio/templates/30-deployment.yaml) · [40-service.yaml](../../infra/charts/portfolio/templates/40-service.yaml) · [50-ingress.yaml](../../infra/charts/portfolio/templates/50-ingress.yaml) · [60-networkpolicy.yaml](../../infra/charts/portfolio/templates/60-networkpolicy.yaml)
- Secrets: [create-portfolio-secrets.sh](../../infra/scripts/create-portfolio-secrets.sh)
- Visitor IP: [client-ip.ts](../../src/lib/client-ip.ts) · [middleware.ts](../../src/middleware.ts)
- Health check and database: [health/route.ts](../../src/app/api/health/route.ts) · [schema.prisma](../../prisma/schema.prisma) · [migration_lock.toml](../../prisma/migrations/migration_lock.toml)

Docs 01 to 06 built the platform: server, Kubernetes, HTTPS, GitOps, database. This
doc puts the website itself on it.

**What you will learn:** how a code change becomes a container image, how that image
reaches the cluster, how the database tables get created, where secrets live, and how
to read each manifest file.

> **Status: live** on `oluwabamiseomolaso.com.ng`. Sections 1 to 8, 10 and 11 describe how it works now.
> Section 9 is the record of the first deployment, on the test address, in October 2026.

---

## 1. The big picture

```mermaid
flowchart LR
  DEV["You: merge a pull request"] --> GH["GitHub: staging branch"]
  GH --> CI["GitHub Actions<br/>build-image.yml"]
  CI -->|"push images"| GHCR[("GHCR<br/>image registry")]
  GH -->|"watches"| ARGO["ArgoCD"]
  ARGO -->|"applies manifests"| K8S["k3s cluster"]
  GHCR -->|"cluster pulls<br/>the image"| K8S
  subgraph K8S2["namespace: portfolio"]
    MIG["Job: migrate<br/>(runs first)"] --> WEB["Deployment: website"]
  end
  K8S --- K8S2
  WEB --> PG[("Postgres<br/>namespace: postgres")]
```

Two separate things happen, and it helps to keep them apart:

| Step | Who | What it produces |
|---|---|---|
| **Build** | GitHub Actions | Two container images in the registry, tagged with the commit |
| **Deploy** | ArgoCD | The cluster running the version named in git |

Building does **not** deploy. A release changes the image named in
`infra/charts/portfolio/values.yaml`. The release app (a bot) writes that change for you, and you
approve it into `main` ([release runbook](runbooks/03-release-and-rollback.md)). That makes
every release a reviewed, reversible git change (a rollback is a revert).

## 2. The two images

| Image | Built from Dockerfile target | Job |
|---|---|---|
| `cloudportfoliowebsite` | `runner` | The Next.js website. Runs as user `nextjs` (1001) |
| `cloudportfoliowebsite-migrator` | `migrator` | Runs `prisma migrate deploy` once, then exits. Runs as user `node` (1000) |

**Why two?** The website image is deliberately small and contains no database tooling.
The migrator carries the tools needed to change the database, but only runs briefly.
Keeping them apart means the always-on, internet-facing container has less in it.

**Tags.** An image is named `ghcr.io/<owner>/<name>:sha-<first 7 characters of the
commit>`. The manifests also name the image's **digest** (a fingerprint of its contents),
so the cluster runs exactly what was built. `latest` is avoided because nobody can tell
which version it is.

**`NEXT_PUBLIC_*` values** (site URL, reCAPTCHA *site* key, analytics ID) are baked
into the browser code when the image is built, because browsers cannot read the
cluster's settings. They are public by design, so they are GitHub repository
*variables*, not secrets. Changing one means building a new image.

## 3. What happens on a release, step by step

```mermaid
sequenceDiagram
  autonumber
  participant G as git (main)
  participant A as ArgoCD
  participant N as Namespace and config
  participant J as Migrate Job
  participant D as Deployment
  participant I as Ingress
  G->>A: A manifest changed (new image tag)
  A->>N: Wave -2, -1: namespace, ConfigMap
  A->>J: Wave 0: run migrations
  J-->>A: Completed (tables up to date)
  A->>D: Wave 1: roll out new pods, Service
  D-->>A: Ready (health check passes)
  A->>I: Wave 2: Ingress and certificate
```

**Sync waves** are numbers on the manifests (`argocd.argoproj.io/sync-wave`). ArgoCD
applies lower numbers first and waits for each wave to be healthy before the next.
That guarantees the database is migrated **before** the new website version starts.

## 4. The files, explained

All in `infra/charts/portfolio/templates/`. Numbers are just reading order. The images, replicas and
resources are filled in from [values.yaml](../../infra/charts/portfolio/values.yaml): the folder is a
Helm chart ([guide 14](14-helm.md)).

| File | What it is | Key idea |
|---|---|---|
| `00-namespace.yaml` | A folder for the website | Label `pod-security...: restricted` makes Kubernetes reject any pod that runs as root |
| `10-configmap.yaml` | Non-secret settings | `HOSTNAME: 0.0.0.0` lets the Service reach the app inside the pod |
| `20-migrate-job.yaml` | Creates/updates tables | An ArgoCD **hook**; `backoffLimit: 6` retries, because a brand-new pod can be blocked from the database for a second or two by the network policy (doc 07) |
| `30-deployment.yaml` | Keeps the website running | See below |
| `40-service.yaml` | Stable internal address | Port 80 forwards to the container's 3000 |
| `50-ingress.yaml` | Hostname to Service, plus the HTTPS certificate | The `cert-manager.io/cluster-issuer` annotation requests the certificate (doc 05) |
| `60-networkpolicy.yaml` | Who may connect | Deny everything, then allow only Traefik, on port 3000 |
| `70-cleanup-cronjob.yaml` | Deletes old visitor records every night | See "Deleting old visitor records" below |

### Reading the Deployment

| Line | Meaning |
|---|---|
| `replicas: 1` | One copy. A second would only use more of the 4 GB |
| `maxUnavailable: 0`, `maxSurge: 1` | During an update, start the new copy first, and only remove the old one once the new one is ready: no downtime |
| `preStop: sleep 10` | The old copy waits 10 seconds before stopping, so the front door stops sending it visitors first (without this, a release could show one `502` error) |
| `runAsNonRoot`, `runAsUser: 1001` | Never root |
| `allowPrivilegeEscalation: false`, `capabilities: drop: [ALL]` | The process cannot gain extra powers |
| `readOnlyRootFilesystem: true` | The app cannot modify its own files, so an attacker cannot plant code |
| `emptyDir` at `/tmp` and `/app/.next/cache` | The only writable spots: throwaway folders that vanish with the pod |
| `envFrom` | Loads every key of the ConfigMap and the Secret as environment variables |
| `livenessProbe` | "Is it alive?" If it keeps failing, Kubernetes restarts the pod |
| `readinessProbe` | "Ready for visitors?" No traffic arrives until it passes |
| `requests` / `limits` | The memory it is promised / the most it may use (512 MiB). A leak is stopped here instead of starving the whole server |

> **What the health check proves:** `/api/health` only proves the web process answers.
> It does not check the database. That is fine for "restart if dead"; it would be wrong
> for "stop sending traffic if the database is down", which is why it is not used that
> way.

### Deleting old visitor records

When the newsletter form refuses a sign-up, the site notes the visitor's IP address, email address
and browser, to spot repeated attempts. Personal data should not be kept for longer than it is
needed, so a **CronJob** (Kubernetes' timer for repeating work) deletes it at 03:47 UTC every night:

| Records | Table | Deleted |
|---|---|---|
| Refused sign-ups | `failed_attempts` | After 30 days |
| Temporary blocks | `blacklisted_ips` | Once they have expired. Blocks with no end date stay |

A deleted record can still be inside a nightly backup for up to 30 more days, because that is how
long backups are kept (doc 07).

Run it now, and read what it did:

```bash
kubectl -n portfolio create job --from=cronjob/delete-old-visitor-data cleanup-by-hand
kubectl -n portfolio logs -f job/cleanup-by-hand
```

Tested on 23 December 2026 against a throwaway database: a 31-day-old record and an expired block
were deleted; a 29-day-old record, an active block and an endless block stayed.

## 5. Secrets: where they live and how they get there

```mermaid
flowchart LR
  YOU["You, typing at hidden prompts"] --> SCR["create-portfolio-secrets.sh"]
  PGS[("Secret postgres-credentials<br/>already in the cluster")] -->|"app password read"| SCR
  SCR -->|"kubectl apply"| SEC[("Secret portfolio-secrets<br/>namespace portfolio")]
  SEC -->|"envFrom"| POD["Website pod"]
  CM["ConfigMap<br/>non-secret settings"] -->|"envFrom"| POD
```

The repository is public, so no secret value may ever be in git. Three smaller Secrets are made
the same way: `portfolio-media` (image storage, doc 11), `portfolio-webhooks` (the key that
checks Resend's delivery reports) and `portfolio-access` (lets the site check Cloudflare Access
itself, doc 10, section 8). The Secret is created
by hand, once, with `infra/scripts/create-portfolio-secrets.sh`.

| Key in the Secret | What it is | Where it comes from |
|---|---|---|
| `DATABASE_URL` | Address and password of the database | Built from the existing database Secret (you are not asked again) |
| `JWT_SECRET` | Signs admin login sessions | Generated randomly by the script |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The admin login for `/admin` | You choose |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Sending email (contact form, newsletter) | Your Resend account |
| `CONTACT_EMAIL` | Where contact messages go | You |
| `REDIS_URL` | Rate limiting store | Your Redis Cloud account |
| `RECAPTCHA_SECRET_KEY` | Verifies the contact form is used by a human | Google reCAPTCHA (the *secret* key, not the site key) |

### Reading the script's bash

| Line | What it does |
|---|---|
| `set -euo pipefail` | Stop at the first error, treat unset variables as errors, and fail a pipeline if any part fails |
| `kubectl config current-context` check | Refuses to run against the wrong cluster |
| `base64 -d` | Kubernetes stores Secret values base64-encoded (an encoding, not encryption); this decodes the stored password |
| `urllib.parse.quote` | A password with `@` or `/` would break the connection address; this escapes it |
| `openssl rand -base64 48` | 48 random bytes, so a 64-character key |
| `read -rs -p` | `-s` hides typing, `-r` keeps backslashes literal. Nothing goes to shell history |
| `mktemp`, `chmod 600`, `trap 'rm -f' EXIT` | A private temporary file that is always deleted, even on error |
| `--dry-run=client -o yaml \| kubectl apply -f -` | Create **or** update: safe to run again |

A Kubernetes Secret is only as private as access to the cluster. Encryption of Secrets at
rest is switched on (doc 04).

## 6. Run it (you do these)

1. **Merge the pull request** that adds these files. ArgoCD notices and starts syncing.
   It will wait on the missing Secret; that is expected.
2. **Create the secrets** (from the repo root):

   ```bash
   export KUBECONFIG=~/.kube/hetzner-portfolio.yaml
   kubectl config current-context        # must print: hetzner-portfolio
   bash infra/scripts/create-portfolio-secrets.sh
   ```

3. **Watch it come up:**

   ```bash
   kubectl -n portfolio get pods -w      # the migrate pod Completes, then the website goes 1/1 Running
   kubectl -n portfolio get certificate  # READY True once HTTPS is issued (about a minute)
   ```

4. Open `https://oluwabamiseomolaso.com.ng`.

> The old `hello` test page used the same hostname, so it is removed in the same change.
> Two Ingresses cannot share one hostname.

## 7. The visitor's IP address

**The problem.** Behind Cloudflare, Traefik and the built-in load balancer, the app saw
the cluster's internal address (`10.42.0.1`) for every visitor. The app's rate limiting
counts requests per address, so all visitors shared one allowance, and audit logs
recorded a proxy chain instead of a person.

**The fix has two halves that only work together:**

```mermaid
flowchart LR
  V["Visitor<br/>203.0.113.7"] --> CF["Cloudflare<br/>sets CF-Connecting-IP<br/>= 203.0.113.7"]
  CF -->|"only Cloudflare's<br/>ranges get through"| FW["Hetzner firewall"]
  FW --> APP["App reads<br/>CF-Connecting-IP"]
  X["Anyone else<br/>(forged header)"] -.-x|"dropped"| FW
```

| Half | Where | What it does |
|---|---|---|
| App | `src/lib/client-ip.ts` | One helper, used by the rate limiter and every audit log. It reads `CF-Connecting-IP` first. Cloudflare overwrites this header, so a visitor cannot forge it *through* Cloudflare |
| Firewall | `modules/firewall`, prod env | Ports 80 and 443 accept only Cloudflare's published ranges, so a visitor cannot skip Cloudflare and send the header themselves |

**Why not `X-Forwarded-For`?** Cloudflare *appends* the real address to that header, so
a visitor can put a fake one first (`1.2.3.4, <real>`). Taking the first entry would let
anyone pick their own rate-limit bucket. It is kept only as a fallback for running the
app without Cloudflare (local development).

**Consequences to remember**
- Every DNS record that points at this server must be **proxied** (orange cloud).
  A DNS-only (grey cloud) record would now be unreachable.
- Cloudflare's address list is read when you run `terraform plan/apply`. If Cloudflare
  adds a range, the next plan shows it. Run a plan occasionally.
- Visiting the server's IP address directly no longer works. That is intended.

> **Status: verified** (section 9).

## 8. When things go wrong

| Symptom | Likely cause |
|---|---|
| Pods `CreateContainerConfigError` | `portfolio-secrets` does not exist yet: run the script |
| Migrate Job fails repeatedly | Wrong `DATABASE_URL`, or the database is down: `kubectl -n portfolio logs job/portfolio-migrate` |
| `ImagePullBackOff` | The image tag does not exist, or the package is not public |
| Website pod `CrashLoopBackOff` | `kubectl -n portfolio logs deploy/portfolio`: usually a missing or short `JWT_SECRET` (needs 32+ characters) |
| No `AUDIT` lines after an admin change | The pod was replaced since the change (section 11) |
| `OOMKilled` | Hit the 512 MiB limit: check `kubectl top pods -A` |
| Certificate stays `False` | `kubectl -n portfolio describe certificate portfolio-tls` and see doc 05 |
| ArgoCD shows `OutOfSync` for the Namespace | Harmless: the script created it first; sync once |
| Migrate Job fails with `P3005 The database schema is not empty` | The database already has tables Prisma did not create (we hit this: the doc 07 `smoke_test` table). Drop the leftovers, or "baseline" a real existing database |
| Sync hangs on `waiting for completion of hook batch/Job/portfolio-migrate` | A hook Job was deleted by hand mid-sync and is stuck `Terminating` on ArgoCD's finalizer. Remove it: `kubectl -n portfolio patch job portfolio-migrate --type merge -p '{"metadata":{"finalizers":null}}'`, then clear the stale operation: `kubectl -n argocd patch application portfolio --type merge -p '{"operation":null}'`. Better habit: never delete a hook Job by hand; fix the cause and let ArgoCD re-run it |

## 9. Verified results

Seen working on 2 October 2026:

| Check | Result |
|---|---|
| Migration Job | `Completed` in 7 seconds; **15 tables** created in the `portfolio` database |
| Website pod | `1/1 Running`, ready in about 130 ms; uses about 40 MiB of memory |
| ArgoCD | `portfolio`, `postgres`, `root` all `Synced` and `Healthy` |
| HTTPS certificate | `portfolio-tls` `READY True` about a minute after the sync (Let's Encrypt, via Cloudflare DNS-01) |
| Live site | `/` , `/blog`, `/admin` and `/api/health` all answer HTTP 200 over HTTPS |
| Node memory | about 66 percent of 4 GB with ArgoCD, Postgres and the site running |

### What went wrong the first time (and why it is worth reading)

1. **The migration failed with `P3005`.** The database was not empty: it still held the
   `smoke_test` table from the backup test in doc 07. Prisma refuses to run migrations
   against a database it did not set up, because it cannot know what is in there. We
   dropped the test table (it held one test row) and the migration then succeeded.
   Lesson: a database meant for the app should hold nothing else.
2. **The sync then hung.** We had deleted the failed Job by hand while ArgoCD was
   waiting on it. ArgoCD puts a finalizer on hook Jobs and kept waiting for a Job that
   could not finish deleting. Clearing the finalizer and the stale operation fixed it
   (commands in section 8).
3. **`kubectl` timed out** before any of this: our home IP had changed again. That is how
   an allow-list behaves; see `runbooks/01-my-ip-changed.md` and the private tunnel (doc 12).

### The visitor IP fix (3 October 2026)

| Check | Result |
|---|---|
| Terraform plan | `0 to add, 1 to change, 0 to destroy`: only the HTTP and HTTPS rules changed, to 22 Cloudflare ranges (15 IPv4, 7 IPv6). SSH and the Kubernetes API rules were not in the plan |
| Site through the domain | `/`, `/blog`, `/api/health` all HTTP 200 after the apply |
| Server reached directly by IP | HTTPS and HTTP both **time out** (curl exit 28) |
| SSH and `kubectl` | Still work (admin rules untouched) |
| Real visitor address recorded | An invalid newsletter signup writes a row to `failed_attempts`. The row held the public IP of the machine that sent the request (it matched `curl -4 https://ifconfig.me`), not the cluster address `10.42.0.1`. The test row was deleted afterwards |

**How to repeat the last check:** send one request with an invalid email to
`/api/newsletter/subscribe`, read the newest `failed_attempts` row, compare its
`ip_address` to `curl -4 https://ifconfig.me`, then delete the row. (Do not paste your
own address into the docs: this repository is public.)

### End-to-end tests on the test site (3 October 2026)

Testing the real site by hand found three problems the automated tests had not.

| Test | Result |
|---|---|
| Contact form email | Arrives |
| Newsletter signup email | Arrives |
| Rate limit on the contact form (limit: 5 per hour) | **Never blocked.** 15 real submissions and then 8 more test requests all went through |
| Signing up the same email again | **Sent a new welcome email every time**, and quietly replaced the person's unsubscribe links |
| Contact form on the home page | There was none: the section only offered a copy-email button and social links |

**Bug 1: the rate limiter never blocked (found by testing the live site).**
The limiter keeps its counts in Redis. After each request it asked Redis how many
recent requests this visitor had made, and read the answer as `results[1]?.[1]`. That is
how a *different* Redis library (`ioredis`) formats its answer, as `[error, value]`
pairs. This app uses the `redis` package, which returns the plain values:
`[removed, count, added, expire]`. So `results[1]` was a number, `number[1]` is
`undefined`, and the count was always 0: every visitor was always "under the limit".
The unit tests had been written with the same wrong format, so they passed.
*Fix:* read `results[1]` directly, change the tests to the real format. *How to know
the test is honest:* the over-limit test fails against the old code.

**Bug 2: repeat newsletter signups.** The route always did an "upsert" and then sent
emails. For an email already on the list that meant another welcome email, another
notification to you, a counter bump, and, worst, **new tokens**, which invalidated the
unsubscribe and preferences links in the email the person had already received. With
bug 1 as well, anyone could flood a stranger's inbox through the form. *Fix:* look the
email up first. If it is active, return the same success reply as a new signup (so the
form cannot be used to find out who is subscribed) and do nothing else. People who
unsubscribed before can still re-subscribe.

**Bug 3 (a design gap): no visible contact form.** The redesigned home page offered only
"Copy email". We added a **Send a message** button to the existing `/contact` page.

**Verified after the fix:** 7 of 8 rapid contact requests were answered `429 Too Many
Requests` with `retry-after: 3600` (the eighth line printed nothing, a display hiccup in
the test script). Before the fix none were blocked.

**Lessons**
1. *A mock that copies your own wrong assumption proves nothing.* The tests passed
   because they mocked the shape the code expected, not the shape the library returns.
   When you mock a library, take the shape from its documentation or a real response.
2. *Test the behaviour, not just the wiring.* "Send 8 requests, expect some to be
   blocked" found in a minute what the unit tests missed.
3. *Blocked requests still count.* The limiter records every attempt, including
   rejected ones, so hammering the form keeps you blocked longer. After testing it you
   may be locked out of your own form for up to an hour.

## 10. When an outside service does not answer

The site leans on services it does not run. One that refuses a connection is easy: the
call fails at once. The awkward one accepts the connection and then says nothing, and
without a limit the visitor waits with it. So each call below has a **timeout**: after a
set time we stop waiting and treat it as a failure.

| Service | How long we wait | What happens then |
|---|---|---|
| Google reCAPTCHA (checks a form is used by a human) | 5 seconds | The visitor is told the check did not pass and can try again |
| Resend, confirmation email for a newsletter sign-up | 10 seconds | "We could not send the confirmation email. Please try again in a few minutes." |
| Resend, welcome email and the note to the owner | 10 seconds each | The subscription is still confirmed; the failure is only logged |
| Resend, domain screens in the admin | 10 seconds a call (setting up makes two) | The admin sees an error message |
| Resend, sending a newsletter | 30 seconds an email (doc 10) | That person is recorded as failed and the send carries on; you can choose them again |
| Cloudflare R2 (stores uploaded images and CVs) | 5 seconds to connect, 30 seconds for an answer, per try | The storage library tries again a couple of times, so the admin can wait well over a minute before the upload fails |
| Redis (counts requests for the rate limits) | 2 seconds, connecting included | The count moves into the website's own memory; the visitor notices nothing else |

**Redis gets a circuit breaker.** Almost every form and admin request asks Redis for a
count, so waiting 2 seconds each time would still be slow. After one failure the site
throws that connection away and leaves Redis alone for 60 seconds, then tries a new one.
Limits still apply during that time. They are counted in memory, starting from zero, and
are forgotten if the pod restarts.

The times are constants in the code: `security.ts`, `resend.ts`, `storage.ts` and
`redis-client.ts`, all in `src/lib/`.

## 11. The audit log

These admin actions each write one line: creating, editing or deleting a blog post or a
project, and creating, editing or sending a newsletter. The line says who did it, what was
done, to which item, from which address and browser, and when.

```text
AUDIT {"userId":"<id>","userEmail":"admin@example.com","action":"blog_post_updated",...}
```

To read it:

```bash
kubectl -n portfolio logs deployment/portfolio | grep AUDIT
```

| Part | Meaning |
|---|---|
| `kubectl -n portfolio logs deployment/portfolio` | Print what the website has written since its pod started |
| `grep AUDIT` | Keep only the audit lines |

**Its limit: this is not a permanent record.** The lines live in the pod's log. When the
pod is replaced (every release does this) they are gone, and a very long log is trimmed
from the old end. Keeping them would mean writing them to the database or to a log store.

**One trap.** The production build removes `console.log` from the code, so these lines
are written with `console.info`, which `next.config.js` is told to keep. A test guards
that setting.

## 12. Glossary

- **Timeout:** the longest we wait for an answer before giving up and calling it a failure.
- **Circuit breaker:** after a service fails, stop calling it for a while instead of making
  every request find out again; then try once more.
- **Audit log:** a record of who changed what, and when.
- **Pod:** one running copy of the website in the cluster.
