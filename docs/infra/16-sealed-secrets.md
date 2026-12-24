# 16 · Sealed Secrets: keeping secrets in git, encrypted

> **Kind: Learn.** Where this fits: [map of all the docs](../README.md).

**Code to review** (click to open the real files):

- Argo CD application: [sealed-secrets.yaml](../../infra/k8s/argocd/applications/sealed-secrets.yaml)
- Its own fence: [02-secrets-project.yaml](../../infra/k8s/argocd/applications/02-secrets-project.yaml)
- Scripts: [seal-secret.sh](../../infra/scripts/seal-secret.sh) · [change-sealed-value.sh](../../infra/scripts/change-sealed-value.sh)
- The secret scanner's one exception: [.gitleaks.toml](../../.gitleaks.toml)

**After this page you can explain:** how a secret can sit in a public repository, what must be backed
up, and how to change a sealed value.

## The problem

Everything on the server comes from git, except the secrets. They are typed in by hand. After losing
the server you would have to find and type every one again.

## The idea

Think of a letterbox. Anybody can push a letter in, and only the owner has the key to take letters out.

| Part | In the letterbox | Where it lives |
|---|---|---|
| **Certificate** (public key) | The slot: it can only lock | Anybody may have it |
| **Sealing key** (private key) | The owner's key: it opens | Only in the cluster, and in your backup |
| **SealedSecret** | A letter in the box | Git |
| **Controller** | The owner, who opens letters | Runs in the cluster |

```mermaid
flowchart LR
  M["Your Mac<br/>seal-secret.sh"] -->|"encrypted file"| G["git"]
  G --> A["Argo CD"]
  A --> SS["SealedSecret"]
  SS -->|"controller opens it"| S["Secret"]
  S --> W["Website"]
```

The website notices nothing. It still reads an ordinary Secret.

## Is it safe in a public repository?

It is made for that, with one honest warning: **git keeps everything for ever.** If somebody ever gets
the sealing key, they can open every sealed file in the history. Then you must replace every secret
itself, not only seal it again. So guard the key like the most important password you own.

A sealed file still shows the **names** of the values, such as `resend-api-key`. It is also locked to
its name and namespace: copied to another namespace, it does not open.

## Which secrets to seal

| Secret | Namespace | Seal it? |
|---|---|---|
| `alert-email`, `backup-heartbeat` | `monitoring`, `postgres` | Yes. Start with one of these: the website does not need them |
| `portfolio-media`, `portfolio-webhooks`, `portfolio-access` | `portfolio` | Yes |
| `r2-backup`, `postgres-credentials` | `postgres` | Yes |
| `portfolio-secrets` | `portfolio` | Yes, last |
| `grafana-admin` | `monitoring` | Only if you use Grafana again |
| `portfolio-tls` and cert-manager's keys | several | No. cert-manager makes them |
| Argo CD's own secrets | `argocd` | No. Argo CD makes them |

## Step 1. Install the controller

Release this branch the usual way. It installs the controller and changes no secret.

```bash
kubectl -n argocd get application sealed-secrets
kubectl -n sealed-secrets get pods
brew install kubeseal jq
```

## Step 2. Back up the sealing key, before sealing anything

```bash
umask 077
kubectl -n sealed-secrets get secret -l sealedsecrets.bitnami.com/sealed-secrets-key -o yaml > ~/sealing-key-backup.yaml
```

Open it and check that it holds a `tls.key`. Store the file in your password manager, then delete it
from your Mac. **Never commit it.** Without this key, a new server cannot open any sealed file.

One backup is enough. By default the controller makes a new key every 30 days, and each would need a new
backup. We switched that off (`keyrenewperiod: "0"`), because a forgotten backup is the bigger danger here.

## Step 3. Seal one secret

The order matters: mark the live Secret **first**.

```bash
# 1. Write the sealed file. This only reads the cluster and prints no value.
bash infra/scripts/seal-secret.sh postgres backup-heartbeat infra/k8s/apps/postgres/05-sealed-backup-heartbeat.yaml

# 2. Allow the controller to take over the Secret that is already there.
kubectl -n postgres annotate secret backup-heartbeat sealedsecrets.bitnami.com/managed=true
```

Commit the file and release it. Then check:

```bash
kubectl -n postgres get sealedsecret
```

`SYNCED` must be `True`. If it says `already exists and is not managed`, step 2 was missed: do it, then
run `kubectl -n sealed-secrets rollout restart deployment/sealed-secrets`.

**Where files go:** `infra/k8s/apps/postgres/`, `infra/k8s/apps/monitoring/`, or for the website
`infra/charts/portfolio/templates/`. Name them `05-sealed-<name>.yaml`: the secret scanner knows that form.

## Changing a value later

Once a secret is sealed, **git is the only place to change it.** The controller undoes a change made in
the cluster, within about a second. So the old `create-…-secret.sh` scripts no longer work for it: they
say "Done", and the old value comes back.

```bash
bash infra/scripts/change-sealed-value.sh infra/k8s/apps/postgres/05-sealed-backup-heartbeat.yaml url
```

Release the file, then restart the program that uses it. A running program keeps the old value:

```bash
kubectl -n portfolio rollout restart deployment/portfolio
```

- **Database passwords:** the database keeps its own copy. Changing only the sealed value locks the
  website out. Change it in Postgres in the same step ([doc 07](07-postgres.md)).
- **Do not roll back over a changed secret.** Undoing that pull request brings the old value back.

## After losing the server

1. Create the namespace and put the key back **before** Argo CD installs the controller:

   ```bash
   kubectl create namespace sealed-secrets
   kubectl apply -f sealing-key-backup.yaml
   ```

2. Hand over to Argo CD. The sealed secrets open by themselves.

If the controller was already running, restart it after step 1.

## If something goes wrong

| What you see | Why | What to do |
|---|---|---|
| `no key could decrypt secret` | Sealed for another cluster, name or namespace, or the key was not put back | Put the key back, or seal again |
| `already exists and is not managed` | The live Secret was not marked first | Step 3, part 2 |
| A value you changed went back | It was changed in the cluster, not in git | Use `change-sealed-value.sh` |
| The secret scan is red on a sealed file | The file name has another form | Name it `05-sealed-<name>.yaml` |

## Going back

Delete the sealed file in a pull request. The real Secret **stays** (tested), because the script adds
`skip-set-owner-references`. Then the old scripts work again.

## The trap the script avoids

`kubectl apply` stores a readable copy of the values in an annotation, and **annotations are not
encrypted**. Our Secrets were made that way. So the script copies only the name, type and values, and it
stops if any value can still be read in the result.

## What was tested

On 24 December 2026, with made-up values, on a temporary local cluster. Argo CD 3.5.3 installed the
controller (0.41.2) from these files.

| Case | Result |
|---|---|
| Take over an existing Secret, marked first | Same value, controller in charge |
| Take over without marking it | Refused, the Secret was untouched |
| Change a Secret in the cluster | Undone within about a second |
| Change one value with the script | New value arrived |
| Delete the sealed file | The Secret stayed |
| Delete the Secret | Came back within a second |
| Copy the file to another namespace | Did not open |
| New controller with a new key | Did not open. Opened after the backup key was put back |
| Secret scanner | Encrypted values pass, a plain value in the same file is found |

The controller used about 11 MB. Not tested: the live server, a real secret, and Argo CD applying the
sealed files themselves (they were applied by hand).

## Links

- [Sealed Secrets](https://github.com/bitnami/sealed-secrets)
- [Argo CD: secret management](https://argo-cd.readthedocs.io/en/stable/operator-manual/secret-management/)

---

## Check yourself

1. Why can anybody have the certificate, but not the sealing key?
2. What happens if you change a sealed Secret with `kubectl`?
3. Which one thing must be backed up, and when?
4. Somebody got the sealing key. Why is sealing everything again not enough?
