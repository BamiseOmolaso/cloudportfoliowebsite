#!/usr/bin/env bash
# Checks Prometheus' settings and tests its warnings against made-up measurements.
# Uses `promtool` when it is installed, otherwise the one inside the Prometheus image.
# Run from anywhere: bash infra/scripts/test-alert-rules.sh
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
config="$root/infra/k8s/apps/monitoring/10-prometheus-config.yaml"
work="$(mktemp -d)"

# The two files live inside a Kubernetes ConfigMap. Take each one out and remove its indent.
awk '/^  prometheus\.yml: \|/{on=1; next} /^  [^ ]/{on=0} on' "$config" | sed 's/^    //' > "$work/prometheus.yml"
awk '/^  rules\.yml: \|/{on=1; next} /^  [^ ]/{on=0} on' "$config" | sed 's/^    //' > "$work/rules.yml"
cp "$root/infra/tests/slo-rules.test.yml" "$work/"
sed -i.bak "s|/etc/prometheus/rules.yml|rules.yml|" "$work/prometheus.yml"

if command -v promtool > /dev/null; then
  cd "$work"
  run() { promtool "$@"; }
else
  image="$(sed -n 's/^ *image: \(prom\/prometheus:.*\)$/\1/p' "$root/infra/k8s/apps/monitoring/20-prometheus.yaml")"
  chmod -R a+rX "$work"
  run() { docker run --rm -v "$work:/work:ro" -w /work --entrypoint promtool "$image" "$@"; }
fi

run check config prometheus.yml
run test rules slo-rules.test.yml
