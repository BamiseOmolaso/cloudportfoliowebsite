#!/usr/bin/env bash
# Puts ONE new value into a sealed file, for example after replacing a key.
# You type the value at a hidden prompt. Only the encrypted text is written, and nothing in the
# cluster changes until the file is live on `main`. See docs/infra/16-sealed-secrets.md.
#
# Run from the repo root:
#   bash infra/scripts/change-sealed-value.sh <sealed-file> <key>
set -euo pipefail

[[ $# -eq 2 ]] || { echo "Use: bash infra/scripts/change-sealed-value.sh <sealed-file> <key>" >&2; exit 1; }
file="$1" key="$2"

ctx="$(kubectl config current-context)"
if [[ "$ctx" != "hetzner-portfolio" ]]; then
  echo "Wrong cluster: '$ctx'. Run: export KUBECONFIG=~/.kube/hetzner-portfolio.yaml" >&2
  exit 1
fi
for tool in kubeseal jq; do
  command -v "$tool" >/dev/null || { echo "$tool is missing. Run: brew install $tool" >&2; exit 1; }
done

dir="$(mktemp -d)"; trap 'rm -rf "$dir"' EXIT; chmod 700 "$dir"
# `--local` reads and changes the file only, never the cluster.
kubectl annotate --local -f "$file" -o json argocd.argoproj.io/sync-wave=-1 --overwrite > "$dir/old.json"
[[ "$(jq -r .kind "$dir/old.json")" == "SealedSecret" ]] || { echo "$file is not a SealedSecret." >&2; exit 1; }
jq -e --arg k "$key" '.spec.encryptedData | has($k)' "$dir/old.json" >/dev/null || {
  echo "No key '$key' in $file. It has: $(jq -r '.spec.encryptedData | keys | join(", ")' "$dir/old.json")" >&2; exit 1; }

read -rs -p "New value for $key (hidden): " value; echo
[[ -n "$value" ]] || { echo "Empty. Nothing was changed." >&2; exit 1; }

kubectl get --raw /api/v1/namespaces/sealed-secrets/services/http:sealed-secrets:8080/proxy/v1/cert.pem > "$dir/cert.pem"
printf '%s' "$value" | kubeseal --raw --cert "$dir/cert.pem" \
  --namespace "$(jq -r .metadata.namespace "$dir/old.json")" --name "$(jq -r .metadata.name "$dir/old.json")" > "$dir/sealed"

jq --arg k "$key" --rawfile v "$dir/sealed" '.spec.encryptedData[$k] = ($v | rtrimstr("\n"))' "$dir/old.json" > "$dir/new.json"
kubectl annotate --local -f "$dir/new.json" -o yaml argocd.argoproj.io/sync-wave=-1 --overwrite > "$dir/new.yaml"
mv "$dir/new.yaml" "$file"
chmod 644 "$file"
echo "Done. $key in $file is changed (value not shown). Release it, then restart the program that uses it."
