# Runbook 04 · Rebuild the platform

> **Kind: Do.** Where this fits: [map of all the docs](../../README.md).

One ordered path from "the server is gone" to "the site works again". Each step says **why**, what
to **run**, what you **should see**, and where to read more. **Do not move on until you see it.**
If you see something different, stop and find out why. Correct this page as you use it.

Allow most of a day the first time.

> **Do not use this to make a practice copy beside the live site.** The Terraform files use the
> live names and the real web address. Running them elsewhere can point your domain at the new
> machine. A practice copy needs its own settings first.

## Which situation are you in?

| What is lost | Follow |
|---|---|
| The server is broken but still exists | [Doc 01, section 12](../01-terraform-hetzner.md) replaces it, then continue here from step 3 |
| The server is gone; the data disk, Cloudflare and GitHub are fine | All steps. Skip step 9 |
| The server **and** the data disk are gone | All steps, including step 9 (restore the database) |
| Terraform's state, or a whole account, is gone | Stop. Resources that still exist must be **imported** into Terraform before any apply. See [doc 09, section 6](../09-domain-cutover.md) for how an import works |

**Never delete the data disk or the backup bucket while rebuilding.**

## Step 0. Collect what is not in git

Git holds the recipe. It does not hold these. Find them before you start.

| Item | Used in step |
|---|---|
| Logins for Hetzner, Cloudflare, GitHub, Resend, Redis Cloud, Google reCAPTCHA | Several |
| Hetzner token, R2 key ID and secret, Cloudflare `terraform-dns` token (Mac Keychain or password manager) | 1 |
| Your SSH key and its passphrase (or make a new one) | 1 |
| **The two database passwords** (`postgres-password`, `app-password`) | 7 |
| The backup bucket's key ID and secret | 7 |
| Cloudflare `cert-manager-dns01` token, and your email address | 6 |
| Admin login email and password, Resend key and sender address, contact email, Redis URL, reCAPTCHA secret key | 10 |
| Media bucket key, Resend webhook secret, a Grafana password | 10 |

**If secrets are sealed** ([doc 16](../16-sealed-secrets.md)), you also need the backup of the sealing
key. Put it back before step 8. Every secret with a sealed file in git then returns by itself.

A lost token can be replaced by making a new one in that service. **If the data disk survived, the
database passwords must be the same as before**, because the database keeps them on that disk.

What survives outside the server: the code and the program images (GitHub), pictures and CVs
(Cloudflare R2), database backups (R2), DNS and certificate settings (Cloudflare).

## Step 1. Prepare your laptop

**Why:** every later step runs from here.

```bash
brew install ansible wireguard-tools kubectl gh
brew tap hashicorp/tap
brew install hashicorp/tap/terraform
git clone https://github.com/BamiseOmolaso/cloudportfoliowebsite.git
cd cloudportfoliowebsite
```

Then set up the `hetzner` command that loads the secrets ([doc 01, section 6.0b](../01-terraform-hetzner.md)),
create the two local files `terraform.tfvars` and `backend.hcl` (section 6.4), and put your current
address in `admin_cidrs` (section 6.3). If you made a new SSH key, put its public half in
`ssh_public_key`.

**You should see:** `hetzner` ends with `Hetzner environment loaded`.

## Step 2. Create the server (Terraform)

**Why:** creates the server, firewall, network and disk attachment, and points the web address at
the new server.

First, in the Hetzner website, look under **Volumes** and note whether the data disk still exists.

```bash
hetzner
cd infra/terraform/envs/prod
terraform init -backend-config=backend.hcl
terraform plan
```

**You should see:** things **added** for what is missing, and the DNS records **changed** to the new
address. If the data disk survived, the plan must **not** destroy or create the volume. Read every
line.

The moment you apply, visitors are sent to the new server. They see errors until step 10.

```bash
terraform apply
terraform output -raw server_ipv4
terraform output -raw data_volume_device
```

**Why it matters:** write both values down for step 3. If your address list or key changed, update
the GitHub secrets `TF_VAR_ADMIN_CIDRS` and `TF_VAR_SSH_PUBLIC_KEY` too, or the next pipeline run
will put the old values back.

## Step 3. Lock the server down (Ansible)

**Why:** admin user, updates, login protection, data disk. Detail: [doc 03](../03-ansible-harden-server.md).

```bash
cd ../../../ansible
ssh-add --apple-use-keychain ~/.ssh/hetzner_portfolio
ansible-galaxy collection install -r requirements.yml
cp -n inventory/hosts.example.yml inventory/hosts.yml
```

Edit `inventory/hosts.yml`: new address, disk path, and your tunnel device list
([doc 12](../12-wireguard.md), step 3). If the server has the same address as before, forget its old
identity with `ssh-keygen -R <server-ip>`.

```bash
ansible all -u root -m apt -a "update_cache=yes"
ansible-playbook playbooks/01-bootstrap.yml -u root
ansible all -u root -m reboot
ssh -i ~/.ssh/hetzner_portfolio bamise@<server-ip> "sudo whoami; df -h /srv/data; sudo ls /srv/data/postgres"
```

**You should see:** `failed=0`; then `root`, the data disk, and (if the disk survived) a `pgdata`
folder. Only then:

```bash
ansible-playbook playbooks/02-lock-ssh.yml -u bamise
```

## Step 4. Install Kubernetes

**Why:** the supervisor that runs every program. Detail: [doc 04](../04-k3s-kubernetes.md).

```bash
ansible-playbook playbooks/03-k3s.yml -u bamise
export KUBECONFIG=~/.kube/hetzner-portfolio.yaml
kubectl config current-context
kubectl get nodes
```

**You should see:** `hetzner-portfolio`, and one node `Ready`.

## Step 5. Rebuild the private tunnel

**Why:** the new server has new tunnel keys. Detail: [doc 12](../12-wireguard.md).

From `infra/ansible`:

```bash
ansible-playbook playbooks/04-wireguard.yml -u bamise
```

Copy the **server public key** it prints. Then, from the project folder:

```bash
SERVER_PUBLIC_KEY=<printed above> SERVER_ENDPOINT=<server-ip> bash infra/scripts/wireguard-client.sh
sudo env PATH="/opt/homebrew/bin:$PATH" wg-quick up ~/.config/wireguard-hetzner/hetzner.conf
ping -c 2 10.8.0.1
kubectl config set-cluster hetzner-portfolio --server=https://10.8.0.1:6443
kubectl get nodes
```

(If an old tunnel is up, run the same command with `down` first.)

**You should see:** two ping replies and the node `Ready`.

## Step 6. Certificates (cert-manager)

**Why:** gets the HTTPS certificate. Detail: [doc 05, steps B to D and G](../05-domain-and-https.md).

```bash
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.21.2/cert-manager.yaml
kubectl -n cert-manager get pods
```

When all three are `Running`:

```bash
read -rsp "Paste cert-manager-dns01 token: " CF_TOKEN; echo
kubectl -n cert-manager create secret generic cloudflare-api-token --from-literal=api-token="$CF_TOKEN"
unset CF_TOKEN
read -rp "Your email: " LE_EMAIL
sed "s/REPLACE_WITH_YOUR_EMAIL/$LE_EMAIL/" infra/k8s/cert-manager/cluster-issuers.yaml | kubectl apply -f -
kubectl get clusterissuer
```

**You should see:** both issuers `READY True`. In Cloudflare, **SSL/TLS** should still say
**Full (strict)**.

## Step 7. Database secrets

**Why:** the database cannot start without them. Detail: [doc 07, sections 6 and 7](../07-postgres.md).

```bash
kubectl apply -f infra/k8s/apps/postgres/00-namespace.yaml
read -rsp "Postgres superuser password: " PGPW; echo
read -rsp "App password: " APPPW; echo
kubectl -n postgres create secret generic postgres-credentials \
  --from-literal=postgres-password="$PGPW" --from-literal=app-password="$APPPW"
unset PGPW APPPW
kubectl -n postgres create secret generic r2-backup \
  --from-literal=access-key-id="$(security find-generic-password -a "$USER" -s portfolio-r2-backup-key-id -w)" \
  --from-literal=secret-access-key="$(security find-generic-password -a "$USER" -s portfolio-r2-backup-secret -w)" \
  --from-literal=endpoint="https://<your-account-id>.r2.cloudflarestorage.com" \
  --from-literal=bucket=portfolio-db-backups
```

New passwords (only when the disk is new): `openssl rand -hex 24`.

## Step 8. Hand over to Argo CD

**Why:** it installs the database, website and monitoring from `main`. Detail:
[doc 06, sections 5 to 7](../06-argocd-gitops.md).

Create the Grafana login and the email settings for warnings first, then install:

```bash
bash infra/scripts/create-grafana-secret.sh
bash infra/scripts/create-alert-secret.sh
kubectl create namespace argocd
kubectl apply -n argocd --server-side --force-conflicts \
  -f https://raw.githubusercontent.com/argoproj/argo-cd/v3.5.3/manifests/install.yaml
kubectl -n argocd get pods
```

When they are `Running`:

```bash
kubectl apply -f infra/k8s/argocd/root-app.yaml
kubectl -n argocd get applications
kubectl -n postgres get pods
```

**You should see:** `postgres-0` become `1/1 Running`. The website waits, because its secrets do
not exist yet. **That is intended**: the database must be filled first.

Change the Argo CD admin password (doc 06, section 6).

## Step 9. Restore the database (only if the disk was new)

**Why:** a new disk gives an empty database. Do this **before** step 10, while nothing else is
writing to it.

1. In Cloudflare, open the bucket `portfolio-db-backups`, folder `daily/`, and download the newest
   `portfolio-....dump` to your laptop. It contains personal data: keep it outside the project.
2. Load it:

```bash
kubectl -n postgres exec -i postgres-0 -- pg_restore -U postgres --dbname=portfolio \
  --no-owner --role=portfolio_app --exit-on-error < ~/Downloads/portfolio-<time>.dump
```

3. Check, then delete the downloaded file:

```bash
kubectl -n postgres exec postgres-0 -- psql -U postgres -d portfolio -c "\dt"
rm ~/Downloads/portfolio-<time>.dump
```

**You should see:** the list of tables, each owned by `portfolio_app`.

**If it says a table already exists**, the database was not empty. Stop and look before changing
anything.

## Step 10. Website secrets

**Why:** the website needs its settings. Detail: [doc 08, section 5](../08-the-application.md) and
[doc 11](../11-images-and-media.md).

```bash
bash infra/scripts/create-portfolio-secrets.sh
bash infra/scripts/create-media-secret.sh
bash infra/scripts/create-webhook-secret.sh
bash infra/scripts/create-access-secret.sh
kubectl -n portfolio rollout restart deployment/portfolio
kubectl -n portfolio get pods
kubectl -n portfolio get certificate
```

**You should see:** the migrate pod `Completed`, the website `1/1 Running`, the certificate
`READY True`. If Argo CD gave up waiting, press **Sync** on `portfolio` in its dashboard.

## Step 11. Prove everything works

| Check | Expected |
|---|---|
| `curl -sI https://oluwabamiseomolaso.com.ng/` | `200` |
| `curl -sI https://www.oluwabamiseomolaso.com.ng/blog` | `301` to the address without `www` |
| Posts and projects on the site | Your content is there |
| Sign in at `/admin` | Works |
| Send the contact form | The email arrives |
| Admin, Media, upload a picture | It appears |
| `kubectl -n argocd get applications` | All `Synced` and `Healthy` |
| Take a backup and run the restore test ([doc 07, steps F and G](../07-postgres.md)) | `RESTORE TEST PASSED` |
| Grafana ([doc 13](../13-monitoring.md)) | Graphs show data |

## Step 12. GitHub, only if the repository was recreated

Add the secrets and variables from [doc 01, section 8](../01-terraform-hetzner.md), and set up the
release bot ([runbook 03, section 5](03-release-and-rollback.md)).

## Check yourself

Explain without looking:

1. Why does step 9 come before step 10?
2. Which items can never be rebuilt from git?
3. What happens if you type new database passwords when the old disk survived?
