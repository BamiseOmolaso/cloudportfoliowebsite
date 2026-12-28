#!/usr/bin/env bash
# Encrypts a Secret that already exists in the cluster into a file that is safe to commit.
# It reads the Secret and writes one local file. It changes nothing in the cluster and prints
# no values. See docs/infra/16-sealed-secrets.md.
#
# Run from the repo root:
#   bash infra/scripts/seal-secret.sh <namespace> <secret-name> <output-file>
set -euo pipefail

[[ $# -eq 3 ]] || { echo "Use: bash infra/scripts/seal-secret.sh <namespace> <secret-name> <output-file>" >&2; exit 1; }
ns="$1" name="$2" out="$3"

ctx="$(kubectl config current-context)"
if [[ "$ctx" != "hetzner-portfolio" ]]; then
  echo "Wrong cluster: '$ctx'. Run: export KUBECONFIG=~/.kube/hetzner-portfolio.yaml" >&2
  exit 1
fi
for tool in kubeseal jq; do
  command -v "$tool" >/dev/null || { echo "$tool is missing. Run: brew install $tool" >&2; exit 1; }
done

dir="$(mktemp -d)"; trap 'rm -rf "$dir"' EXIT; chmod 700 "$dir"

# The public half of the sealing key. It can only lock, so it is not a secret.
kubectl get --raw /api/v1/namespaces/sealed-secrets/services/http:sealed-secrets:8080/proxy/v1/cert.pem > "$dir/cert.pem"

# Keep only the name, type and data. `kubectl apply` stores a copy of the values in an
# annotation, and annotations are NOT encrypted, so copying them would publish the secret.
#   managed: the controller may take over the Secret that is already there
#   skip-set-owner-references: deleting the sealed file never deletes the real Secret
kubectl -n "$ns" get secret "$name" -o json | jq '{
    apiVersion, kind, type, data,
    metadata: {
      name: .metadata.name, namespace: .metadata.namespace,
      annotations: {
        "sealedsecrets.bitnami.com/managed": "true",
        "sealedsecrets.bitnami.com/skip-set-owner-references": "true"
      }
    }
  }' > "$dir/secret.json"
kubeseal --cert "$dir/cert.pem" --format yaml < "$dir/secret.json" > "$dir/plain-order.yaml"

# For Argo CD: open it before the programs that need it (wave -1), and do not give up when the
# SealedSecret type is not installed yet (a rebuild from nothing).
kubectl annotate --local -f "$dir/plain-order.yaml" -o yaml \
  argocd.argoproj.io/sync-wave=-1 \
  argocd.argoproj.io/sync-options=SkipDryRunOnMissingResource=true > "$dir/sealed.yaml"

# Last check before the file reaches the repository: no value may appear in it, plain or base64.
# Values under 6 characters are skipped, because they could match by chance.
jq -r '.data[] | ., (@base64d | split("\n")[])' "$dir/secret.json" | awk 'length($0) >= 6' > "$dir/values"
if [[ -s "$dir/values" ]] && grep -qFf "$dir/values" "$dir/sealed.yaml"; then
  echo "Stopped: a value is readable in the result. Nothing was written." >&2
  exit 1
fi

mv "$dir/sealed.yaml" "$out"
chmod 644 "$out"
echo "Done. $out holds $(jq '.data | length' "$dir/secret.json") encrypted value(s) from $ns/$name."
