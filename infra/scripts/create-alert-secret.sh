#!/usr/bin/env bash
# Creates the Kubernetes Secrets that let the server email its warnings:
#   alert-email       (namespace monitoring)  the Resend key, the two addresses, a heartbeat address
#   backup-heartbeat  (namespace postgres)    the heartbeat address for the nightly backup
# See docs/infra/13-monitoring.md.
#
# Run from the repo root:   bash infra/scripts/create-alert-secret.sh
set -euo pipefail

ctx="$(kubectl config current-context)"
if [[ "$ctx" != "hetzner-portfolio" ]]; then
  echo "Wrong cluster: '$ctx'. Run: export KUBECONFIG=~/.kube/hetzner-portfolio.yaml" >&2
  exit 1
fi

ask() { # ask VARNAME "prompt" pattern [secret]
  local v
  if [[ "${4:-}" == "secret" ]]; then read -rs -p "$2: " v; echo; else read -r -p "$2: " v; fi
  [[ "$v" =~ $3 ]] || { echo "That does not look right for $1. Nothing was saved." >&2; exit 1; }
  printf -v "$1" '%s' "$v"
}
email='^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+$'
ask from       "Send from (an address on your Resend domain)" "$email"
ask to         "Send warnings to (your own inbox)" "$email"
ask resend_key "Resend API key (sending access only)" '^re_[A-Za-z0-9_]+$' secret
ask server_url "Healthchecks address for the server check" '^https://hc-ping\.com/[A-Za-z0-9/_-]+$' secret
ask backup_url "Healthchecks address for the backup check" '^https://hc-ping\.com/[A-Za-z0-9/_-]+$' secret

dir="$(mktemp -d)"; trap 'rm -rf "$dir"' EXIT; chmod 700 "$dir"
printf '%s' "$from"       > "$dir/from"
printf '%s' "$to"         > "$dir/to"
printf '%s' "$resend_key" > "$dir/resend-api-key"
printf '%s' "$server_url" > "$dir/heartbeat-url"
printf '%s' "$backup_url" > "$dir/url"

kubectl -n monitoring create secret generic alert-email \
  --from-file="$dir/from" --from-file="$dir/to" --from-file="$dir/resend-api-key" \
  --from-file="$dir/heartbeat-url" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
kubectl -n postgres create secret generic backup-heartbeat \
  --from-file="$dir/url" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "Done. Saved alert-email and backup-heartbeat (values not shown)."
