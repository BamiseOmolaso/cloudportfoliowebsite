# Start here: how my website works

> **Kind: Learn.** Where this fits: [map of all the docs](README.md).

Read this one page first. It uses everyday words. Each new term is explained the first time.

## In one minute

My website runs on **one rented computer** (a **server**) at a company called Hetzner. I never
set that computer up by clicking around. Instead, **files in this repository** (the project
folder on GitHub) describe how it should be, and tools make the computer match the files.

To change the website, I change the files, GitHub checks them, and I press one approval. The
server then updates itself.

## The journey of a visitor

```mermaid
flowchart LR
  V["Visitor"] --> CF["Cloudflare<br/>the guard at the gate"]
  CF --> S["My server at Hetzner"]
  S --> W["The website"]
  W --> D["The database<br/>posts, messages, subscribers"]
```

1. Someone types the address.
2. **Cloudflare** receives them first. It blocks a lot of bad traffic and keeps my server's real
   address hidden.
3. Cloudflare passes them to my server.
4. The website builds the page, reading posts and projects from the **database** (an organised
   store of information).

## The journey of a change

```mermaid
flowchart LR
  A["1. I change files<br/>on a branch"] --> B["2. I merge into staging"]
  B --> C["3. A bot builds<br/>the new version"]
  C --> E["4. I approve<br/>into main"]
  E --> F["5. The server<br/>updates itself"]
```

| Step | What happens | Who |
|---|---|---|
| 1 | I work on a **branch**: a separate copy, so the live site is safe | Me |
| 2 | I ask to add it to **staging**, the waiting room. GitHub runs checks. I merge | Me |
| 3 | The bot builds an **image** (a sealed box holding the website) and writes its name into the settings | Bot |
| 4 | The bot asks to move `staging` into **main**. I approve and merge | Me |
| 5 | **Argo CD**, a tool on the server, notices `main` changed and swaps in the new version | Argo CD |

**Staging** is not a second website. It is only a place where changes wait.

If a change only touches documents or settings, there is nothing to build, so step 3 is skipped.

## The pieces, and why each exists

| Piece | In everyday words | Why I have it |
|---|---|---|
| **Next.js** | The toolkit the website is written with | Builds the pages and the admin screens |
| **PostgreSQL** | The database | Keeps posts, projects, messages and subscribers |
| **Terraform** | A shopping list that creates the server | I can rebuild it the same way |
| **Ansible** | A setup checklist that runs itself | Locks the server down and installs things |
| **Kubernetes (k3s)** | A supervisor for the programs on the server | Restarts them if they crash; updates without a gap |
| **GitHub Actions** | Robots that run checks on my changes | Catches mistakes before visitors see them |
| **Argo CD** | Keeps the server matching `main` | I never change the server by hand |
| **WireGuard** | A private tunnel from my laptop to the server | Only my devices can manage it |
| **Prometheus and Grafana** | A meter and a dashboard (the dashboard is off, to save memory) | Show whether the server is healthy |
| **Kyverno** | A guard who checks papers and writes a report | Shows whether new images were signed by my pipeline |

## Words you will meet

| Word | Meaning |
|---|---|
| Repository ("repo") | The project folder, with its full history |
| Branch | A separate line of work |
| Pull request | A request to add one branch to another, with a place to check it |
| Merge | Accept that request |
| Deploy, or release | Put a change on the live site |
| Rollback | Go back to the previous version |
| Migration | A recorded change to the shape of the database |
| Secret | A password or key. Never stored in the repository |

## Where things are

| Folder | What is in it |
|---|---|
| `src/app` | The pages. A folder name is a web address |
| `src/components` | The building blocks of pages |
| `src/content` | Built-in text of the site |
| `prisma` | The shape of the database |
| `infra` | Everything about the server (`terraform`, `ansible`, `k8s`) |
| `.github/workflows` | The robots' instructions |
| `docs` | These explanations |
| `archive` | The old version of the site. Nothing in it runs |

## "I want to..."

| Task | Go to |
|---|---|
| Change words on the site | The admin panel |
| Change how a page looks | `src/components`, with the [design guide](DESIGN-GUIDE.md) |
| Run the site on my laptop | [Run it locally](README-LOCAL-DEV.md) |
| Find the right document | [Map of all the docs](README.md) |
| Rebuild the platform | [Rebuild runbook](infra/runbooks/04-rebuild-from-nothing.md) |
| Release or undo a change | [Release runbook](infra/runbooks/03-release-and-rollback.md) |
| Fix something broken | [Troubleshooting](troubleshooting/README.md) |
| See what is left to do | [To-do list](infra/TODO.md) |

## Read next, one at a time

Read them in number order.

| Guide | Page | After it you can explain |
|---|---|---|
| 00 | [Overview](infra/00-architecture-overview.md) | How the whole system fits together |
| 01 | [Terraform](infra/01-terraform-hetzner.md) | How the server is created |
| 02 | [Docker](infra/02-docker.md) | How the container images are built, scanned and signed |
| 03 | [Ansible](infra/03-ansible-harden-server.md) | How it is locked down |
| 04 | [Kubernetes](infra/04-k3s-kubernetes.md) | How programs run on it |
| 05 | [Web address and HTTPS](infra/05-domain-and-https.md) | How visitors reach it safely |
| 06 | [Argo CD](infra/06-argocd-gitops.md) | Why I never change the server by hand |
| 07 | [Database](infra/07-postgres.md) | Where data lives and how it is backed up |
| 08 | [The website](infra/08-the-application.md) | How the website is built and run |
| 09 | [Moving the web address](infra/09-domain-cutover.md) | How the real address moved to the new server |
| 10 | [Where content lives](infra/10-site-structure-and-content.md) | How pages, the admin panel and emails are organised |
| 11 | [Pictures and CVs](infra/11-images-and-media.md) | How uploaded files are stored |
| 12 | [Private tunnel](infra/12-wireguard.md) | How I reach the server |
| 13 | [Monitoring](infra/13-monitoring.md) | How I watch the server |
| 18 | [Reliability target](infra/18-reliability-target.md) | How reliable the site promises to be, and how I know |

Then, for how a change goes live: the [pipelines](../.github/workflows/README.md) and the
[release runbook](infra/runbooks/03-release-and-rollback.md). To bring everything back after a
loss: the [rebuild runbook](infra/runbooks/04-rebuild-from-nothing.md).

## Check yourself

Try answering without looking.

1. What happens between "I merge into staging" and "the website changes"?
2. Why can I rebuild the server if it breaks?
3. Which one pull request actually puts a change live?
