# 03 · Kubernetes, using k3s

**After this page you can explain:** what Kubernetes does, why I use the small version called k3s,
the main words, and how to check the system is healthy.

---

## 1. Kubernetes in everyday words

A **container** is a sealed box holding a program and everything it needs to run. **Kubernetes** is
a supervisor for containers. I tell it "keep this running and reachable", and it starts it,
restarts it if it crashes, and swaps in new versions without a gap.

I describe what I want in **YAML** files (plain text lists of settings). Kubernetes keeps reality
matching them. The whole group of machines it manages is called the **cluster**. Mine has one.

## 2. Why k3s

**k3s** is a certified Kubernetes that is much smaller, made to fit a single small server. It comes
with these already included:

| Included | What it does |
|---|---|
| **Traefik** | The receptionist: takes web requests and sends each to the right program |
| **ServiceLB** | Lets Traefik use the server's web ports without paying for a separate load balancer |
| **CoreDNS** | Lets programs find each other by name |
| **Local path storage** | Lets programs keep files on the server's disk |

## 3. Words

| Word | Meaning |
|---|---|
| Node | A machine in the cluster |
| Pod | One running copy of a program (one or more containers together). The smallest unit |
| Deployment | "Keep this many pods running", replacing any that die |
| Service | A fixed internal address for pods, which come and go |
| Ingress | A rule: "web requests for this address go to that Service" |
| Namespace | A folder that groups related things and their rules |
| Secret | A password or key stored in the cluster |
| `kubectl` | The command I type to talk to the cluster |
| kubeconfig | The file that tells `kubectl` where the cluster is and proves who I am |

## 4. How it gets installed

Ansible installs it (`playbooks/03-k3s.yml`):

1. Writes k3s's settings **before** installing:

   | Setting | Meaning |
   |---|---|
   | `tls-san` | The addresses I connect to, written into the cluster's certificate. Without them `kubectl` refuses to connect |
   | `secrets-encryption: true` | Secrets are properly encrypted where they are stored |
   | `write-kubeconfig-mode: "0600"` | On the server only root can read the admin file |

2. Downloads the installer matching one **fixed version**, not "whatever is newest".
3. Installs k3s (skipped if already there).
4. Waits until the node says `Ready`.
5. Copies the kubeconfig to my laptop as `~/.kube/hetzner-portfolio.yaml`, with a clear name so it
   cannot be confused with another cluster.

### The version

It is set by `k3s_version` in `inventory/group_vars/all.yml`, now `v1.35.9+k3s1`. `kubectl` and the
cluster should be no more than **one version step** apart. Check with `kubectl version --client`.

Changing that setting **does not upgrade a running cluster**. Upgrading is a separate, planned job.

## 5. Running it

From `infra/ansible`, with the SSH key loaded ([page 02](02-ansible-harden-server.md)):

```bash
ansible-playbook playbooks/03-k3s.yml -u bamise
```

### Pointing `kubectl` at my cluster

My laptop may know other clusters, so I choose the file in each terminal:

```bash
export KUBECONFIG=~/.kube/hetzner-portfolio.yaml
kubectl config current-context     # must print: hetzner-portfolio
```

The `hetzner` command from [page 01](01-terraform-hetzner.md) does this for me.

**Always check which cluster you are talking to before you change or delete anything.** A new
terminal forgets the setting, and `kubectl` then silently uses another cluster. When this happened
to me, the other cluster was switched off, so nothing was damaged.

**Keep the kubeconfig private.** Whoever holds it controls the cluster. It stays out of git.

### Is it healthy?

```bash
kubectl get nodes                 # one node, Ready
kubectl get pods -A               # all Running or Completed
```

Pods named `helm-install-*` that show `Completed`, even with a few restarts, are one-off setup jobs.
That is normal.

## 6. The test page: proving the path works

Before any real program, I served a tiny test page from `infra/k8s/hello/hello.yaml`. Run from the
**project folder**:

```bash
kubectl apply -f infra/k8s/hello/hello.yaml
kubectl -n hello get pods          # wait for 1/1 Running
```

One reply from it proves the whole chain: firewall, Traefik, Ingress, Service, pod. Today the web
ports accept Cloudflare only, so test it from the server itself, or through a proxied web address
([page 04](04-domain-and-https.md)).

The reply showed an internal address (`10.42.x.x`) instead of the visitor's. Behind Cloudflare the
real one arrives in a label on the request (`CF-Connecting-IP`), which the website reads
([page 07](07-the-application.md), section 7).

The file shows safety habits that the real website also follows:

| Line | What it does |
|---|---|
| `pod-security.kubernetes.io/enforce: restricted` | Rejects pods with too much power |
| `runAsNonRoot` | The program does not run as the all-powerful user |
| `readOnlyRootFilesystem` | It cannot rewrite its own files |
| `capabilities: drop: ALL` | Removes special system powers |
| `resources` | Limits processor and memory, so one pod cannot starve the rest |
| A fixed version (`v1.10.3`), never `latest` | The same thing runs every time |

When finished, remove it, because it answers on every web address:

```bash
kubectl delete -f infra/k8s/hello/hello.yaml
```

## 7. When things go wrong

| Symptom | Likely cause and fix |
|---|---|
| `Permission denied (publickey)` | The SSH key is not loaded: `ssh-add --apple-use-keychain ~/.ssh/hetzner_portfolio` |
| `kubectl` hangs | The tunnel is off ([page 11](11-wireguard.md)), or your address changed ([runbook 01](runbooks/01-my-ip-changed.md)) |
| `x509: certificate is valid for ..., not <ip>` | That address is missing from `tls-san` |
| `connection refused` on `127.0.0.1` | `kubectl` is pointing at a different cluster: set `KUBECONFIG` |
| Node `NotReady` | On the server: `sudo systemctl status k3s` and `sudo journalctl -u k3s -n 50` |
| Pods stuck `Pending` | Out of memory or disk: `kubectl describe pod ...` says which |
| `violates PodSecurity "restricted"` | The safety rule is working: the pod needs the settings above |

## 8. Cost

Nothing extra. To see how much of the server is in use:

```bash
kubectl top nodes
```

## 9. What comes next

[Page 04](04-domain-and-https.md): the web address and the padlock (HTTPS).

## Check yourself

1. What does Kubernetes do when a program crashes?
2. What is the difference between a pod and a Service?
3. Why check `current-context` before deleting anything?
