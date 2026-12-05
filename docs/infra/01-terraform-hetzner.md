# 01 · Terraform: creating the server

**After this page you can explain:** what Terraform is, what it created for me, where it keeps its
memory, and how a change to the server gets approved.

Reading this page changes nothing. Only `terraform apply` creates or changes anything.

---

## 1. The idea

I could create a server by clicking around Hetzner's website, but nobody remembers what was
clicked. **Terraform** lets me describe what I want in text files instead.

| Command | In everyday words |
|---|---|
| `terraform plan` | "Show me what you would change." A preview |
| `terraform apply` | "Do it" |

I describe the **result** I want ("one server of this size, with this firewall"), not the steps.
Terraform compares that with what exists and works out the difference. The files are in git, so
every change to the server is reviewed and recorded.

## 2. What it creates

```
Internet ──► Firewall ──► Server (Ubuntu 24.04)
  web: from Cloudflare only     ├─ its own disk
  remote control: only me       └─ data disk (for the database)
                                Private network 10.0.0.0/16
```

| Piece | Why it exists |
|---|---|
| Server | Runs everything |
| Firewall | Drops anything not allowed, before it reaches the server |
| Private network | Free. If I add a second server, they can talk privately |
| Data disk | The database lives on its own disk, so the server can be replaced |
| DNS records | Point my web address at the server (in Cloudflare) |

## 3. How the files are arranged

```
infra/terraform/
├─ modules/        reusable building blocks
│  ├─ network/
│  ├─ firewall/
│  ├─ server/
│  └─ dns/
└─ envs/
   └─ prod/        the one real setup: it uses the blocks above
```

A **module** is a folder that does one job. It has inputs (`variables.tf`), results
(`outputs.tf`), the things it creates (`main.tf`) and the plug-ins it needs (`versions.tf`).

An **environment** puts the modules together with real values. I have one, `prod` (the live one),
because I pay for one server. A second one would be a new folder using the same modules.

## 4. State: Terraform's memory

Terraform writes down what it created. This record is called **state**. If it is lost, Terraform
forgets the server exists. If two runs write to it at once, it can be damaged.

So I keep it online and **locked** while a run is going on. Hetzner offers no place for it, so I use
**Cloudflare R2**, a file store that works the same way as Amazon's S3. State can contain private
values: the store stays private, and state files never go into git.

### Which login names does each store use?

| Where state is kept (the "backend") | Login names it reads |
|---|---|
| `s3`, which I use for R2 | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` |
| `azurerm` (Azure) | `ARM_CLIENT_ID`, `ARM_CLIENT_SECRET` and others |
| `gcs` (Google) | `GOOGLE_CREDENTIALS` |
| HCP Terraform (HashiCorp's own service) | `TF_TOKEN_app_terraform_io` |
| `local` (a file on my laptop) | None |

Hetzner itself uses `HCLOUD_TOKEN`, and Cloudflare uses `CLOUDFLARE_API_TOKEN`.

## 5. Safety catches

| Catch | What it prevents |
|---|---|
| Remote login and cluster control cannot be opened to everyone (`0.0.0.0/0` fails the plan) | An accidental open door |
| Web ports accept Cloudflare's addresses only, read fresh from Cloudflare | Visitors going around Cloudflare |
| Delete and rebuild protection on the server and disk | A stray command destroying them |
| `prevent_destroy` on the data disk | A second lock on the most valuable thing |
| `ignore_changes` on the system image | A newer Ubuntu silently rebuilding the server |
| Access tokens are never written in the files | Secrets leaking through git |
| The "lock file" for plug-in versions is saved in git | My laptop and GitHub using different versions |

## 6. One-time setup

### 6.0 Giving the terminal the secrets

A **token** or **key** is a password for a program. Terraform needs four. They are never written in
a file in this project. The easy way is in 6.0b. This is the manual way:

```bash
read -rsp "Paste Hetzner token: " HCLOUD_TOKEN; echo; export HCLOUD_TOKEN
read -rsp "Paste R2 access key ID: " AWS_ACCESS_KEY_ID; echo; export AWS_ACCESS_KEY_ID
read -rsp "Paste R2 secret access key: " AWS_SECRET_ACCESS_KEY; echo; export AWS_SECRET_ACCESS_KEY
read -rsp "Paste Cloudflare token: " CLOUDFLARE_API_TOKEN; echo; export CLOUDFLARE_API_TOKEN
```

After each line, paste the secret and press Enter. Nothing appears on screen. That is on purpose.

| Piece of the line | What it does |
|---|---|
| `read` | Waits for input and stores it |
| `-r` | Takes it exactly as typed |
| `-s` | Silent: does not show it |
| `-p "..."` | Shows a message first |
| `HCLOUD_TOKEN` | The name the secret is stored under |
| `echo` | Starts a new line |
| `export` | Lets other programs, such as Terraform, see it |
| `;` | Separates the commands |

Check one is there, without showing it:

```bash
env | grep -c '^AWS_ACCESS_KEY_ID='
```

`1` means Terraform can see it. `0` means it was not exported.

Good to know:

- The secrets live only in that terminal window. A new window needs them again.
- The R2 key ID has 32 characters and its secret has 64. A 20-character key is a real Amazon key,
  so the wrong value is loaded.
- The R2 keys have "AWS" in their names only because R2 copies Amazon's method. No Amazon account
  is involved.
- If a secret ever leaks, delete it in the Hetzner or Cloudflare website and make a new one.

### 6.0b The easy way: one command

The Mac **Keychain** is a locked store for passwords. Save each secret in it once:

```bash
security add-generic-password -U -a "$USER" -s portfolio-hcloud-token -w
security add-generic-password -U -a "$USER" -s portfolio-r2-key-id -w
security add-generic-password -U -a "$USER" -s portfolio-r2-secret -w
security add-generic-password -U -a "$USER" -s portfolio-cf-terraform-token -w
```

Install the loader, a small script that holds no secrets and only fetches them:

```bash
mkdir -p ~/.config/hetzner
cp infra/scripts/load-secrets.sh ~/.config/hetzner/load-secrets.sh
```

Add this line to `~/.bash_profile`:

```bash
hetzner() { source "$HOME/.config/hetzner/load-secrets.sh"; }
```

From then on, open a terminal and type `hetzner`. It loads the four secrets, ignores any old Amazon
login, points `kubectl` at this cluster and checks the R2 key lengths.

### 6.1 The file store for state

1. In Cloudflare, open **R2 Object Storage** and switch it on. It asks for a payment method; the
   free allowance covers this.
2. Create a private **bucket** (a named folder online) called `portfolio-tfstate`.
3. Under **Manage R2 API tokens**, create one with **Object Read & Write** for that bucket only.
   Save the key ID and secret in a password manager. The secret is shown once.
4. Note your **Account ID** from the R2 overview page.

### 6.2 Choosing a server size

Hetzner renames and retires sizes, so ask for today's list:

```bash
curl -s -H "Authorization: Bearer $HCLOUD_TOKEN" \
  "https://api.hetzner.cloud/v1/server_types?per_page=50" \
  | python3 -c "import sys,json; [print(t['name'], t['cores'],'vCPU', t['memory'],'GB', t['disk'],'GB disk', t['architecture'], 'deprecated' if t.get('deprecation') else '') for t in json.load(sys.stdin)['server_types']]"
```

Choose at least **2 processors and 4 GB of memory**. `x86` sizes are the safe choice. Arm sizes are
cheaper, but every program image must then support Arm. Check the price first.

### 6.3 Your home internet address

```bash
curl -4 ifconfig.me
```

Put it in `admin_cidrs` as `x.x.x.x/32` (`/32` means "exactly this address"). Home addresses
change. Day to day I use the private tunnel ([page 11](11-wireguard.md)), and
[runbook 01](runbooks/01-my-ip-changed.md) covers the case where the tunnel is not working.

### 6.4 Your local settings files

```bash
cd infra/terraform/envs/prod
cp terraform.tfvars.example terraform.tfvars   # fill in your values
cp backend.hcl.example backend.hcl             # fill in the R2 address
```

Git ignores both files. `ssh_public_key` is the contents of `~/.ssh/hetzner_portfolio.pub`.
`cloudflare_zone_id` is on your domain's overview page in Cloudflare.

## 7. Running it by hand

From the project folder, in a terminal that has the secrets:

```bash
cd infra/terraform/envs/prod
terraform init -backend-config=backend.hcl
terraform plan
```

**Always read the plan.** With no changes in the files it should say `No changes`. If it wants to
**destroy** something you did not expect, stop.

```bash
terraform apply
```

Type `yes` when asked. To see the server's address:

```bash
terraform output server_ipv4
```

## 8. How GitHub runs it

The instructions are in `.github/workflows/infra.yml`.

| When | What happens |
|---|---|
| A pull request that changes `infra/terraform/**` | Checks the files, then shows a **plan** |
| That change reaches `main` | Plans again, waits for **my approval**, then applies |

What gets applied is the saved plan, so it is what I reviewed. Two runs never happen at once.

GitHub holds the access tokens as encrypted **secrets**. The Hetzner token works for this project
only, applying needs approval, and pull requests from other people's copies get no secrets.

### Settings to create in GitHub

Under the repository's **Settings**:

| Kind | Name | Value |
|---|---|---|
| Secret | `HCLOUD_TOKEN` | Hetzner access token (read and write) |
| Secret | `R2_ACCESS_KEY_ID` | From 6.1 |
| Secret | `R2_SECRET_ACCESS_KEY` | From 6.1 |
| Secret | `R2_ENDPOINT` | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
| Secret | `CLOUDFLARE_API_TOKEN` | The DNS-editing token from [page 04](04-domain-and-https.md) |
| Secret | `TF_VAR_SSH_PUBLIC_KEY` | Contents of the `.pub` file |
| Secret | `TF_VAR_ADMIN_CIDRS` | `["x.x.x.x/32"]`, with brackets and quotes |
| Variable | `SERVER_TYPE` | The size you chose |
| Variable | `HCLOUD_LOCATION` | For example `fsn1` |
| Variable | `CLOUDFLARE_ZONE_ID` | The domain's zone ID (not secret) |
| Environment | `hetzner-production` | Add yourself under **Required reviewers** |

Without that last row, applying would happen with no approval.

### What happened on the first run

| Stage | Result | Cause and fix |
|---|---|---|
| Format check | Passed | It needs no secrets |
| Plan, first try | Failed, secrets shown empty | The GitHub secrets did not exist yet |
| Plan, second try | `Authentication failed (code 9106)` | The Cloudflare token had been copied by hand wrongly |
| Fix | Plan said `No changes` | The files, the memory and the real server agreed |

The fix sends the token straight from the Keychain to GitHub, without showing or retyping it:

```bash
security find-generic-password -a "$USER" -s portfolio-cf-terraform-token -w \
  | gh secret set CLOUDFLARE_API_TOKEN --repo <owner>/<repo>
```

**Lesson:** copy secrets by command, not by hand.

## 9. When things go wrong

| Message or symptom | Likely cause |
|---|---|
| `Failed to get existing workspaces` or 403 | Wrong R2 keys, or the token does not cover the bucket |
| `NoSuchBucket` | The bucket name in `backend.tf` differs from yours |
| `invalid token` from Hetzner | `HCLOUD_TOKEN` is missing, or the token is read-only |
| `server type ... not found` | Run the list in 6.2 and pick a current size |
| `admin_cidrs must be a non-empty list` | It is empty, or opened to everyone |
| Remote login or `kubectl` times out | Your address changed and the tunnel is off: [runbook 01](runbooks/01-my-ip-changed.md) |
| `Authentication failed (code 9106)` on GitHub | The Cloudflare token secret is wrong: set it again |
| Every secret is empty in the GitHub log | The secrets are not set |
| `Error acquiring the state lock` | Another run is active or was cut off. Wait, then find out why before forcing |

### Problems I actually hit

| Message | What it really meant | Fix |
|---|---|---|
| `Credential access key has length 20, should be 32` | Terraform did not see my R2 keys and used an old Amazon login on the Mac | `export` the keys |
| `No valid credential sources found` | Same cause, with the old login switched off | `export` the keys |
| `lookup s3.auto.amazonaws.com: no such host` | I ran `init` without `-backend-config=backend.hcl` | Always include it |
| `lookup <id>.r2.cloudflarestorage.com: no such host` | The Mac's DNS service (its address book) was failing | Use public DNS, below |

```bash
networksetup -setdnsservers Wi-Fi 1.1.1.1 8.8.8.8
# to undo later: networksetup -setdnsservers Wi-Fi Empty
```

The `hetzner` command tells Terraform to ignore old Amazon logins. Without it, add
`AWS_SHARED_CREDENTIALS_FILE=/dev/null AWS_CONFIG_FILE=/dev/null` before the command.

**A habit worth keeping:** when an error is confusing, first ask "what can Terraform actually see?"

## 10. Cost

- The private network, firewall and R2's free allowance cost nothing.
- I pay for the server, the data disk and possibly the public address.
- A server is charged **even when switched off**. Only deleting it stops the charge.

## 11. What comes next

[Page 02](02-ansible-harden-server.md): lock the server down and prepare it.

## 12. Lost the SSH key: replacing the server

An **SSH key** is the pair of files that proves it is me logging in, protected by a passphrase. Just
after the first build I forgot the passphrase. Nobody can recover one.

Hetzner installs the key only when a server is **created**, so changing it in the files does
nothing to a running server. The clean fix was to replace the server. **Only do this if everything
on the server's own disk can be recreated or restored from backup.** The data disk is kept.

1. Move the old key aside and make a new one. Save the passphrase in a password manager at once:
   ```bash
   mv ~/.ssh/hetzner_portfolio ~/.ssh/hetzner_portfolio.lost
   mv ~/.ssh/hetzner_portfolio.pub ~/.ssh/hetzner_portfolio.lost.pub
   ssh-keygen -t ed25519 -f ~/.ssh/hetzner_portfolio -C "hetzner-portfolio"
   ```
2. Put the new public key into `ssh_public_key` in `terraform.tfvars`.
3. Switch protection off, as a separate step. The plan should show protection flags changing and the
   key record being replaced, with nothing else destroyed:
   ```bash
   terraform apply -var protect=false
   ```
4. Replace the server. This also switches protection back on:
   ```bash
   terraform apply -replace=module.server.hcloud_server.this
   ```
   The plan should replace the server and the disk's **attachment**. If it ever shows the data
   **volume** being destroyed, **stop**.
5. SSH will warn `REMOTE HOST IDENTIFICATION HAS CHANGED`, because the new machine has a new
   identity. Remove the old record, then connect and type `yes`:
   ```bash
   ssh-keygen -R <ip>
   ```
   **If you see that warning and have not just rebuilt the server, do not clear it.**
6. Check the login: `ssh -i ~/.ssh/hetzner_portfolio root@<new-ip>`. Then run Ansible
   ([page 02](02-ansible-harden-server.md)) to set the new server up.

**One oddity, now fixed:** every plan used to show the private network being removed and added
again. It was only how the plug-in reported it, but it hid real changes. Adding `network` to
`ignore_changes` stopped it.

**Why replace instead of repairing by hand?** A hand repair would make the server differ from the
files. Replacing keeps the files as the truth.

## Check yourself

1. What is the difference between `plan` and `apply`?
2. What is "state", and where is mine kept?
3. Name two things that stop the data disk being destroyed by accident.
