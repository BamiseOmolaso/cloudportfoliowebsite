# 02 · Ansible: locking the server down

**After this page you can explain:** what Ansible is, how it differs from Terraform, what it did to
my server, and how it avoids locking me out.

Terraform ([page 01](01-terraform-hetzner.md)) creates an empty server. Ansible makes it safe and
ready for Kubernetes.

---

## 1. Terraform or Ansible?

| | Terraform | Ansible |
|---|---|---|
| Job | Creates the **things**: server, firewall, disk | Sets up what is **inside** the server |
| Talks to | Hetzner and Cloudflare | The server itself, over **SSH** (a secure remote login) |
| Memory | Keeps a state file | None: it checks the server every time |

Terraform builds the house. Ansible furnishes it.

## 2. Words

| Word | Meaning |
|---|---|
| Inventory | The list of servers Ansible may touch (mine has one) |
| Task | One small job, such as "this user must exist" |
| Role | A folder of related tasks |
| Playbook | A file saying "run these roles on these servers" |
| Idempotent | Safe to run again: a second run changes nothing |

A task describes how things **should be**, not what to do. That is why re-running is safe.

## 3. What is in the folder

```
infra/ansible/
├─ ansible.cfg
├─ requirements.yml              one extra add-on that is needed
├─ inventory/
│  ├─ hosts.example.yml          copy to hosts.yml and fill in (git ignores it)
│  └─ group_vars/all.yml         settings, such as the admin user name
├─ playbooks/
│  ├─ 01-bootstrap.yml           first setup, run as root
│  ├─ 02-lock-ssh.yml            switch off root and password logins
│  ├─ 03-k3s.yml                 install Kubernetes (page 03)
│  └─ 04-wireguard.yml           the private tunnel (page 11)
└─ roles/
   ├─ base/                      admin user, updates, fail2ban
   ├─ data_volume/               connects the database disk
   ├─ ssh_hardening/             the login lock-down
   ├─ k3s/                       Kubernetes
   └─ wireguard/                 the tunnel
```

## 4. Why two playbooks: the lockout trap

**root** is the all-powerful account on a Linux server. The classic mistake is to switch it off
before the replacement account works. Then nobody can get in. So the work is split:

1. `01-bootstrap` logs in as root and creates my own admin user. Root still works.
2. **I test** the new login myself.
3. `02-lock-ssh` logs in **as the new user**, so it cannot even start unless that login works. Only
   then does it switch off root and passwords.

The change is also guarded: the new settings are checked (`sshd -t`) before use. If the check
fails, they are removed and nothing changes.

## 5. What each part does

### `base`

| It does | Why |
|---|---|
| Installs waiting security updates and a few tools | Start from a patched system |
| Creates the admin user (`bamise`, set in `group_vars/all.yml`) with no password | Only my key can log in |
| Lets that user run admin commands (`sudo`) without a password | It has none to type. This means whoever holds my key controls the server, so the key has a passphrase |
| Switches on automatic security updates | Fixes arrive without me |
| Sets up **fail2ban** | 5 failed logins in 10 minutes blocks that address for an hour |

### `data_volume`

Connects the data disk at `/srv/data`, now and after every restart, and creates the database's
folder with the right owner. The option `nofail` lets the server start even if the disk is missing.

### `ssh_hardening`

It writes `/etc/ssh/sshd_config.d/00-hardening.conf`:

| Setting | Meaning |
|---|---|
| `PasswordAuthentication no` | Passwords are never accepted |
| `KbdInteractiveAuthentication no` | Closes the other password-style route |
| `PermitRootLogin no` | Nobody can log in as root |
| `MaxAuthTries 3` | Three tries per connection |
| `X11Forwarding no` | Switches off something unused |

The `00-` in the name matters. SSH obeys the **first** value it reads, in alphabetical order. The
server arrived with its own file allowing passwords, so mine must come first.

## 6. Before running it

1. Install Ansible:
   ```bash
   brew install ansible
   ```
2. Let the Mac remember the key's passphrase, because Ansible cannot type it:
   ```bash
   ssh-add --apple-use-keychain ~/.ssh/hetzner_portfolio
   ```
3. Install the add-on:
   ```bash
   cd infra/ansible
   ansible-galaxy collection install -r requirements.yml
   ```
4. Create the inventory:
   ```bash
   cp inventory/hosts.example.yml inventory/hosts.yml
   ```
   Put the server's address in `ansible_host` and the disk's path in `data_volume_device`. Terraform
   knows both (run these in `infra/terraform/envs/prod`):
   ```bash
   terraform output -raw server_ipv4
   terraform output -raw data_volume_device
   ```
5. Check Ansible can reach a **new** server:
   ```bash
   ansible all -m ping -u root
   ```
   The answer is `pong`. On a server that is already locked down, use `-u bamise`.

## 7. Running it

### Step A: first setup, as root

Preview first. `--check` changes nothing and `--diff` shows the lines:

```bash
ansible-playbook playbooks/01-bootstrap.yml -u root --check --diff
```

A preview on a brand-new server shows some errors, because it only pretends to install things. If it
says `No package matching 'fail2ban' is available`, refresh the package list once and try again:

```bash
ansible all -u root -m apt -a "update_cache=yes"
```

Then run it for real. At the end you want `failed=0`.

```bash
ansible-playbook playbooks/01-bootstrap.yml -u root
```

Restart once, so the new system updates take effect:

```bash
ansible all -u root -m reboot
```

### Step B: test the new login. Do not skip this

In a **second** terminal:

```bash
ssh -i ~/.ssh/hetzner_portfolio bamise@<server-ip>
sudo whoami          # should print: root
df -h /srv/data      # should show the data disk
```

Keep that window open until step D is done.

### Step C: lock the logins

```bash
ansible-playbook playbooks/02-lock-ssh.yml -u bamise
```

### Step D: prove it

| Check | Expected |
|---|---|
| Log in as `root` | Refused |
| Log in as `bamise` | Works |
| `sudo sshd -T \| grep -Ei "passwordauthentication\|permitrootlogin"` | Both say `no` |
| `systemctl is-active fail2ban` | `active` |

On login you may see that a newer Ubuntu release is available. **Leave it.** This long-term version
still gets security fixes. Upgrading a server that runs everything is a planned job.

Run step A or C again at any time. `changed=0` means nothing has drifted.

## 8. When things go wrong

| Symptom | Cause and fix |
|---|---|
| `'admin_user' is undefined` | `group_vars` must sit next to the inventory (`inventory/group_vars/`) |
| `Permission denied (publickey)` | The key is not loaded: run the `ssh-add` line in section 6 |
| It hangs asking for a passphrase | Same fix |
| `Host key verification failed` | The server was rebuilt: [page 01](01-terraform-hetzner.md), section 12 |
| A module is missing | Run the `ansible-galaxy` line in section 6 |
| `Either user must exist ...` in a preview | Normal: in a preview the user is only pretended |
| Step C says there are no authorized keys | Run step A first |
| Step C fails at `sshd -t` | The new settings were removed and nothing changed. Read the message |
| Locked out completely | Use the console on Hetzner's website and remove `00-hardening.conf` |

## 9. Cost

Nothing. Ansible is free and runs from my laptop.

## 10. What comes next

[Page 03](03-k3s-kubernetes.md): install Kubernetes.

## Check yourself

1. Why are there two playbooks and not one?
2. What does "idempotent" mean?
3. What stops someone guessing the password?
