# 06 · The database (PostgreSQL) and its backups

**After this page you can explain:** where my data lives, who may reach it, how it is backed up,
and how I know a backup works.

---

## 1. Why a database is special

Most programs can be thrown away and started again with nothing lost. A **database** holds the
information itself: posts, messages, subscribers. So three questions matter:

1. Where does the data **live**, so it survives a restart?
2. **Who** may reach it?
3. How do I **get it back** if something goes wrong?

On my old setup Amazon ran the database for a monthly fee. Now I run **PostgreSQL** myself on my
server, so backups are my job.

## 2. The picture

```mermaid
flowchart LR
  APP["The website"] -->|"allowed"| DB["PostgreSQL<br/>pod: postgres-0"]
  CJ["Nightly backup job<br/>02:17 UTC"] -->|"allowed"| DB
  DB --> DISK[("Data disk<br/>/srv/data/postgres")]
  CJ -->|"copy, check, upload"| R2[("Cloudflare R2<br/>portfolio-db-backups")]
```

## 3. Where the data lives

The data must outlive the program. This is the chain from the real disk to the database:

```mermaid
flowchart TB
  A["Hetzner disk, 10 GB<br/>made by Terraform"] --> B["Connected at /srv/data<br/>by Ansible"]
  B --> C["Folder /srv/data/postgres<br/>owned by user 999, private"]
  C --> D["PersistentVolume<br/>the cluster's record of that folder"]
  D --> E["PersistentVolumeClaim<br/>the database's request for it"]
  E --> F["Seen by the database as its data folder"]
```

| Term | Meaning |
|---|---|
| PersistentVolume | A piece of storage the cluster knows about |
| PersistentVolumeClaim | A program's request to use it |
| `Retain` | If the claim is deleted, **keep the data** |
| `nodeAffinity` | The folder is on one machine, so the database must run there |
| Owner `999`, mode `0700` | PostgreSQL runs as user 999 and refuses to start unless the folder is its own and private. Ansible sets this |

## 4. How the database runs

### 4.1 A StatefulSet

A **StatefulSet** is Kubernetes' way of running programs that keep data. The pod always has the
same name (`postgres-0`) and gets the same storage back. There are extra tools that manage
databases automatically (**operators**), but with one server I chose the simple form, so I can see
every part.

### 4.2 Important settings

| Setting | Why |
|---|---|
| `postgres:17.11-bookworm` | A fixed version. A surprise major upgrade could make the data unreadable |
| `replicas: 1` | One database |
| `max_connections=50`, `shared_buffers=128MB` | Modest, to share a small server |
| Memory 256 MB guaranteed, 512 MB maximum | It cannot starve the rest |
| `terminationGracePeriodSeconds: 60` | Time to shut down cleanly |

Kubernetes also runs three health checks:

| Check | Question | If it fails |
|---|---|---|
| Startup | Has first-time setup finished? | Keep waiting (up to 150 seconds) |
| Readiness | Can it take requests? | Stop sending it requests |
| Liveness | Is it alive? | Restart it |

### 4.3 Locked down

The database does not run as the all-powerful user, cannot gain extra powers, and has special
system powers removed. Kubernetes refuses to create the pod otherwise.

### 4.4 Two logins

| Login | Used by | Can do |
|---|---|---|
| `postgres` | Me and the backup job | Everything |
| `portfolio_app` | The website | Only its own database, `portfolio` |

If the website were ever broken into, the attacker would hold the smaller login. A setup script
creates it **only the first time**, on an empty disk.

### 4.5 Who may connect

A **NetworkPolicy** is a rule about which pods may talk to which. Mine blocks everything coming
into the database, then allows two callers: the website and the backup jobs.

## 5. Backups

### 5.1 Every night

At 02:17 UTC a **CronJob** (a timed task):

1. copies out the logins and settings,
2. copies out the database (a **dump**),
3. **checks** the dump can be read,
4. uploads both files to a separate store in Cloudflare R2.

```mermaid
sequenceDiagram
  autonumber
  participant J as Backup job
  participant DB as Database
  participant R as R2 store
  J->>DB: copy the data out
  DB-->>J: the data
  J->>J: can the copy be read?
  Note over J: if not, stop. Nothing is uploaded
  J->>R: upload to daily/
```

Because the check comes first, a broken copy is never uploaded.

### 5.2 What kind of backup

It is a **logical** backup: the data written out in a form PostgreSQL can load again. It is easy to
check and works across versions. It is taken once a day.

### 5.3 Why a separate store

A backup in the same place as the original is not a backup. R2 is outside the server and outside
Hetzner. The backup store has its **own key**, which cannot touch Terraform's store.

A rule in R2 deletes copies older than **30 days**. The backup job itself never deletes, so a fault
in it cannot remove good copies.

### 5.4 Testing a restore

A backup counts only once it has been restored. `infra/k8s/ops/restore-test.yaml` fetches the
newest copy, loads it into a **practice** database, counts what is in it, then throws the practice
database away. The live data is never touched. I run it when I choose.

## 6. Passwords: made by hand, never in git

| Secret (in the cluster) | Holds | Used by |
|---|---|---|
| `postgres-credentials` | The two database passwords | Database and backup job |
| `r2-backup` | The backup store's key, address and name | Backup job and restore test |

Make strong passwords with letters and digits only, and save them in a password manager:

```bash
openssl rand -hex 24
```

## 7. Setting it up, step by step

### Step A: the backup store

In Cloudflare, under **R2 Object Storage**:

1. Create a private bucket called `portfolio-db-backups`.
2. In its settings add a **lifecycle rule**: delete files under `daily/` after 30 days.
3. Create an API token with **Object Read & Write** for this bucket **only**.
4. Save the key ID and secret in a password manager.

### Step B: the data folder

From `infra/ansible`:

```bash
ansible-playbook playbooks/01-bootstrap.yml -u bamise
ssh -i ~/.ssh/hetzner_portfolio bamise@<server-ip> "sudo ls -ld /srv/data/postgres"
```

The folder should be owned by `999` and start with `drwx------`.

### Step C: let Argo CD create it

Once the files are on `main`:

```bash
kubectl -n argocd get applications          # postgres appears
kubectl -n postgres get pods
```

The pod waits with `CreateContainerConfigError` until the passwords exist. That is expected.

### Step D: create the secrets

The database passwords:

```bash
read -rsp "Postgres superuser password: " PGPW; echo
read -rsp "App password: " APPPW; echo
kubectl -n postgres create secret generic postgres-credentials \
  --from-literal=postgres-password="$PGPW" --from-literal=app-password="$APPPW"
unset PGPW APPPW
```

For the backup key, first save it in the Mac Keychain, under names of its own:

```bash
security add-generic-password -U -a "$USER" -s portfolio-r2-backup-key-id -w
security add-generic-password -U -a "$USER" -s portfolio-r2-backup-secret -w
```

Then create the secret from the Keychain, with nothing pasted:

```bash
kubectl -n postgres create secret generic r2-backup \
  --from-literal=access-key-id="$(security find-generic-password -a "$USER" -s portfolio-r2-backup-key-id -w)" \
  --from-literal=secret-access-key="$(security find-generic-password -a "$USER" -s portfolio-r2-backup-secret -w)" \
  --from-literal=endpoint="https://<your-account-id>.r2.cloudflarestorage.com" \
  --from-literal=bucket=portfolio-db-backups
```

The pod starts by itself within about a minute.

### Step E: check the database

```bash
kubectl -n postgres exec postgres-0 -- psql -U postgres -c '\l'
```

`portfolio` should be listed, owned by `portfolio_app`.

### Step F: take a backup now

```bash
kubectl -n postgres create job --from=cronjob/db-backup db-backup-manual-1
kubectl -n postgres get pods -w        # wait for Completed
kubectl -n postgres logs job/db-backup-manual-1 -c dump
kubectl -n postgres logs job/db-backup-manual-1 -c upload
kubectl -n postgres delete job db-backup-manual-1
```

You should see two files uploaded to `daily/`.

### Step G: test the restore

```bash
kubectl apply -f infra/k8s/ops/restore-test.yaml
kubectl -n postgres logs -f job/restore-test -c restore
kubectl -n postgres delete job restore-test
```

Look for **`RESTORE TEST PASSED`**.

### Step H: prove data survives a crash

```bash
kubectl -n postgres delete pod postgres-0
kubectl -n postgres get pods -w
```

A new `postgres-0` starts on the same storage, with the data still there.

### Step I: prove strangers are blocked

```bash
kubectl run nettest --rm -it --restart=Never --image=postgres:17.11-bookworm -- \
  pg_isready -h postgres.postgres.svc.cluster.local -t 5
```

The answer should be `no response`.

### What I saw on the first run (2 October 2026)

| Test | Result |
|---|---|
| First start | The website's login and database were created. About 35 MB of memory when idle |
| First backup | Failed at first (see below), then took about 20 seconds |
| Restore test | Passed |
| Crash test | The data survived |
| Stranger test | Blocked |

## 8. Reading the messages

| You see | Meaning |
|---|---|
| `accepting connections` | The database is up |
| `rejecting connections` | Starting or stopping |
| `no response` | Nothing answered: down, wrong address, or blocked |
| `no attempt` | The command was typed wrongly |
| `CreateContainerConfigError` | A secret is missing |
| `Init:Error` | The copy step failed: `kubectl logs <pod> -c dump` |
| `Completed` | A job finished |
| `password authentication failed` | Wrong password |
| `could not translate host name` | Wrong service or namespace name |

## 9. When things go wrong

| Symptom | Cause and fix |
|---|---|
| Pod stays `Pending` | `kubectl get pv,pvc -A` should say `Bound`. Check `10-storage.yaml` |
| `data directory ... has wrong ownership` | Run step B again |
| `directory exists but is not empty` | Look at what is in the folder **before** deleting anything |
| Website login or database missing | The setup script only runs on an empty disk |
| Pod `OOMKilled` | It hit the memory maximum: `kubectl top pods -n postgres` |
| Backup `Init:Error` with `connection timed out` | The pod lacks the label `app=db-backup` |
| Upload says `AccessDenied` | The key does not cover the bucket, or the address is wrong |
| Upload fails on a checksum | Keep the two `AWS_*_CHECKSUM` settings in the job |
| `ImagePullBackOff` | Wrong version name, or no connection to the image store |
| Argo CD says `not permitted` | Check `00-project.yaml` |

### A problem I hit: "Connection refused" from the backup

The first backup failed three times although the database was healthy. I ruled things out one at a
time:

| Checked | Result |
|---|---|
| Is the database running and listening? | Yes |
| Does its address point at it? | Yes |
| Does the backup pod have the right label? | Yes |
| With a temporary "allow everything" rule? | It connected, so the **network rule** was involved |
| From a pod that had been running a few seconds? | It connected with the real rules |

**Cause:** the cluster needs a second or two to learn about a **new** pod. The backup tried to
connect immediately and was refused.

**Fix:** the backup and restore jobs now **wait until the database answers**, for up to two
minutes.

**Lessons:** a refusal between pods is often a network rule. Remove any temporary "allow" rule
straight away. Anything that connects at start-up should retry.

## 10. Things to remember

| Task | Warning |
|---|---|
| Changing the website's database password | Change it **inside** the database too (`ALTER ROLE portfolio_app PASSWORD '...';`), and in the secret |
| Major upgrade (17 to 18) | Never just change the number. Copy the data out, start fresh, load it back. Minor upgrades are fine |
| Deleting files from git | The storage is protected: `Prune=false`, `Retain`, and no cascade delete |
| Disk space | `df -h /srv/data`. The disk can grow but never shrink |

## 11. Safety notes

- Only the website and backup jobs can connect.
- The website uses the smaller login.
- Passwords are never in git.
- Backups contain all the data, so their store is private with its own key.

## 12. Cost

The database uses part of the server. The backups are tiny and fit R2's free allowance.

## 13. What comes next

[Page 07](07-the-application.md): the website itself.

## Check yourself

1. Why is the data on a separate disk?
2. Why does the website not use the `postgres` login?
3. How do I know last night's backup is any good?
