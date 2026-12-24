# 14 · Helm: the website as a chart

> **Kind: Learn.** Where this fits: [map of all the docs](../README.md).

**Code to review** (click to open the real files):

- Chart: [Chart.yaml](../../infra/charts/portfolio/Chart.yaml) · [values.yaml](../../infra/charts/portfolio/values.yaml) · [30-deployment.yaml](../../infra/charts/portfolio/templates/30-deployment.yaml) · [20-migrate-job.yaml](../../infra/charts/portfolio/templates/20-migrate-job.yaml)
- Argo CD application: [portfolio.yaml](../../infra/k8s/argocd/applications/portfolio.yaml)
- Release script: [release.sh](../../scripts/release.sh)
- Check: [k8s-validate.yml](../../.github/workflows/k8s-validate.yml)

**After this page you can explain:** what Helm does, how it works together with Argo CD, and how to
change a setting and see the result before it goes live.

## The words

| Word | In everyday words |
|---|---|
| **Manifest** | A text file describing something Kubernetes should run |
| **Helm** | A tool that fills in the gaps in templates to make manifests |
| **Chart** | A folder of templates, default settings and a description |
| **Template** | A manifest with gaps, written `{{ .Values.something }}` |
| **Values** | The settings that fill the gaps, kept in `values.yaml` |
| **Render** | Fill in the gaps and print the finished manifests |

## How it works here

```mermaid
flowchart LR
  G["Chart in git (main)<br/>templates + values.yaml"] --> A["Argo CD<br/>renders with its own Helm"]
  A --> K["Kubernetes<br/>gets plain manifests"]
```

- **Argo CD still watches git.** The chart is files in git. Argo CD sees `Chart.yaml` in the folder and
  uses Helm by itself. Helm comes inside Argo CD, so nothing is installed on the server.
- **Only the website is a chart.** Postgres and monitoring are plain files in `infra/k8s/apps/`. They
  rarely change, and a mistake with the database costs much more.
- **Do not run `helm install` or `helm upgrade` for the website.** Argo CD owns it, and only one tool
  should deploy it.

## What is a setting, and what is not

`values.yaml` holds what changes: the two images, the number of copies, and memory and CPU. Everything
else is written in the templates, because a gap that never changes only makes a file harder to read.

## Change a setting

You need Helm on your laptop (`helm version`). Run this from the top folder of the repository.

1. Save what the chart makes now:

   ```bash
   helm template portfolio infra/charts/portfolio > /tmp/before.yaml
   ```

   `helm template` only prints. It does not contact a cluster.

2. Edit `infra/charts/portfolio/values.yaml`.

3. See exactly what your edit changes:

   ```bash
   helm lint infra/charts/portfolio
   helm template portfolio infra/charts/portfolio | diff /tmp/before.yaml -
   ```

   **Checkpoint.** Only the lines you meant to change are listed.

4. Open a pull request into `staging`. It reaches the site through the normal
   [release flow](runbooks/03-release-and-rollback.md).

New website images are written into `values.yaml` by the release bot. Do not edit those two lines by
hand, and keep each on one line: `release.sh` looks for exactly that shape.

## Undo a change

Revert the promote pull request on `main`, as for any release. `helm rollback` and `helm list` do not
work for the website: Argo CD uses Helm only to render, so there is no Helm history in the cluster.

**Undoing the move to Helm itself** is the same revert: it brings back the plain files and the old path
together. If releases were made since, put their image versions into the restored files too, or the site
goes back to the older version.

## How the move was checked

The website used to be plain files in `infra/k8s/apps/portfolio/`. Before the switch, the rendered chart
was compared with those files: all 11 objects were identical. On 24 December 2026 Argo CD
changed over within three minutes of the merge. The website pod kept its name, so it never restarted,
and the migration job did not run: with nothing different, Argo CD had nothing to apply.

## If something goes wrong

| What you see | What to do |
|---|---|
| `Chart.yaml file is missing` | You are in the wrong folder |
| `images.web is missing in values.yaml` | The name in `values.yaml` was changed or removed |
| `nil pointer evaluating` | A template asks for a value that does not exist: check spelling and indentation |
| An empty setting, without an error | The same mistake, in a gap that has no `required` check |
| `error converting YAML to JSON` | The result is broken, usually by indentation. Add `--debug` to see it |
| `portfolio` shows `ComparisonError` in Argo CD | Rendering failed. The site keeps running as it was. Run `helm template` on your laptop to see why |
| A release stops with `Could not write the image lines` | The two image lines in `values.yaml` have a different shape |

## Security notes

- **Never put a secret in `values.yaml`.** The repository is public. The chart only names the Secrets
  that already exist in the cluster.
- Keep the `@sha256:...` part of the images. It pins the exact image, so the tag cannot be moved.

## Practise without the website

```bash
cd /tmp && helm create demo
helm template demo ./demo | grep replicas:
helm template demo ./demo --set replicaCount=5 | grep replicas:
echo "replicaCount: 5" > values-prod.yaml
helm template demo ./demo -f values-prod.yaml | grep replicas:
rm -r demo values-prod.yaml
```

The order of strength: `values.yaml`, then a file given with `-f`, then `--set`.

## Links

- [Helm: charts](https://helm.sh/docs/topics/charts/)
- [Helm: values files](https://helm.sh/docs/chart_template_guide/values_files/)
- [Argo CD: Helm](https://argo-cd.readthedocs.io/en/stable/user-guide/helm/)

---

## Check yourself

1. Does Argo CD watch git or Helm?
2. Who runs Helm for the live site, and what does it do with the result?
3. Why does `helm list` not show the website?
4. How do you see what a change does before it goes live?
5. Why is the database not a chart?
