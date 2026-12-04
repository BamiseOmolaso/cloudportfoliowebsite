#!/usr/bin/env bash
# Creates the Kubernetes Secret `grafana-admin`: the login for the dashboards.
# See docs/infra/12-monitoring.md.
#
# Run from the repo root:   bash infra/scripts/create-grafana-secret.sh
set -euo pipefail

ctx="$(kubectl config current-context)"
if [[ "$ctx" != "hetzner-portfolio" ]]; then
  echo "Wrong cluster: '$ctx'. Run: export KUBECONFIG=~/.kube/hetzner-portfolio.yaml" >&2
  exit 1
fi

read -rs -p "Choose a Grafana admin password (12 characters or more): " secret; echo
[[ ${#secret} -ge 12 ]] || { echo "Too short." >&2; exit 1; }

tmp="$(mktemp)"; trap 'rm -f "$tmp"' EXIT; chmod 600 "$tmp"
printf 'admin-user=admin\nadmin-password=%s\n' "$secret" > "$tmp"

kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f - >/dev/null
kubectl -n monitoring create secret generic grafana-admin \
  --from-env-file="$tmp" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "Done. Stored the Grafana login in grafana-admin (password not shown)."
