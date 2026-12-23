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

# ask VARNAME "question" pattern "hint when it looks wrong" [secret]
# Asks again after a mistake. Ctrl-C stops without saving anything.
ask() {
  local v
  while true; do
    if [[ "${5:-}" == "secret" ]]; then
      read -rs -p "$2 (hidden as you paste): " v; echo
    else
      read -r -p "$2: " v
    fi
    [[ "$v" =~ $3 ]] && break
    echo "   Not saved. $4 Try again." >&2
  done
  printf -v "$1" '%s' "$v"
}
email='^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
ping='^https://hc-ping\.com/[A-Za-z0-9/_-]+$'
echo "Five questions. The first two are EMAIL ADDRESSES, not keys."
ask from "1 of 5. EMAIL ADDRESS the warnings come from, for example alerts@your-domain" "$email" \
  "This one is an email address with an @, not a key."
ask to "2 of 5. YOUR OWN EMAIL ADDRESS, where warnings should arrive" "$email" \
  "This one is an email address with an @, not a key."
ask resend_key "3 of 5. RESEND API KEY, starts with re_" '^re_[A-Za-z0-9_]+$' \
  "The Resend key starts with re_." secret
ask server_url "4 of 5. PING ADDRESS of the 'Portfolio server' check, starts with https://hc-ping.com/" "$ping" \
  "It starts with https://hc-ping.com/." secret
while true; do
  ask backup_url "5 of 5. PING ADDRESS of the 'Portfolio backup' check, starts with https://hc-ping.com/" "$ping" \
    "It starts with https://hc-ping.com/." secret
  [[ "$backup_url" != "$server_url" ]] && break
  echo "   Not saved. That is the server check's address again. Copy the one from the backup check." >&2
done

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
