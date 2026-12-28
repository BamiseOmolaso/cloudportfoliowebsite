# To-do list

> **Kind: Plan.** Where this fits: [map of all the docs](../README.md).

What is left to do, in rough priority order. Tick items as they finish and keep this file
honest: it is the shared memory of the project.

**Legend:** `[ ]` to do · `[~]` in progress · `[x]` done

---

## Pick up here (state on 5 December 2026)

Written so that a person or another AI agent can continue without the earlier conversation.
Read [CLAUDE.md](../../CLAUDE.md) and [DESIGN-GUIDE.md](../DESIGN-GUIDE.md) first. If something
is broken or a check is red, follow [docs/troubleshooting/](../troubleshooting/README.md).

### Where things stand

- **The live site** (https://oluwabamiseomolaso.com.ng) runs on Hetzner k3s. ArgoCD follows
  the `main` branch. On 5 December the apps `root`, `portfolio`, `postgres` and `monitoring`
  were Synced and Healthy.
- **What is running:** `kubectl -n portfolio get pods -o jsonpath='{..image}'`.
- **Releases:** feature branch, `staging`, `main`. The release app builds the image, merges its
  own release pull request into `staging` and opens the promote pull request. The owner approves
  and merges that one into `main`, which deploys ([runbook 03](runbooks/03-release-and-rollback.md)).
- **Monitoring:** Prometheus and Grafana are live ([doc 13](13-monitoring.md)). Email
  warnings are built and need their Secret first ([how](13-monitoring.md#turn-on-the-emails-once)).
- **Access:** WireGuard tunnel ([doc 12](12-wireguard.md)). Use the Hetzner kubectl context.

### To do

Security tasks are not listed here, because this repository is public. The owner keeps them
privately. Do not add them to this repository.

| Priority | Task |
|---|---|
| 1 | **Upload a test image** in Admin, Media (checks the updated storage library) |
| 2 | **Rehearse a rollback** and record it in the table in runbook 03 |
| 3 | Pin `ubuntu-latest` to a fixed version in the workflows |
| Later | **Error reports with Sentry** (a service that collects errors and emails you). Plan: free plan, EU storage, server only so visitors' browsers load nothing new; include the errors the code already catches and logs; strip names, emails, messages, cookies and IP addresses before sending; keep the DSN (the address errors are sent to) in a Secret; add Sentry to the privacy policy |
| Later | **Send newsletters through a job queue** (a saved waiting list of jobs). Today the website sends them itself, so a restart part-way stops the sending and leaves the issue marked "sending", which blocks a retry. Plan: pg-boss (keeps the queue in our PostgreSQL) and a small worker, one job per subscriber, checking `newsletter_sends` and using a Resend idempotency key so nobody gets an issue twice. Do this before running more than one copy of the website |
| Later | Adopt cert-manager under ArgoCD; restore into the live database and after a full rebuild; run `infra/k8s/ops/restore-test.yaml` monthly |
| Later | Real testimonials and checking the skill levels shown on the site |
| Later | Decide about incoming mail and the old hosting (doc 09, section 10) |
| Owner | Hetzner cost figure, GCP logo, subscriber first names, your own blog posts |

Keep **Cloudflare Access off `/api/webhooks`**, so Resend's delivery reports get through.
Older notes and finished items are in this file's git history.

### Learn system design with this site

Exercises for the owner, in order. An AI helper should guide, not do them. "Practice" means on a
laptop or in a separate project with made-up data, never on the live site.

| Done | Exercise | Where | You can explain it when |
|---|---|---|---|
| [ ] | **Measure first:** load test a local copy with k6 | Practice | You can state its latency (time per request) and throughput (requests per second) |
| [ ] | **Indexes:** run `EXPLAIN ANALYZE` on a query with and without its index | Practice | You can show which one reads fewer rows, and why |
| [ ] | **Caching:** cache one public page, then clear the copy when its text is edited | Practice, then live | You can show a cache miss, a hit and an invalidation |
| [ ] | **Job queue and worker:** the newsletter task in the list above | Practice, then live | You can stop the worker part-way and nobody gets an email twice |
| [ ] | **Stateless app and load balancing:** run two copies and watch requests take turns | Practice | You can stop one copy and the site still answers |
| [ ] | **Several nodes:** build a three-node local cluster with k3d and stop one node | Practice | You can say what kept running, what moved and what did not |
| [ ] | **Read replica:** add one to a practice PostgreSQL | Practice | You can demonstrate replication lag |
| [ ] | **Kustomize and a real staging site:** one base, two overlays, a separate database | Practice, then decide | You can change staging without touching live |
| [ ] | **Microservice:** split out analytics, and compare the extra work with the benefit | Practice | You can argue for and against the split |
| [ ] | **Sharding and consistent hashing:** write a small script that adds a fifth shard to four | Practice | You can show how many keys move with each method |
| [ ] | **AWS version:** draw this site on ECS with Fargate and on EKS, with RDS | Paper | You can choose one and defend the cost |

### Things that went wrong before (so they are not repeated)

- **`TF_VAR_ADMIN_CIDRS`** (GitHub secret) must be a JSON list such as `["203.0.113.7/32"]` and
  must match the real firewall, or the infra Plan check fails. Set it with
  `gh secret set TF_VAR_ADMIN_CIDRS` and paste at the prompt (shell quoting strips the quotes).
  Never approve the infra Apply job unless the plan shows no unexpected firewall change.
- Run the **type-check again after every edit**: the production build and CI check route
  signatures that local tests do not.
- **Format only the files you touched** (Prettier reformatted unrelated files before).
- Never use a command that deletes a path held in a variable; the safety check blocks it.
- Branch and repository changes that are hard to undo (deleting branches, bulk-dismissing
  alerts, rewriting settings) need the owner's explicit yes first.
- **An automatic safety check** blocks the AI from merging to `main`, dismissing security alerts
  and writing cluster-wide rules. Do not look for a way around it; tell the owner what is
  needed and let them do it or add a permission rule.
- A red check with "The job was not acquired by Runner" is a GitHub outage
  (https://www.githubstatus.com), not your change: re-run later. A Dependabot PR that was
  opened before a fix on `staging` can be refreshed with `gh pr update-branch <number>`.
- Read the real error first ([troubleshooting guide](../troubleshooting/README.md)); several
  "failures" here were an outside service or a stale branch, not the code.

### How the owner likes to work

- Ask before opening or merging pull requests; bundle related changes; commit work freely.
- **Never add `Co-Authored-By` or "Generated with" lines** to commits or pull request text.
- Explain every term and abbreviation in plain language, in chat and in the docs.
- Secrets are typed at hidden prompts and never pasted into chat or committed.
- Keep the existing look of the site and admin (see the design guide); Cloudflare Analytics stays on.
