# Runbook: release a new version, and roll it back

**Code to review** (click to open the real files):

- Scripts and workflows: [release.sh](../../../scripts/release.sh) · [build-image.yml](../../../.github/workflows/build-image.yml) · [promote.yml](../../../.github/workflows/promote.yml)
- Manifests the release edits: [30-deployment.yaml](../../../infra/k8s/apps/portfolio/30-deployment.yaml) · [20-migrate-job.yaml](../../../infra/k8s/apps/portfolio/20-migrate-job.yaml)
- ArgoCD: [portfolio.yaml](../../../infra/k8s/argocd/applications/portfolio.yaml)

**Use this when** a change is merged to `staging` and you want it live, or when a release
went wrong and you want the previous version back.

A **runbook** is a short checklist for a known job. Follow it top to bottom.

New words: a **digest** is a fingerprint of an image's contents (`sha256:...`). A tag
(`sha-8f7b6c4`) is only a label that someone could move; a digest cannot be moved, so the
cluster is told to run the digest. **ArgoCD** is the tool inside the cluster that makes it
match whatever is on the `main` branch.

---

## 1. How a release works

Work only ever moves one way: **feature, then `staging`, then `main`**. A release is two
small pull requests, because the digest only exists once the image has been built.

```mermaid
flowchart LR
  F["Feature pull request"] --> ST["staging"]
  ST -->|"website files changed"| B["build-image.yml<br/>build, sign, scan, publish"]
  B --> A["image-app / image-migrator<br/>saved as small files"]
  A -->|"scripts/release.sh prepare"| P1["PR into staging<br/>manifests point at the new digest"]
  P1 --> ST2["staging"]
  ST2 -->|"scripts/release.sh promote"| P2["PR staging to main"]
  P2 -->|"you merge"| M["main"]
  M --> ARGO["ArgoCD syncs<br/>1. migrate job<br/>2. rolling update"]
```

Merging the **promote** pull request (staging to main) is the deployment. Nothing else deploys.
Because everything flows forward, `staging` and `main` never disagree about the image.

## 2. Release

1. Make sure the change is merged to `staging` and its **Build and publish images** run is
   green (Actions tab). A change that touches no website file builds nothing, so there is
   nothing to release.
2. **Step 1, point the manifests at the new image.** Once the release app is set up (section 5),
   the build workflow opens this pull request by itself: check it and merge it. To do it by hand,
   on a clean working tree:

   ```bash
   scripts/release.sh prepare
   ```

   It takes the newest successful staging build, checks the signatures if `cosign` is
   installed, writes `tag@digest` into both manifests (`30-deployment.yaml` and
   `20-migrate-job.yaml`) and opens a pull request **into `staging`**. (To use an older
   build, pass its run number: `scripts/release.sh prepare 37239706932`. If `main` ever has
   commits `staging` lacks, this step brings them in first.) Merge it. It touches only
   infrastructure files, so it does not trigger another image build.

   `prepare` refuses to run if the working tree has *any* change, **untracked files
   included** (for example `.vscode/`). Rather than touching those files, run it from a
   clean checkout: `git worktree add --detach <dir> origin/staging`, then
   `bash scripts/release.sh prepare` inside it, then `git worktree remove <dir>`. In a
   detached checkout the script ends with `fatal: a branch is expected`; that is harmless,
   because the pull request was already opened.
   When the build workflow opened it, there is nothing to merge: it merges itself. Merge by
   hand only if it stays open (read the run first) or if you ran `prepare` yourself.
3. **Step 2, promote.** The **Open the promote pull request** workflow opens the pull request
   **staging to main** by itself after a push to `staging`. It waits while website changes have
   no image in the manifests yet (merge the release pull request first). Review the changed
   files, wait for checks, **approve**, and **merge with a merge commit, never squash**. To open
   it by hand:

   ```bash
   scripts/release.sh promote
   ```

   `main` having only merge commits that `staging` lacks is normal. If `main` has a real change
   `staging` lacks, the step stops and says so: bring `main` into `staging` with a pull request.

   Approving: GitHub does not let anyone approve their own pull request. The app opens this one,
   so the owner can approve it. A pull request into `main` that the owner opened by hand needs
   the owner's bypass to merge.
4. Watch it roll out (needs the WireGuard tunnel, doc 12, and the Hetzner kubectl context):

   ```bash
   kubectl -n portfolio get pods -w
   kubectl -n portfolio get pods -o jsonpath='{..image}'     # shows the digest now running
   curl -s https://oluwabamiseomolaso.com.ng/api/health
   ```

   You can also watch it in the ArgoCD dashboard (doc 06): the `portfolio` app turns
   **OutOfSync** (git names the new image; the cluster still runs the old one), then
   **Syncing** (the migration Job, then the rolling update), then **Synced** and **Healthy**.
   ArgoCD checks git about every 3 minutes; **Refresh** on the app does it at once.

   The migration job runs first. Then pods are replaced one at a time and a new pod only
   receives visitors when its readiness probe passes, so a broken image never takes the site
   down: the old pods keep serving.

## 3. Roll back

Revert the **promote** pull request (staging to main) on GitHub ("Revert" button), merge the revert pull request.
ArgoCD returns the cluster to the previous digest within a few minutes. (ArgoCD's own
"Rollback" button does nothing here because automatic sync is on and would undo it.)

**The database caveat.** Migrations only go forward. If the bad release included a database
migration, the old app now runs against the newer schema. That works when the migration only
*added* things (a new column or table). It can break when the migration removed or renamed
something. So: **write migrations in two steps** (add first; remove in a later release once
nothing uses it). If a release did remove something, restore from the backup (doc 07)
instead of relying on a revert.

**Not rehearsed yet.** Do one rehearsal when nothing important is happening: release, then
revert, and time it. Write the result below.

| Date | What was rehearsed | Time to recover | Notes |
|---|---|---|---|
| | | | |

## 4. Everything on `staging` goes live together

A promotion carries **all** of `staging`, not only the image: documentation, workflows and
infrastructure files too. That is the point of `staging`: only merge things there that are
ready. If something on `staging` is not ready, finish or revert it before promoting.

## 5. Letting the pipeline open the release pull request (set up once)

After images are published from `staging`, the **Open the release pull request** job does step 1.
It opens the release pull request and **merges it into `staging`** when it changes only the two image
lines, the app opened it, and every check passes; otherwise it stays open and the run shows why.
Leave that pull request to the workflow; merge it by hand only if it is
still open after the run has ended. Nothing merges into `main` by itself. The same app opens the promote pull request (step 2).
Both are skipped until both values below exist.

1. GitHub, your **Settings**, **Developer settings**, **GitHub Apps**, **New GitHub App**.
   Give it any free name, use the repository address as the homepage and untick **Webhook Active**.
2. Under **Repository permissions** set **Contents** and **Pull requests** to **Read and write**.
   Leave the rest alone. Choose **Only on this account**, then create it.
3. On the app's page copy the **Client ID**. Under **Private keys**, generate a key (a `.pem`
   file downloads).
4. **Install App**, on your account, **Only select repositories**: this repository.
5. In the repository, **Settings**, **Secrets and variables**, **Actions**:
   add the **variable** `RELEASE_APP_CLIENT_ID` (the Client ID) and the **secret**
   `RELEASE_APP_PRIVATE_KEY` (the whole contents of the `.pem` file). Then delete the downloaded
   file. Never commit it or paste it into a chat.
6. Test: **Actions**, **Build and publish images**, **Run workflow** on `staging`.

If a newer release pull request appears while an older one is still open, merge the newest and
close the older one. To switch both off, delete the variable.

