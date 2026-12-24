#!/usr/bin/env bash
# Two-step release, one direction only: feature -> staging -> main.
#
#   (The build workflow runs step 1 itself after publishing images from staging.)
#   scripts/release.sh prepare [run-id]   # step 1: PR INTO staging that points the manifests at
#                                         #   the newest published images (tag + digest)
#   scripts/release.sh promote            # step 2 (after step 1 is merged): PR staging -> main
#                                         #   (the "Open the promote pull request" workflow
#                                         #   runs this itself after every push to staging)
#   scripts/release.sh merge <pr> <commit> # used by the build workflow only: merges the release
#                                         #   PR it just opened, if it changes nothing but the
#                                         #   two image lines and every check passes
#
# Merging the promote PR is what deploys, because ArgoCD follows `main`. This script only
# OPENS pull requests. Needs: gh (logged in), git, perl. If cosign is installed, `prepare`
# also checks the images' signatures first.
set -euo pipefail

REPO="BamiseOmolaso/cloudportfoliowebsite"
# The two image lines live in the Helm chart's settings.
VALUES_FILE="infra/charts/portfolio/values.yaml"
# The files a website image is built from. Keep in step with the paths in build-image.yml.
WEBSITE_PATHS=(Dockerfile .dockerignore package.json package-lock.json prisma src public
  ':(glob)next.config.*' .github/workflows/build-image.yml)

cd "$(git rev-parse --show-toplevel)"
cmd="${1:-prepare}"

case "$cmd" in
prepare)
  if [ -n "$(git status --porcelain)" ]; then
    echo "Your working tree has uncommitted changes. Commit or discard them first." >&2
    exit 1
  fi
  START_REF="$(git rev-parse --abbrev-ref HEAD)"
  git fetch -q origin main staging

  RUN_ID="${2:-$(gh run list --repo "$REPO" --workflow "Build and publish images" --branch staging \
    --status success --limit 1 --json databaseId -q '.[0].databaseId')}"
  [ -n "$RUN_ID" ] || { echo "No successful staging build found." >&2; exit 1; }

  # The build workflow passes the references it has just saved (RELEASE_ARTIFACT_DIR). A person
  # running this by hand downloads them from the chosen run.
  if [ -n "${RELEASE_ARTIFACT_DIR:-}" ]; then
    TMP="$RELEASE_ARTIFACT_DIR"
  else
    TMP="$(mktemp -d)"
    trap 'rm -rf "$TMP"' EXIT
    gh run download "$RUN_ID" --repo "$REPO" --pattern 'image-*' --dir "$TMP"
  fi
  APP_REF="$(cat "$TMP/image-app/image.txt")"
  MIG_REF="$(cat "$TMP/image-migrator/image.txt")"
  TAG="${APP_REF#*:}"; TAG="${TAG%%@*}"      # sha-1234567

  echo "Build run : $RUN_ID"
  echo "App       : $APP_REF"
  echo "Migrator  : $MIG_REF"

  if command -v cosign >/dev/null 2>&1; then
    for ref in "$APP_REF" "$MIG_REF"; do
      cosign verify "${ref%%:*}@${ref#*@}" \
        --certificate-identity-regexp "^https://github.com/${REPO}/" \
        --certificate-oidc-issuer https://token.actions.githubusercontent.com >/dev/null
      echo "Signature OK: ${ref%%@*}"
    done
  else
    echo "(cosign not installed: skipping the signature check)"
  fi

  BRANCH="release/${TAG}"
  if git ls-remote --exit-code --heads origin "$BRANCH" >/dev/null 2>&1; then
    echo "Branch ${BRANCH} already exists on GitHub, so this release was prepared before. Nothing to do."
    exit 0
  fi
  git switch -q -c "$BRANCH" origin/staging
  # If main has commits staging lacks (an older release), bring them in first so the two
  # branches agree. The image lines are rewritten below, so "ours" is safe for them.
  if ! git merge-base --is-ancestor origin/main HEAD; then
    git merge -q --no-edit -X ours origin/main || { echo "Merge of main failed; resolve by hand." >&2; exit 1; }
  fi
  # "@" must be escaped, or perl would read "@sha256" as an array.
  perl -pi -e "s#^  web: ghcr\.io/\S+#  web: ${APP_REF//@/\\@}#" "$VALUES_FILE"
  perl -pi -e "s#^  migrator: ghcr\.io/\S+#  migrator: ${MIG_REF//@/\\@}#" "$VALUES_FILE"
  # A line that was not found would otherwise go unnoticed and release the old image.
  grep -qxF "  web: ${APP_REF}" "$VALUES_FILE" && grep -qxF "  migrator: ${MIG_REF}" "$VALUES_FILE" ||
    { echo "Could not write the image lines in ${VALUES_FILE}." >&2; exit 1; }

  if git diff --quiet && [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/staging)" ]; then
    echo "staging already points at ${TAG}. Nothing to do; run: scripts/release.sh promote"
    git switch -q "$START_REF"; git branch -q -D "$BRANCH"
    exit 0
  fi

  git commit -qam "release: point the manifests at ${TAG}, pinned by digest" || true
  git push -q -u origin "$BRANCH"
  PR_URL="$(gh pr create --repo "$REPO" --base staging --head "$BRANCH" \
    --title "Release ${TAG}: point the manifests at the new image" \
    --body "Points the app and the migration job at ${TAG}, pinned by digest (the tag is only a label). Built by staging run ${RUN_ID}.

When the build workflow opens this, it also merges it once every check passes. If it stays open, read the workflow run, then merge it by hand (docs/infra/runbooks/03-release-and-rollback.md).")"
  echo "$PR_URL"
  # Tell the workflow exactly which pull request and commit it may merge.
  if [ -n "${GITHUB_OUTPUT:-}" ]; then
    { echo "pr=${PR_URL}"; echo "head=$(git rev-parse HEAD)"; } >> "$GITHUB_OUTPUT"
  fi
  git switch -q "$START_REF"
  ;;

merge)
  PR="${2:?pull request address}"; HEAD_SHA="${3:?commit that was pushed}"
  : "${APP_SLUG:?APP_SLUG (the release app) must be set}"
  # The checks must exist and succeed; every other check must finish without failing.
  REQUIRED_CHECKS='["CI Summary","gitleaks","Schema check (kubeconform)"]'
  keep_open() { echo "Not merging, the pull request stays open: $1" >&2; exit 1; }
  # Reading checks can use a different token from the one that merges.
  view() { GH_TOKEN="${CHECKS_TOKEN:-${GH_TOKEN:-}}" gh pr view "$PR" --repo "$REPO" --json "$1"; }
  # A person may merge it while this run is waiting. That is fine, but the log must say so.
  merged_by_someone_else() {
    echo "${PR} was already merged by someone else. Nothing to do."
    exit 0
  }

  INFO="$(view state,baseRefName,headRefName,headRefOid,author,files)"
  field() { jq -r "$1" <<<"$INFO"; }
  [ "$(field .state)" != MERGED ] || merged_by_someone_else
  [ "$(field .state)" = OPEN ] || keep_open "it is not open."
  [ "$(field .baseRefName)" = staging ] || keep_open "it does not target staging."
  [[ "$(field .headRefName)" =~ ^release/sha-([0-9a-f]+)$ ]] || keep_open "it is not from a release branch."
  IMAGE_COMMIT="${BASH_REMATCH[1]}"
  [ "$(field .author.login)" = "app/${APP_SLUG}" ] || keep_open "the release app did not open it."
  [ "$(field .headRefOid)" = "$HEAD_SHA" ] || keep_open "it has commits this run did not push."
  [ "$(field '[.files[].path] | sort | join(" ")')" = "$VALUES_FILE" ] ||
    keep_open "it changes files other than the chart's values.yaml."
  CHANGED="$(GH_TOKEN="${CHECKS_TOKEN:-${GH_TOKEN:-}}" gh pr diff "$PR" --repo "$REPO" | grep -E '^[-+]' | grep -vE '^(\+\+\+|---) ' || true)"
  [ -n "$CHANGED" ] || keep_open "no changed lines were found."
  IMAGE_LINE="^[-+]  (web: ghcr\.io/[a-z0-9-]+/cloudportfoliowebsite|migrator: ghcr\.io/[a-z0-9-]+/cloudportfoliowebsite-migrator):sha-[0-9a-f]+@sha256:[0-9a-f]{64}$"
  if grep -qvE "$IMAGE_LINE" <<<"$CHANGED"; then keep_open "it changes more than the image lines."; fi

  git fetch -q origin staging
  git cat-file -e "${IMAGE_COMMIT}^{commit}" 2>/dev/null || keep_open "commit ${IMAGE_COMMIT} is unknown."
  superseded() {
    git fetch -q origin staging
    ! git diff --quiet "$IMAGE_COMMIT" origin/staging -- "${WEBSITE_PATHS[@]}"
  }
  stop_if_superseded() {
    if superseded; then
      echo "staging has newer website changes than sha-${IMAGE_COMMIT}. Leaving this one; merge the newer release instead."
      exit 0
    fi
  }
  stop_if_superseded

  # Checks register a few seconds apart, so "all passed" must hold twice in a row.
  PREVIOUS=""
  for ((poll = 1; poll <= ${MAX_POLLS:-45}; poll++)); do
    ROLLUP="$(view state,statusCheckRollup)"
    [ "$(jq -r .state <<<"$ROLLUP")" != MERGED ] || merged_by_someone_else
    SUMMARY="$(jq -c --argjson required "$REQUIRED_CHECKS" '
      [.statusCheckRollup[] | {name: (.name // .context),
        result: (if .__typename == "StatusContext" then .state
                 elif .status != "COMPLETED" then "PENDING" else .conclusion end)}] as $c
      | {total: ($c | length),
         failed: [$c[] | select(.result | IN("SUCCESS","SKIPPED","NEUTRAL","PENDING","EXPECTED") | not) | .name],
         pending: [$c[] | select(.result | IN("PENDING","EXPECTED")) | .name],
         missing: ($required - [$c[] | select(.result == "SUCCESS") | .name])}' <<<"$ROLLUP")"
    [ "$(jq '.failed | length' <<<"$SUMMARY")" = 0 ] || keep_open "failed checks: $(jq -r '.failed | join(", ")' <<<"$SUMMARY")"
    if [ "$(jq '(.pending + .missing) | length' <<<"$SUMMARY")" = 0 ]; then
      [ "$SUMMARY" = "$PREVIOUS" ] && break
      PREVIOUS="$SUMMARY"
    else
      PREVIOUS=""
    fi
    [ "$poll" -lt "${MAX_POLLS:-45}" ] || keep_open "checks did not finish in time: $(jq -r '(.pending + .missing) | unique | join(", ")' <<<"$SUMMARY")"
    sleep "${POLL_SECONDS:-20}"
  done

  stop_if_superseded
  gh pr merge "$PR" --repo "$REPO" --merge --match-head-commit "$HEAD_SHA"
  # gh reports success for a pull request that is already merged, so ask GitHub who merged it.
  MERGER="$(GH_TOKEN="${CHECKS_TOKEN:-${GH_TOKEN:-}}" gh api "repos/${REPO}/pulls/${PR##*/}" --jq '.merged_by.login // ""' || true)"
  case "$MERGER" in
  "${APP_SLUG}[bot]") echo "Merged ${PR} after $(jq .total <<<"$SUMMARY") checks." ;;
  "") echo "Asked GitHub to merge ${PR}, but could not confirm who merged it. Check the pull request." ;;
  *) merged_by_someone_else ;;
  esac
  ;;

promote)
  git fetch -q origin main staging
  if git diff --quiet origin/main origin/staging; then
    echo "main and staging are identical. Nothing to promote."
    exit 0
  fi
  # A promotion leaves a merge commit on main that staging does not have. That is harmless.
  # What matters is whether main holds a CHANGE staging lacks (a direct fix on main): merging
  # main into staging would then alter staging's files, or conflict.
  MERGED="$(git merge-tree --write-tree origin/staging origin/main)" || MERGED="conflict"
  if [ "$MERGED" != "$(git rev-parse 'origin/staging^{tree}')" ]; then
    echo "main has changes staging lacks. Bring main into staging with a pull request first." >&2
    exit 1
  fi
  # Do not offer to deploy website changes whose image is not in the manifests yet.
  IMAGE_COMMIT="$(git show "origin/staging:${VALUES_FILE}" |
    sed -nE 's#^  web: ghcr\.io/[^ ]+/cloudportfoliowebsite:sha-([0-9a-f]+)@.*#\1#p' | head -n1)"
  [ -n "$IMAGE_COMMIT" ] || { echo "No image reference found in ${VALUES_FILE} on staging." >&2; exit 1; }
  if ! git diff --quiet "$IMAGE_COMMIT" origin/staging -- "${WEBSITE_PATHS[@]}"; then
    echo "staging has website changes newer than image sha-${IMAGE_COMMIT}. Waiting: merge the release pull request first."
    exit 0
  fi
  OPEN_PR="$(gh pr list --repo "$REPO" --base main --head staging --state open --json url -q '.[0].url')"
  if [ -n "$OPEN_PR" ]; then
    echo "A promote pull request is already open and now includes the latest staging: ${OPEN_PR}"
    exit 0
  fi
  echo "Files this will change on main:"
  git diff --stat origin/main origin/staging | tail -15
  gh pr create --repo "$REPO" --base main --head staging \
    --title "Promote staging to main" \
    --body "Brings main up to date with staging. **Merge with a merge commit, never squash.** Merging deploys: ArgoCD follows main. Rollback: revert this pull request (docs/infra/runbooks/03-release-and-rollback.md)."
  ;;

*)
  echo "Usage: scripts/release.sh prepare [run-id] | merge <pr> <commit> | promote" >&2
  exit 2
  ;;
esac
