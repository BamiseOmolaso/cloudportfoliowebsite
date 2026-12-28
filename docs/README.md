# Map of the documents

Pick by what you are doing right now. Every guide says its **kind** at the top.

| Kind | Use it when |
|---|---|
| **Learn** | You want to understand how something works |
| **Do** | You have a task to carry out, step by step |
| **Fix** | Something is broken |
| **Look up** | You need a fact or a rule |
| **Plan** | You want to know what is left to do |

## I want to...

| I want to... | Kind | Open |
|---|---|---|
| Get the big picture | Learn | [Start here](START-HERE.md), then [the overview](infra/00-architecture-overview.md) |
| Rebuild the platform | Do | [Runbook 04: rebuild](infra/runbooks/04-rebuild-from-nothing.md) |
| Release a change, or undo one | Do | [Runbook 03: release and roll back](infra/runbooks/03-release-and-rollback.md) |
| Connect to my server (turn the private tunnel on or off) | Do | [WireGuard](infra/12-wireguard.md#turn-it-on-and-off) |
| Get in after my internet address changed | Do | [Runbook 01](infra/runbooks/01-my-ip-changed.md) |
| Run the site on my laptop | Do | [Run it locally](README-LOCAL-DEV.md) |
| Fix something broken | Fix | [Troubleshooting](troubleshooting/README.md) |
| See problems solved before | Fix | [Troubleshooting log](infra/runbooks/02-troubleshooting-log.md) |
| Change how pages look | Look up | [Design guide](DESIGN-GUIDE.md) |
| Understand the automatic checks | Look up | [Pipelines](../.github/workflows/README.md) |
| Test the code | Look up | [Testing](TESTING.md) |
| Understand the CodeRabbit comments | Look up | [CodeRabbit](CODERABBIT.md) |
| Contribute a change | Look up | [Contributing](CONTRIBUTING.md) |
| Understand branches, worktrees and pulling | Look up | [Contributing, parts 6 and 7](CONTRIBUTING.md#6-keep-the-laptop-and-github-in-step) |
| Understand versions, and how phone apps are released | Learn | [Guide 17, part 3](infra/17-safe-releases.md#part-3-versions-and-how-other-teams-release) |
| Report a security problem | Look up | [Security](SECURITY.md) |
| Know what is left to do | Plan | [To-do list](infra/TODO.md) |

## The numbered guides (Learn), in order

| Guide | Subject |
|---|---|
| [00](infra/00-architecture-overview.md) | The big picture |
| [01](infra/01-terraform-hetzner.md) | Creating the server (Terraform) |
| [02](infra/02-docker.md) | Container images (Docker) |
| [03](infra/03-ansible-harden-server.md) | Locking it down (Ansible) |
| [04](infra/04-k3s-kubernetes.md) | Kubernetes |
| [05](infra/05-domain-and-https.md) | Web address and HTTPS |
| [06](infra/06-argocd-gitops.md) | Automatic deployment (Argo CD) |
| [07](infra/07-postgres.md) | Database and backups |
| [08](infra/08-the-application.md) | The website |
| [09](infra/09-domain-cutover.md) | Moving the real web address |
| [10](infra/10-site-structure-and-content.md) | Where content lives |
| [11](infra/11-images-and-media.md) | Pictures and CVs |
| [12](infra/12-wireguard.md) | Private tunnel |
| [13](infra/13-monitoring.md) | Monitoring |
| [14](infra/14-helm.md) | Packaging the website (Helm) |
| [15](infra/15-kyverno.md) | Checking images before they run (Kyverno) |
| [17](infra/17-safe-releases.md) | Safe releases: deployment styles and database changes in steps |
| [18](infra/18-reliability-target.md) | A reliability target: SLO, error budget and burn rate |

## How to study one guide

1. Read "After this page you can explain" at the top, if it has one.
2. Read the page once without running anything.
3. Answer "Check yourself" without looking, where there is one.
4. Read it again with the real files open beside it.

## You can skip these

| Folder | What it is |
|---|---|
| `notes-not-for-study/` | Post drafts and old working plans |
| `redesign/` | The plan and tools for the last visual redesign (the code refers to it) |
| `diagrams/`, `images/` | Pictures used by other pages |
| `../archive/` | The old version of the site. Nothing in it runs |
