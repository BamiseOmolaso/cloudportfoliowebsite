# Runbook: release a new version, and roll it back

> **Kind: Do.** Where this fits: [map of all the docs](../../README.md).

**Use this when** a change is merged to `staging` and you want it live, or when a release
went wrong and you want the previous version back.

A **runbook** is a short checklist for a known job. Follow it top to bottom.

**The short version.** You merge your change into `staging`. The release app (a "bot") builds the
new image, writes it into the settings files, and opens a pull request **staging to main**. You
approve and merge that one. Merging it puts the change live.

| Pull request | Who merges it |
|---|---|
| Your change, into `staging` | You |
| "Release sha-...", into `staging` | The bot, after its checks pass |
| "Promote staging to main" | You, after approving |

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
  A -->|"bot: release.sh prepare"| P1["PR into staging<br/>manifests point at the new digest"]
  P1 -->|"bot merges when checks pass"| ST2["staging"]
  ST2 -->|"bot: release.sh promote"| P2["PR staging to main"]
  P2 -->|"you approve and merge"| M["main"]
  M --> ARGO["ArgoCD syncs<br/>1. migrate job<br/>2. rolling update"]
```

Merging the **promote** pull request (staging to main) is the deployment. Nothing else deploys.
Because everything flows forward, `staging` and `main` never disagree about the image.

## 2. Release

1. Make sure the change is merged to `staging` and its **Build and publish images** run is
   green (Actions tab). A change that touches no website file builds nothing, so there is
   nothing to release.
2. **Step 1, point the manifests at the new image. The bot does this.** The build workflow opens a
   pull request titled "Release sha-..." into `staging` and merges it when every check passes
   (usually a minute or two later). **Leave it alone.** Merge it yourself only if it is still open
   after the workflow run has ended, and read the run first to see why.

   **By hand** (only if the bot is switched off or failed), from a clean working tree:

   ```bash
   scripts/release.sh prepare
   ```

   It takes the newest successful staging build, checks the signatures if `cosign` is
   installed, writes `tag@digest` for both images into the chart's settings
   (`infra/charts/portfolio/values.yaml`) and opens a pull request **into `staging`**, which you then merge. (To use
   an older build, pass its run number: `scripts/release.sh prepare 37239706932`. If `main` ever has
   commits `staging` lacks, this step brings them in first.) It touches only infrastructure files,
   so it does not trigger another image build.

   `prepare` refuses to run if the working tree has *any* change, **untracked files
   included** (for example `.vscode/`). Rather than touching those files, run it from a
   clean checkout: `git worktree add --detach <dir> origin/staging`, then
   `bash scripts/release.sh prepare` inside it, then `git worktree remove <dir>`. In a
   detached checkout the script ends with `fatal: a branch is expected`; that is harmless,
   because the pull request was already opened.
3. **Does this release change the database?** Look for new folders in `prisma/migrations/` in the
   promote pull request. If there are none, go on. If there is one:

   - The **Migration safety** check is green.
   - If a statement carries an `old-version-ok` comment, its reason is true **for the version that is
     live now**, not only for the code on `staging`.
   - If it is one step of a staged change, the step before it is already live
     ([doc 17](../17-safe-releases.md)).
   - If it removes, renames or rewrites data, take an extra backup just before promoting, and check
     that the job completed ([doc 07](../07-postgres.md), step F). Other releases don't need one: the
     nightly backup is enough.

     ```bash
     JOB=db-backup-before-release-$(date +%Y%m%d%H%M)
     kubectl -n postgres create job --from=cronjob/db-backup "$JOB"
     kubectl -n postgres wait --for=condition=complete --timeout=5m "job/$JOB"
     ```
4. **Step 2, promote.** The **Open the promote pull request** workflow opens the pull request
   **staging to main** by itself after a push to `staging`. It waits while website changes have
   no image in the manifests yet (until the release pull request is merged). Review the changed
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
5. Watch it roll out (needs the WireGuard tunnel, doc 12, and the Hetzner kubectl context):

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
something. So: **change the database in steps** (add first; remove in a later release once
nothing uses it, [doc 17](../17-safe-releases.md)). Then going back **one** release is safe. Going back
two may not be. If a release did remove something, restore from the backup (doc 07)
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

## 5. Setting up the release app (done once)

The bot is a small GitHub App. The **Open and merge the release pull request** job uses it for step 1.
It merges only when the pull request changes nothing but the two image lines, the app opened it, and
every check passes; otherwise the pull request stays open and the run shows why. Nothing merges into
`main` by itself. The same app opens the promote pull request (step 2). Both are skipped if the two
values below are missing.

This is already set up. Follow these steps only to recreate it.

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

