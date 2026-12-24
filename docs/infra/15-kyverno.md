# 15 · Kyverno: checking images before they run

> **Kind: Learn.** Where this fits: [map of all the docs](../README.md).

**Code to review** (click to open the real files):

- The rule: [10-signed-website-images.yaml](../../infra/k8s/apps/kyverno-policies/10-signed-website-images.yaml)
- Argo CD applications: [kyverno.yaml](../../infra/k8s/argocd/applications/kyverno.yaml) · [kyverno-policies.yaml](../../infra/k8s/argocd/applications/kyverno-policies.yaml)
- Its own fence: [01-policy-project.yaml](../../infra/k8s/argocd/applications/01-policy-project.yaml)
- Where images are signed: [build-image.yml](../../.github/workflows/build-image.yml)

**After this page you can explain:** what an admission check is, what our rule asks, how to read its
reports, and how to go from reporting to refusing.

## The words

| Word | In everyday words |
|---|---|
| **Admission** | The moment Kubernetes decides whether to accept something new |
| **Webhook** | Kubernetes asking another program "is this all right?" before it accepts |
| **Kyverno** | The program that answers, using rules written as YAML |
| **Policy** | One rule |
| **Audit** | Report a broken rule, and let it through |
| **Deny** | Refuse it |
| **Signature** | Proof of who made an image and that it has not changed |
| **Attestation** | A statement about an image, such as how it was built |

## How it works here

```mermaid
flowchart LR
  A["Argo CD<br/>new version"] --> S["API server"]
  S -->|"new pod"| K["Kyverno"]
  K -->|"who signed this?"| R["Image registry"]
  K -->|"result"| P["Report"]
  S --> N["The pod starts"]
```

The rule covers pods in the `portfolio` namespace that use one of the website's two images. It asks:

1. Is the image named by **digest**? A tag can be moved to another image, a digest cannot.
2. Is it **signed** by our `build-image.yml` workflow, on the `staging` branch? A signature by anybody
   else does not count.

**It only reports (`Audit`).** Nothing is refused.

## Safety choices

| Choice | Why |
|---|---|
| `Audit` first | A mistake in a rule must not stop a release |
| `failurePolicy: Ignore` | If Kyverno is down or cannot reach the registry, pods start anyway |
| Two of its four parts are off | We do not use them, and memory is short |
| `mutateDigest: false` | Kyverno looks, and never changes a pod |
| A separate Argo CD project | Kyverno needs cluster-wide rights. The website and database do not get them |

`Ignore` has a price: while Kyverno is down, nothing is checked. For one small server, a website that
starts matters more. A company with several servers would run three copies and choose `Fail`.

## Read the reports

```bash
kubectl -n portfolio get policyreports.wgpolicyk8s.io
```

One line for each object. `PASS`, `FAIL` and `ERROR` are counts. To see the reasons:

```bash
kubectl -n portfolio get policyreports.wgpolicyk8s.io -o json \
  | jq -r '.items[] | .scope as $s | .results[]? | [$s.kind, $s.name, .result, .message] | @tsv'
```

| Result | Meaning |
|---|---|
| `pass` | Signed by our pipeline, or not one of our images |
| `fail` | Not signed by us, or named by tag only |
| `error` | The check could not run, for example because the image does not exist |

## From Audit to Deny

1. Leave it on `Audit` for at least two real releases.
2. Check that the website and the migration job both show `pass`, and that nothing shows `fail`.
3. In a pull request, change `validationActions: [Audit]` to `[Deny]`.
4. After it is live, make one small release and watch it start.

**If it blocks something it should not:** change it back to `[Audit]` with a pull request. A running
website is never stopped by a rule: rules are only asked about **new** pods. The old version keeps
running until the new one is ready.

## Check an image yourself

The same question, asked from your laptop with cosign:

```bash
cosign verify ghcr.io/bamiseomolaso/cloudportfoliowebsite@sha256:<digest> \
  --certificate-identity https://github.com/BamiseOmolaso/cloudportfoliowebsite/.github/workflows/build-image.yml@refs/heads/staging \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

The digest is in [values.yaml](../../infra/charts/portfolio/values.yaml). **Always give the identity.** A
valid signature only says that *somebody* signed it.

### And the attestations?

Every published image carries two: the **SBOM** (what is inside) and the **provenance** (which commit,
branch and run built it).

```bash
IMAGE=ghcr.io/bamiseomolaso/cloudportfoliowebsite@sha256:<digest>
docker buildx imagetools inspect $IMAGE --format '{{ json .SBOM.SPDX }}' | jq '.packages | length'
docker buildx imagetools inspect $IMAGE --format '{{ json .Provenance.SLSA }}' | jq .runDetails.builder
```

They have no signature of their own. They are part of the image index, and the digest we sign covers the
whole index. So: **verify the signature on the digest first, then read the attestations through that same
digest**, never through a tag.

That is why `cosign verify-attestation` and `gh attestation verify` find nothing here. Those look for
attestations that were signed one by one (`cosign attest`, or GitHub's `attest-build-provenance` action).
Signing them one by one would let a Kyverno rule check what they say, for example "built from `staging`".

## Upgrading Kyverno

1. Read the release notes and the chart's upgrade notes. Never skip a minor version.
2. If the notes mention a **CRD migration**, set `crds.migration.enabled: true` for that upgrade. It is
   off because a first installation does not need it.
3. Change `targetRevision` in `kyverno.yaml`, in its own pull request.

The rule uses `ImageValidatingPolicy`. Many examples on the internet use `ClusterPolicy`, the older kind,
which Kyverno is retiring.

## Turning it off

- **Only the rule:** remove `kyverno-policies.yaml` and the rule's folder in a pull request, then
  `kubectl delete imagevalidatingpolicy signed-website-images`. Argo CD forgets an application without
  deleting what it made.
- **In an emergency,** if pods cannot start and you suspect Kyverno: remove its webhooks. Kyverno makes
  them again when it is healthy.

  ```bash
  kubectl get validatingwebhookconfigurations,mutatingwebhookconfigurations -o name | grep kyverno | xargs kubectl delete
  ```

## What was tested

On 24 December 2026, on a temporary local cluster with the same Argo CD version (3.5.3), Kyverno 1.20.0
installed by Argo CD from these files, and the real published images:

| Case | Audit | Deny |
|---|---|---|
| Website image, signed, by digest | pass | accepted |
| Migrator image, signed, by digest | pass | not tried |
| Website image by tag only | fail, accepted | refused |
| Signature from another workflow than the rule expects | not tried | refused |
| An image that does not exist | error, accepted | not tried |
| Another image (Postgres) | pass | not tried |
| Kyverno switched off | accepted | not tried |

Kyverno used about 220 MB with a few pods. Not tested: the live server, and Argo CD applying the rule
itself from `main` (it was applied by hand).

## Links

- [Kyverno: ImageValidatingPolicy](https://kyverno.io/docs/policy-types/image-validating-policy/)
- [Kyverno with Argo CD](https://kyverno.io/docs/installation/platform-notes/)
- [Kubernetes: admission webhooks](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/)
- [SLSA: provenance](https://slsa.dev/provenance)

---

## Check yourself

1. What is the difference between Audit and Deny?
2. Why does the rule name the workflow, and not only ask for a signature?
3. What happens to a new pod while Kyverno is down, and why did we choose that?
4. Why must you read an attestation through the digest you verified?
