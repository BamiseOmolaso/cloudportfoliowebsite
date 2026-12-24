# 02 · Docker: what we built and how to work with it

This doc explains the container images the website runs in, how they are built, scanned
and signed, and how to run them and the local database on your laptop. It comes before
Ansible because everything after it (the cluster, ArgoCD, the release flow) runs these images.

**Use it when** you want to understand the images, build one locally, run the local
database, or work out why an image build or your local Docker setup is failing (section 7).
Other problems are collected in `runbooks/02-troubleshooting-log.md`; the release steps are
in `runbooks/03-release-and-rollback.md`.

New words:

- **Docker** is a tool that packs a program and everything it needs into one sealed bundle
  that runs the same on any machine.
- An **image** is that bundle, frozen: a read-only recipe result. A **container** is an image
  that is running. (Image is to container as a program file is to a running program.)
- A **Dockerfile** is the text recipe for building an image, one instruction per line.
- A **layer** is the result of one Dockerfile instruction. Docker saves layers and reuses
  them when nothing above them changed, which makes rebuilds fast.
- A **multi-stage build** is a Dockerfile with several `FROM` lines. Each is a **stage**. Later
  stages copy only what they need from earlier ones, so build tools never reach the final image.
- A **target** is the stage you ask Docker to stop at (`--target runner`).
- A **registry** is a storage place for images. Ours is **GHCR** (GitHub Container Registry,
  `ghcr.io`). A **digest** is the fingerprint of an image's contents (`sha256:...`); a **tag**
  (`sha-8f7b6c4`) is only a movable label.
- **Docker Compose** runs several containers from one file (`docker-compose.yml`).
- A **volume** is storage that outlives a container, so database data survives a restart.

---

## 1. What we did, and why

**Code to review:** [Dockerfile](../../Dockerfile) · [docker-compose.yml](../../docker-compose.yml) · [.dockerignore](../../.dockerignore) · [build-image.yml](../../.github/workflows/build-image.yml)

Docker shows up in three separate places. Keeping them apart removes most confusion.

| Where | What it is | Used for |
|---|---|---|
| `Dockerfile` | Recipe for the **production images** | Built in GitHub Actions, run on the Hetzner cluster |
| `docker-compose.yml` | A **local Postgres** container | Development on your laptop only |
| `build-image.yml` | The pipeline that builds, scans, signs and publishes | Every website change on `staging` |

```mermaid
flowchart LR
  dockerfile["Dockerfile<br/>multi-stage"] --> pipeline["build-image.yml<br/>GitHub Actions"]
  pipeline -->|"scan, sign, push"| registry["GHCR registry<br/>ghcr.io"]
  registry -->|"pulled by digest"| cluster["k3s cluster on Hetzner"]
  compose["docker-compose.yml"] --> localdb["Local Postgres<br/>laptop only"]
```

The choices, and the reason for each:

| Choice | Why |
|---|---|
| **Multi-stage build** | Compilers, dev dependencies and source stay in throwaway stages. The final image holds only what is needed to run. Smaller means faster to pull and less for an attacker or a scanner to find |
| **Alpine base image** (`node:20-alpine`) | A very small Linux. Fewer packages, fewer vulnerabilities |
| **Base image pinned by digest** (`@sha256:...`) | A tag like `node:20-alpine` can be re-pointed to different contents tomorrow. A digest cannot, so the build is repeatable |
| **Two images, not one** | The website (`runner`) has no database tooling. The migrator (`migrator`) has it, runs for a few seconds, and exits. The always-on, internet-facing container therefore has less in it |
| **Run as a non-root user** (`nextjs` 1001, `node` 1000) | If the app were ever taken over, the attacker is not root inside the container |
| **npm deleted from the final images** | npm is only needed to build. The site runs with `node`. Removing it dropped about 35 scanner findings in code the site never loads |
| **`NEXT_PUBLIC_*` as build arguments** | These values are written into the browser JavaScript at build time. They are public by design, so they are not secrets (see section 5) |
| **`HEALTHCHECK` on `/api/health`** | Docker can tell "the process is running" apart from "the site actually answers" |
| **Tagged `sha-<commit>`, never `latest`** | Nobody can tell which version `latest` is. A commit tag always means the same thing |

## 2. The Dockerfile, stage by stage

**Code to review:** [Dockerfile](../../Dockerfile), by stage: [base](../../Dockerfile#L2) · [deps](../../Dockerfile#L5) · [builder](../../Dockerfile#L19) · [NEXT_PUBLIC build args](../../Dockerfile#L29) · [migrator-deps](../../Dockerfile#L47) · [migrator](../../Dockerfile#L59) · [runner](../../Dockerfile#L74) · [npm removed](../../Dockerfile#L97) · [non-root user](../../Dockerfile#L99) · [HEALTHCHECK](../../Dockerfile#L106) · [start command](../../Dockerfile#L109)

```mermaid
flowchart TD
  base["base<br/>node 20 alpine, pinned"] --> deps["deps<br/>npm ci, install packages"]
  deps --> builder["builder<br/>prisma generate, then npm run build"]
  base --> migdeps["migrator-deps<br/>only prisma and the prisma client"]
  migdeps --> migrator["migrator<br/>runs prisma migrate deploy, then exits"]
  builder --> runner["runner<br/>the website, node server.js"]
```

| Stage | Job | Reaches production? |
|---|---|---|
| `base` | The pinned Node 20 Alpine image everything starts from | Yes (as the foundation) |
| `deps` | Copies `package.json`, `package-lock.json` and `prisma/`, then `npm ci` | No |
| `builder` | Copies the source, runs `prisma generate`, bakes in the `NEXT_PUBLIC_*` values, runs `npm run build` | No (only its output is copied) |
| `migrator-deps` | Installs just `prisma` and `@prisma/client`, at the exact versions in `package-lock.json` | No |
| `migrator` | Small image whose command is `prisma migrate deploy` | Yes, as a one-off Job |
| `runner` | Copies the standalone Next.js build, static files and Prisma client; removes npm; switches to user `nextjs`; starts `node server.js` | Yes, as the website |

Order matters for speed. The Dockerfile copies `package.json` and runs `npm ci` **before**
copying the rest of the source. Packages change rarely and code changes constantly, so
Docker reuses the slow install layer on most builds. Put the thing that changes most
**last**.

The migrator stage sits **before** `runner` on purpose: a plain `docker build .` builds the
last stage, which must be the website.

## 3. Build and run an image on your laptop

**Code to review:** [Dockerfile](../../Dockerfile) · [.dockerignore](../../.dockerignore) · [.env.local template in setup-docker.sh](../../scripts/setup-docker.sh)

You do not need this for a normal release (CI builds the images), but it is the fastest way
to check a Dockerfile change before opening a pull request.

Start Docker Desktop first. Then, from the repository root:

```bash
# The website image
docker build --target runner -t portfolio-app:local .

# The migrator image
docker build --target migrator -t portfolio-migrator:local .
```

Look at what you made:

```bash
docker images | grep portfolio          # sizes
docker run --rm portfolio-app:local id  # who it runs as: should be uid=1001(nextjs)
```

Run the website against your local database (it needs a `DATABASE_URL` and the other
settings from `.env.local`):

```bash
docker run --rm -p 3002:3000 --env-file .env.local portfolio-app:local
curl -s http://localhost:3002/api/health
```

`-p 3002:3000` means "my port 3002 reaches the container's port 3000". Use a port that is
free (the dev server uses 3001; see troubleshooting log D1). `--rm` deletes the container
when it stops. Inside a container, `localhost` is the container itself, so a database on
your laptop is reached at `host.docker.internal`, not `localhost`.

`NEXT_PUBLIC_*` values are empty unless you pass them as build arguments:

```bash
docker build --target runner \
  --build-arg NEXT_PUBLIC_SITE_URL=http://localhost:3002 \
  -t portfolio-app:local .
```

## 4. The pipeline: from a commit to a signed image

**Code to review:** [build-image.yml](../../.github/workflows/build-image.yml): [image matrix](../../.github/workflows/build-image.yml#L57) · [build and push](../../.github/workflows/build-image.yml#L124) · [cosign signing](../../.github/workflows/build-image.yml#L156) · [Trivy gate on pull requests](../../.github/workflows/build-image.yml#L165) · [save the image reference](../../.github/workflows/build-image.yml#L200) · [Trivy report after publish](../../.github/workflows/build-image.yml#L216) · [release-pr job](../../.github/workflows/build-image.yml#L245) · [scripts/release.sh](../../scripts/release.sh)

`.github/workflows/build-image.yml` runs for each of the two images (a **matrix**: `app`
builds `runner`, `migrator` builds `migrator`).

| When | What happens |
|---|---|
| **Pull request into `staging`** | Build the image and keep it on the runner. **Trivy** scans it and the run **fails on any CRITICAL weakness that has a fix**. Nothing is pushed |
| **Push to `staging`** | Build, push to GHCR, attach an SBOM and a build record, **sign it with cosign**, scan again (report only), save the exact reference as `image.txt` |
| **After both images publish** | The `release-pr` job runs `scripts/release.sh prepare`, which opens the release pull request with the new digest (see `runbooks/03-release-and-rollback.md`) |

It only runs when a website file changed (`Dockerfile`, `.dockerignore`, `package*.json`,
`prisma/`, `src/`, `public/`, `next.config.*`, or the workflow itself). A docs-only commit
builds nothing.

New words: an **SBOM** (software bill of materials) is a list of every package inside the
image. **cosign** signs an image. **Keyless** signing means no key file to protect: GitHub
vouches for "this came from this repository's workflow", and the signature is stored next
to the image. **Trivy** is the vulnerability scanner.

Why the gate is CRITICAL-only for now: today's HIGH findings all come from the operating
system inside the base image, which a pull request to our code cannot fix. They are still
reported to Security, Code scanning after merge. Raise the gate to `CRITICAL,HIGH` once the
base image is clean.

### The three caches

A **cache** is saved work that is used again. Each GitHub run starts on an empty machine, so every
cache has to be stored somewhere and fetched back.

| Cache | Where | What it saves | When it is no use |
|---|---|---|---|
| **npm** | `ci.yml` (`cache: 'npm'`) | Downloading packages | `package-lock.json` changed |
| **Docker layers** | `build-image.yml` (`cache-from`, `cache-to`) | Whole Dockerfile steps whose inputs did not change | Something earlier in the same stage changed |
| **Next.js** | `Dockerfile` and `build-image.yml` | Work **inside** `npm run build`: only what changed is compiled again | `package-lock.json` changed, or a large change |

The layer cache is all or nothing: one changed line of code means the whole `npm run build` step runs
again. The Next.js cache makes that run shorter. It has two parts:

1. **In the `Dockerfile`,** `RUN --mount=type=cache,target=/app/.next/cache` gives the step a folder that
   Docker keeps between builds and never puts in the image. On a laptop this is all you need.
2. **In `build-image.yml`,** two steps carry the folder between runs, because `type=gha` saves layers and
   not cache mounts:

```mermaid
flowchart LR
  A["actions/cache<br/>fetches the folder"] --> B["cache-dance<br/>puts it into Docker"] --> C["Build"] --> D["cache-dance<br/>copies it out"] --> E["actions/cache<br/>saves it"]
```

The last two happen by themselves when the job ends. Steps clean up in **reverse order**, so
`actions/cache` must come first in the file to be the last to finish.

Three details that matter:

- **The key** ends in the commit, so it is always new and always saved. `restore-keys` is the same
  without the commit, and finds the newest earlier copy.
- **`.dockerignore` lists the folder.** Otherwise `COPY . .` would copy it into the build, and the layer
  cache would never match again.
- **Saved `fetch` answers are deleted before each build,** so old data cannot end up in a new image.

To build without any of it, on your laptop: `docker builder prune` empties the layer cache and the cache
mounts. On GitHub: delete the entries under Actions, Caches.

To verify a published image was really built by this repository:

```bash
cosign verify ghcr.io/<owner>/cloudportfoliowebsite@sha256:<digest> \
  --certificate-identity-regexp '^https://github.com/<owner>/<repo>/' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

The run's **Summary** page prints this line with the real values filled in.

## 5. `NEXT_PUBLIC_*` values (the one trap)

**Code to review:** [ARG lines in the Dockerfile](../../Dockerfile#L29) · [build-args in build-image.yml](../../.github/workflows/build-image.yml#L124)

Browsers cannot read the cluster's settings, so these four values are written into the
JavaScript **when the image is built**: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_BASE_URL`,
`NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `NEXT_PUBLIC_GA_ID`.

- They come from GitHub repository **variables** (not secrets), because anyone can see them
  by viewing the page.
- **Changing one in the cluster does nothing.** You must change the repository variable and
  build a **new image** (a website change on `staging`, or **Run workflow** by hand).
- **Never put a real secret in a `NEXT_PUBLIC_` name.** It would be published to every visitor.

## 6. The local database (Docker Compose)

**Code to review:** [docker-compose.yml](../../docker-compose.yml) · [scripts/setup-docker.sh](../../scripts/setup-docker.sh) · [scripts/reset-db.sh](../../scripts/reset-db.sh) · [npm scripts in package.json](../../package.json) · [docs/README-LOCAL-DEV.md](../README-LOCAL-DEV.md)

`docker-compose.yml` starts one container, **Postgres 15 (Alpine)**, for development:

| Setting | Value |
|---|---|
| Container name | `portfolio_db` |
| Port | `5432` (your laptop) to `5432` (container) |
| User, password, database | `postgres`, `postgres`, `portfolio` |
| Data | the named volume `postgres_data`, so it survives restarts |
| Health check | `pg_isready` every 10 seconds |

Redis is commented out: in development the app rate-limits in memory, and Redis Cloud is
only used in production.

The `npm` shortcuts (from `docs/README-LOCAL-DEV.md`):

```bash
npm run setup:docker   # start Postgres, wait until ready, create .env.local if missing, migrate and seed
npm run docker:up      # start the containers
npm run docker:down    # stop them (data kept)
npm run docker:logs    # watch the logs
npm run docker:clean   # stop AND delete the data volume (destroys local data)
```

**Note on `pf-localdb`.** Some older notes (`runbooks/02-troubleshooting-log.md`, D1) refer to a separate
container named `pf-localdb` on port 5433. That is a hand-started container, **not** the
one in `docker-compose.yml`. Check which one your `.env.local` points at (`DATABASE_URL`
port 5432 or 5433) and start that one. It is a local-only database; the live site's
Postgres runs inside the cluster (doc 07).

## 7. Problems and fixes

**Code to review:** [Trivy gate](../../.github/workflows/build-image.yml#L165) · [Dockerfile](../../Dockerfile) · [pod health checks and read-only filesystem](../../infra/charts/portfolio/templates/30-deployment.yaml#L26)

### 7.1 `Cannot connect to the Docker daemon` or `docker info` fails

**Cause:** Docker Desktop is not running.
**Fix:** open Docker Desktop, wait for the whale icon to stop animating, retry.
**Check:** `docker info` prints a long report instead of an error.

### 7.2 `port is already allocated` or `Port 5432 already in use`

**Cause:** something else owns the port: a native Postgres, another project's container, or
an old copy of this one.
**Find it:**

```bash
docker ps --format '{{.Names}}  {{.Ports}}'     # containers and their ports
lsof -nP -iTCP:5432 -sTCP:LISTEN                # anything else listening
```

**Fix:** stop the other thing (`docker stop <name>`, or `brew services stop postgresql@15`),
or change the left-hand number in `ports:` (for example `"5434:5432"`) and put the same port
in `DATABASE_URL`. Never stop another project's container without checking it is not in use.
This is a real risk here: other projects on this laptop also run Postgres containers (for
example one on 5433).

### 7.3 The app starts but every database call fails

**Cause:** the database container is stopped, or `DATABASE_URL` points at the wrong port.
**Fix:** `docker ps -a` to see the container, `docker start <name>` if it is stopped, then
compare the port in `.env.local` with the port in `docker ps`.
**Check:** `docker exec portfolio_db pg_isready -U postgres` says `accepting connections`.

### 7.4 "Database does not exist" or tables are missing

**Cause:** a fresh volume has no schema yet, or you ran `docker:clean`.
**Fix:** `npm run setup:docker` (or `npm run db:reset`) to recreate, migrate and seed it.

### 7.5 The image build fails fetching fonts

Fonts are self-hosted now, so this should not happen. If it does, see `runbooks/02-troubleshooting-log.md`
**B1**.

### 7.6 `npm ci` fails with "package.json and package-lock.json are not in sync"

**Cause:** a dependency was changed in `package.json` without updating the lock file.
**Fix:** run `npm install` locally, commit the updated `package-lock.json`, push again.
The Dockerfile uses `npm ci` on purpose: it refuses to guess, so builds are repeatable.

### 7.7 CI fails at "Block critical vulnerabilities (Trivy)"

**Meaning:** the scan found a CRITICAL weakness that has a fix, in the image this pull
request would produce. This is the gate working, not a bug.
**Fix:** open the step log; the table names the package, the installed version and the
fixed version. Update that package (or the base image digest) in the pull request. Example
from this project: Next.js 15.5.28 fixed a CRITICAL that Trivy had found.
**If it names an OS package in Alpine:** bump the pinned `node:20-alpine@sha256:...` to a
newer digest (look up the current digest of the tag, change it, rebuild).
Do **not** weaken the gate or add an ignore rule to get green without a decision from the owner.

### 7.8 The build is slow every time

**Cause:** the layer cache is not being reused, usually because something early in the
Dockerfile changed (for example `COPY . .` placed before `npm ci`). In CI the cache is kept
in GitHub's cache (`type=gha`), separately for each image.
**Fix:** keep the order: copy `package*.json`, install, then copy source.

### 7.9 A container keeps restarting in the cluster

That is a Kubernetes problem, not a Docker one. Go to
`docs/troubleshooting/03-site-or-cluster-problems.md`. The usual suspects: the health check
on `/api/health` failing, or the read-only filesystem (`readOnlyRootFilesystem: true`)
stopping the app writing somewhere.

### 7.10 Disk is full after lots of builds

```bash
docker system df            # what is using space
docker image prune          # remove unused (dangling) images
docker builder prune        # remove the build cache
```

`docker system prune -a --volumes` removes **everything unused, including database
volumes**. Do not run it while you have local data you need.

## 8. Useful commands

| I want to... | Command |
|---|---|
| See running containers | `docker ps` |
| See all, including stopped | `docker ps -a` |
| Read a container's logs | `docker logs -f <name>` |
| Open a shell inside one | `docker exec -it <name> sh` (Alpine has `sh`, not `bash`) |
| Open a database prompt | `docker exec -it portfolio_db psql -U postgres -d portfolio` |
| See an image's layers | `docker history <image>` |
| Check who a container runs as | `docker run --rm <image> id` |
| Remove a stopped container | `docker rm <name>` |

## 9. Things to avoid

- **Do not use `latest`** for our images or in the manifests. Use `tag@digest`.
- **Do not put secrets in the Dockerfile**, in build arguments, or in `NEXT_PUBLIC_` names.
  Build arguments are readable later with `docker history`.
- **Do not run the container as root** or remove the `USER` line to "make a permission error
  go away". Fix the file ownership (`--chown=`) instead.
- **Do not copy `.env` files into an image.** `.dockerignore` excludes them; keep it that way.
  It also keeps `.git`, `node_modules`, `*.tfstate` and `*.tfvars` out.
- **Do not run `docker:clean` or `prune --volumes`** unless you are happy to lose local data.

## 10. Where this fits in the other docs

| Topic | Read |
|---|---|
| The two images and the release flow | `08-the-application.md` |
| The manifests that run the images | [30-deployment.yaml](../../infra/charts/portfolio/templates/30-deployment.yaml), [20-migrate-job.yaml](../../infra/charts/portfolio/templates/20-migrate-job.yaml) |
| Release and rollback | `runbooks/03-release-and-rollback.md` |
| The live database | `07-postgres.md` |
| Local development setup | `../README-LOCAL-DEV.md` |
| CI failures | `../troubleshooting/02-ci-failures.md` |
| Next in this series | `03-ansible-harden-server.md` |
