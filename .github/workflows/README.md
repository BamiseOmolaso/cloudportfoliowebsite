# GitHub Actions workflows

> **Kind: Look up.** Where this fits: [map of all the docs](../../docs/README.md).

What runs, when, and why. (The site runs on Hetzner and is deployed by ArgoCD from git: see
`docs/infra/06-argocd-gitops.md`. The older AWS workflows are in `archive/aws/workflows` and do not run.)

## At a glance

| Workflow | Runs when | What it does |
|---|---|---|
| **`ci.yml`** (CI Pipeline) | Every pull request to `main` or `staging`; pushes to `main`, `staging` and `feature/**` (not docs-only pushes) | Decides what changed, then lints, type-checks, tests and security-scans the website **only if website files changed**. On pull requests, **Migration safety** fails when a new migration would break the website version that is still running (`docs/infra/17-safe-releases.md`). **CI Summary** is the one check to require: it fails if any job failed, and accepts skipped ones |
| **`build-image.yml`** (Build and publish images) | Pull requests into `staging` that touch website files; pushes to `staging` that touch website files; by hand ("Run workflow") | Builds the two container images (app and migrator). On a pull request it builds and **fails the check on any CRITICAL vulnerability that has a fix** (the gate; HIGH findings are reported after merge). On a push to `staging` it **publishes both to GitHub's registry tagged with the commit** (`sha-<7 letters>`), **signs** each image (cosign, keyless), attaches an SBOM (list of contents) and build record, prints its **digest** in the run summary (the fingerprint a release should pin: `image: name:sha-abc1234@sha256:…`), and **scans the published image with Trivy** (findings under Security, reported but not blocking). On `staging` it then **opens the release pull request and merges it into `staging` once its checks pass** (skipped until the release app is set up, runbook 03, section 5) |
| **`k8s-validate.yml`** (Validate Kubernetes manifests) | Pull requests and pushes (`main`, `staging`) touching `infra/k8s/**` or `infra/charts/**`; by hand | Renders the website's Helm chart, then **kubeconform** checks every manifest against the Kubernetes API schema and **fails the check** on a bad one. **Checkov** lists security best-practice findings in the run summary and **does not block** (some are deliberate). Not a required check, because it only runs when those folders change |
| **`infra.yml`** (Hetzner Infrastructure) | Pull requests touching `infra/terraform/**`; pushes to `main` touching it; by hand | Formats and validates the Hetzner Terraform, shows a **plan** on pull requests, and on `main` offers an **apply that waits for approval** in the `hetzner-production` environment |
| **`promote.yml`** (Open the promote pull request) | Pushes to `staging`; by hand | Runs `scripts/release.sh promote`: opens the pull request **staging to main** unless there is nothing to promote, website changes still await their image, or it is already open. Never merges |
| **`codeql.yml`** (CodeQL) | Pull requests into `main` or `staging` and pushes to `staging` that touch the code; weekly; by hand | Reads our own code for security mistakes. Findings appear under Security, Code scanning. Never blocks a merge |
| **`secret-scan.yml`** | Every pull request; pushes to `main`, `staging` | Scans the whole history for committed secrets (gitleaks) |

## How the pieces fit

```mermaid
flowchart LR
  PR["Pull request"] --> CH{"What changed?"}
  CH -->|"website files"| CI["ci.yml: lint, types, tests, scan"]
  CH -->|"website files, into staging"| IM["build-image.yml: build only"]
  CH -->|"Terraform files"| INF["infra.yml: validate + plan"]
  CH -->|"anything"| SS["secret-scan.yml"]
  MERGE["Merge to staging"] -->|"website files"| PUB["build-image.yml: build, publish to GHCR, scan"]
  PUB --> REL["Release pull request into staging<br/>changes the image tag"]
  REL --> PRO["promote.yml opens the pull request<br/>staging to main: you approve and merge"]
  PRO --> ARGO["ArgoCD deploys"]
```

## Rules these files follow

- **A skipped job counts as passed; a missing check does not.** Pull requests always start `ci.yml`,
  and each job decides for itself whether to run. A path filter on the whole workflow would leave
  required checks "pending" forever.
- **One image build.** The website image is built (and scanned) only in `build-image.yml`; `ci.yml`
  has no build or Docker job.
- **Pull requests into `main` build no image.** The code was built and checked on its way into
  `staging`, and `main` deploys the image published from there. So a change that skips `staging`
  gets no image build check: send everything through `staging`.
- **Docs-only and infrastructure-only changes run almost nothing:** change detection, the secret
  scan and the summary. They build no image.
- **A merge to `main` is the deployment** (by promoting `staging`, after the release pull request has put the new image digest there).
  Nothing in these workflows deploys by itself.
- **Pinned actions.** Third-party actions are pinned to a commit so a changed tag cannot change what runs.

## Common questions

| Question | Answer |
|---|---|
| A pull request shows many "skipping" jobs | Expected: nothing those jobs cover changed |
| `Image (app)` failed fetching fonts | A temporary network problem on Google's side; re-run the failed job (`docs/infra/runbooks/02-troubleshooting-log.md`, B1) |
| Which commit has an image? | The newest one on `staging` that changed website files. A release uses that tag |
| An infrastructure "Apply" is waiting | Don't approve until the GitHub secret `TF_VAR_ADMIN_CIDRS` matches the real firewall (troubleshooting log, E1) |
| Where do Trivy findings appear? | GitHub: **Security** tab, **Code scanning**, category `trivy-app` or `trivy-migrator` |

## Pinned actions

Every `uses:` line names a full commit SHA with the version as a trailing comment (for example `actions/checkout@<40 characters>  # v4`). A version tag can be moved by the action's author; a commit SHA cannot. Dependabot reads the comment and proposes new SHAs weekly (into `staging`). Review those pull requests like any other dependency update.
