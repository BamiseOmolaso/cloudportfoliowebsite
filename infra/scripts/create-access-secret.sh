#!/usr/bin/env bash
# Creates the Kubernetes Secret `portfolio-access`: the two settings that let the site check
# for itself that an admin request came through Cloudflare Access.
# See docs/infra/10-site-structure-and-content.md, section 8.
#
# Run from the repo root:   bash infra/scripts/create-access-secret.sh
set -euo pipefail

ctx="$(kubectl config current-context)"
if [[ "$ctx" != "hetzner-portfolio" ]]; then
  echo "Wrong cluster: '$ctx'. Run: export KUBECONFIG=~/.kube/hetzner-portfolio.yaml" >&2
  exit 1
fi

# ask VARNAME "question" pattern "hint": asks again after a mistake. Ctrl-C saves nothing.
ask() {
  local v
  while true; do
    read -r -p "$2: " v
    [[ "$v" =~ $3 ]] && break
    echo "   Not saved. $4 Try again." >&2
  done
  printf -v "$1" '%s' "$v"
}
ask team "1 of 2. TEAM DOMAIN, ends in .cloudflareaccess.com" '^[a-z0-9-]+\.cloudflareaccess\.com$' \
  "Leave out https:// and any slash at the end."
ask aud "2 of 2. AUD TAG of the admin application" '^[0-9a-f]{64}$' \
  "It is 64 characters long, only 0-9 and a-f."

# A typing mistake in the team name would lock the admin, so ask Cloudflare first.
if ! curl -fsS -m 10 "https://$team/cdn-cgi/access/certs" | grep -q '"kid"'; then
  echo "Nothing saved. Cloudflare does not know the team '$team'." >&2
  exit 1
fi

kubectl -n portfolio create secret generic portfolio-access \
  --from-literal=CF_ACCESS_TEAM_DOMAIN="$team" --from-literal=CF_ACCESS_AUD="$aud" \
  --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "Done. Now restart the site so it reads them:"
echo "  kubectl -n portfolio rollout restart deployment/portfolio"
