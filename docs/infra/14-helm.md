# 14 · Helm: turning the website's YAML into a chart

> **Kind: Learn.** Where this fits: [map of all the docs](../README.md).

> **Status: practice only.** The live site does not use Helm. Argo CD deploys the plain files in
> `infra/k8s/apps/portfolio/`. Part 1 is safe to do at any time. Part 2 is a plan, not yet tried.

**Code to review** (click to open the real files):

- Manifests: [20-migrate-job.yaml](../../infra/k8s/apps/portfolio/20-migrate-job.yaml) · [30-deployment.yaml](../../infra/k8s/apps/portfolio/30-deployment.yaml) · [50-ingress.yaml](../../infra/k8s/apps/portfolio/50-ingress.yaml)
- Argo CD application: [portfolio.yaml](../../infra/k8s/argocd/applications/portfolio.yaml)
- Release script: [release.sh](../../scripts/release.sh)

**After this page you can explain:** what Helm does, how it works together with Argo CD, and how to
prove that a chart produces the same result as the files it replaces.

## The words

| Word | In everyday words |
|---|---|
| **Manifest** | A text file describing something Kubernetes should run |
| **Helm** | A package manager for Kubernetes: it fills in templates to make manifests |
| **Chart** | The package: a folder of templates, default settings and a description |
| **Template** | A manifest with gaps, written `{{ .Values.something }}` |
| **Values** | The settings that fill the gaps, kept in `values.yaml` |
| **Render** | Fill in the gaps and print the finished manifests |
| **Release** | One installed copy of a chart, recorded in the cluster by `helm install` |

## Helm and Argo CD do different jobs

Helm **makes** the manifests. Argo CD **keeps the cluster matching git**. They work together:

```mermaid
flowchart LR
  C["Chart in git<br/>templates"] --> A["Argo CD<br/>renders with Helm"]
  V["values.yaml<br/>settings"] --> A
  A --> K["Cluster"]
```

Argo CD uses Helm only to render. It does not create a Helm release, so `helm list` does not show the
app and `helm rollback` has nothing to undo. You roll back through git, as now.

## Is it worth it here?

For one app in one environment, plain files are simpler. Helm helps when the same app runs several
times with different settings (such as staging and production), or when you install somebody else's
software. Here the main reason is to learn it.

---

## Part 1: build the chart and prove it (does not touch the live site)

Every command runs from the top folder of the repository. You need Helm: `helm version`.

### Step 1: a branch and the folder

```bash
git fetch origin
git switch -c feat/helm-chart origin/staging
mkdir -p infra/charts/portfolio/templates
cp infra/k8s/apps/portfolio/*.yaml infra/charts/portfolio/templates/
```

**Why outside `infra/k8s`?** The [manifest check](../../.github/workflows/k8s-validate.yml) reads every
file in that folder as finished YAML. A template with `{{ }}` in it would fail.

**Why not `helm create`?** It makes sample files with different names and labels. We want the names and
labels the live site already has. A Deployment's `selector` labels cannot be changed after creation.

### Step 2: describe the chart

Create `infra/charts/portfolio/Chart.yaml`:

```yaml
apiVersion: v2
name: portfolio
description: My portfolio website
type: application
version: 0.1.0
```

`version` is the version of the chart, not of the website.

### Step 3: save a "before" copy

```bash
helm template portfolio infra/charts/portfolio > /tmp/before.yaml
```

`helm template` only prints. It does not contact a cluster.

**Checkpoint.** `/tmp/before.yaml` holds all your manifests, one after the other.

### Step 4: move settings into values

Create `infra/charts/portfolio/values.yaml`. For the tag, copy everything after
`cloudportfoliowebsite:` in `templates/30-deployment.yaml`, including the `@sha256:...` part:

```yaml
replicas: 1
image:
  repository: ghcr.io/bamiseomolaso/cloudportfoliowebsite
  tag: PASTE_THE_TAG_HERE
```

Change two lines in `infra/charts/portfolio/templates/30-deployment.yaml`. Keep the indentation:

```yaml
  replicas: {{ .Values.replicas }}
```

```yaml
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
```

Edit the copy in `infra/charts`, never the original in `infra/k8s`.

### Step 5: prove that nothing changed

```bash
helm lint infra/charts/portfolio
helm template portfolio infra/charts/portfolio | diff /tmp/before.yaml -
```

**Checkpoint.** `helm lint` says `0 chart(s) failed` (a note about a missing icon is fine). `diff` shows
only the new quotes around the image, and the comment beside `replicas` if you removed it. Any other
difference is a mistake.

### Step 6: see what Helm gives you

```bash
helm template portfolio infra/charts/portfolio --set replicas=2 | grep replicas:
```

One setting changed without editing a file. `--set` wins over `values.yaml`.

### Practise more

Repeat steps 4 and 5 for each of these, one at a time:

1. The memory request and limit of the website.
2. The image of the database migration job (`20-migrate-job.yaml`).
3. The hostnames in `50-ingress.yaml`. Use `{{ range }}` to repeat a block for each name.

---

## Part 2: going live (a plan, not yet tried)

**Do not run `helm install` for this app on the live cluster.** Argo CD already owns these objects, and
only one tool should deploy them.

**Do not change Argo CD first.** `scripts/release.sh` writes each new image into
`infra/k8s/apps/portfolio/`. If Argo CD read the chart instead, new releases would stop reaching the
site, without an error.

The order that avoids this:

1. Put **both** images in `values.yaml`: the website and the migration job.
2. Change `scripts/release.sh` to write there. It also checks which files and lines a release may
   change, so that part has to change too.
3. Add a check to the pipeline that renders the chart and then runs the schema check on the result.
4. Render the chart and compare it with the plain files again, at the same image version.
5. In a pull request, change `path` in `infra/k8s/argocd/applications/portfolio.yaml` to
   `infra/charts/portfolio`. Argo CD sees `Chart.yaml` and uses Helm by itself.
6. After the merge, check that `portfolio` is `Synced` and `Healthy`, and make one small release.
7. Delete the old plain files only after that release has worked. `create-portfolio-secrets.sh` uses
   `00-namespace.yaml` from the old folder, so change that script first.

**To go back:** revert the pull request from step 5. This is why the old files stay until step 7. If a
release was made in between, put its image versions into the old files first, or the site goes back to
the older version.

## If something goes wrong

| What you see | What to do |
|---|---|
| `Chart.yaml file is missing` | You are in the wrong folder, or step 2 is not done |
| `nil pointer evaluating interface {}` | A template asks for a value that is not in `values.yaml`: check the spelling and indentation |
| `error converting YAML to JSON` | The rendered YAML is broken, usually by indentation. Add `--debug` to see it |
| `diff` shows many differences | You edited more than the two lines, or the "before" copy is from another version |

## Security notes

- **Never put a secret in `values.yaml`.** The repository is public. The chart only names the Secrets
  that already exist in the cluster, as the plain files do.
- Keep the `@sha256:...` part of the image. It pins the exact image, so the tag cannot be moved.

## Links

- [Helm: charts](https://helm.sh/docs/topics/charts/)
- [Helm: values files](https://helm.sh/docs/chart_template_guide/values_files/)
- [Argo CD: Helm](https://argo-cd.readthedocs.io/en/stable/user-guide/helm/)

---

## Check yourself

1. What does Helm do that Argo CD does not, and the other way round?
2. Why does `helm list` not show an app that Argo CD deployed from a chart?
3. How do you prove that a chart gives the same result as the files it replaces?
4. What would break if Argo CD used the chart today?
