# 11 · WireGuard: a private tunnel to my server

**After this page you can explain:** how I reach my server from any network, why that is safe, and
what to check when it will not connect.

Working since 3 October 2026.

---

## 1. The idea

Remote login (**SSH**) and cluster control (**kubectl**) are not open to everyone. At first the
firewall listed my home internet address, so every time my network changed I was locked out.

**WireGuard** is a small **VPN**: an encrypted tunnel between two devices. Each device has a
**key pair**: a private key that never leaves it, and a public key that can be shared. Devices that
know each other's public keys can talk.

```mermaid
flowchart LR
  subgraph L["My laptop, on any network"]
    K["ssh, kubectl"] --> W1["tunnel end 10.8.0.2"]
  end
  W1 == "encrypted" ==> FW{"Firewall"}
  FW --> W2
  subgraph S["The server"]
    W2["tunnel end 10.8.0.1"] --> SSH["remote login"]
    W2 --> API["cluster control"]
  end
  V["Visitors, through Cloudflare"] --> FW
```

- Inside the tunnel the server is **10.8.0.1** and my laptop is **10.8.0.2**.
- Only traffic for the server uses the tunnel. Normal browsing is untouched.
- The firewall accepts one extra thing from anyone: **UDP port 51820**. WireGuard gives no reply to
  anything not signed with a key it knows.

## 2. The parts

| Part | Where | Job |
|---|---|---|
| Firewall rule | `infra/terraform/modules/firewall` (`wireguard_port`) | Lets the tunnel's traffic in. `null` removes the rule |
| Ansible role | `infra/ansible/roles/wireguard` | Installs WireGuard, makes the server's keys **on the server**, writes its settings |
| Playbook | `infra/ansible/playbooks/04-wireguard.yml` | Runs the role |
| Cluster certificate | `tls-san` in the k3s role | Lets `kubectl` trust the address `10.8.0.1` |
| Laptop script | `infra/scripts/wireguard-client.sh` | Makes my keys and settings file on the laptop |
| Device list | `wireguard_peers` in `inventory/hosts.yml` (git ignores it) | One entry per allowed device |

**Private keys are never put in git, a settings variable or a chat.**

## 3. Reading the server's settings

```ini
[Interface]
Address = 10.8.0.1/24
ListenPort = 51820
PrivateKey = <made on the server>

[Peer]
PublicKey = <my laptop's public key>
AllowedIPs = 10.8.0.2/32
```

| Line | Meaning |
|---|---|
| `Address` | The server's address inside the tunnel |
| `ListenPort` | The port it listens on |
| `[Peer]` | One allowed device |
| `PublicKey` | Which key may connect |
| `AllowedIPs` | The only tunnel address that device may use |

On the laptop, `AllowedIPs = 10.8.0.1/32` sends only the server's traffic into the tunnel, and
`PersistentKeepalive = 25` keeps it alive through home routers.

## 4. Why "/32"

`/32` means **exactly one address**. The tunnel reaches the server and nothing else.

## 5. Setting it up, with a check after each step

Nothing here removes the old way in. If a check fails, stop and fix it.

| Step | Command | Check |
|---|---|---|
| 0 | If my address changed, follow [runbook 01](runbooks/01-my-ip-changed.md) | I can reach the server |
| 1 | Open the tunnel port with Terraform (below) | `kubectl` still answers |
| 2 | Make the laptop's keys | `private.key` is readable by me only |
| 3 | Add the laptop to the device list | |
| 4 | Install WireGuard on the server | `failed=0`, and `sudo wg show` lists my laptop |
| 5 | Re-run the k3s playbook | `kubectl` answers again |
| 6 | Connect | `ping 10.8.0.1` answers |
| 7 | Use the tunnel | `ssh` and `kubectl` work from a **second** network |

Step 1:

```bash
hetzner
cd infra/terraform/envs/prod
terraform plan     # expect only a firewall change
terraform apply
```

Step 2 (from the project folder). It prints my **public** key:

```bash
brew install wireguard-tools
bash infra/scripts/wireguard-client.sh
```

Step 3, in `infra/ansible/inventory/hosts.yml`, under the server:

```yaml
          wireguard_peers:
            - name: macbook
              public_key: "<public key from step 2>"
              address: 10.8.0.2/32
```

The spacing matters in this file. Check it with
`ansible-inventory -i inventory/hosts.yml --host <node>`.

Steps 4 and 5, from `infra/ansible`:

```bash
ansible-playbook playbooks/04-wireguard.yml -u bamise     # prints the server's public key
ansible-playbook playbooks/03-k3s.yml -u bamise           # control pauses about a minute; the site stays up
```

Step 6, from the project folder:

```bash
SERVER_PUBLIC_KEY=<from step 4> SERVER_ENDPOINT=<server address> \
  bash infra/scripts/wireguard-client.sh
sudo wg-quick up ~/.config/wireguard-hetzner/hetzner.conf
ping -c 2 10.8.0.1
```

Step 7:

```bash
ssh bamise@10.8.0.1
kubectl config set-cluster hetzner-portfolio --server=https://10.8.0.1:6443
kubectl -n portfolio get pods
```

To prove it, repeat step 7 over a phone hotspot.

## 6. The fallback list

`admin_cidrs` is the list of addresses allowed in **without** the tunnel. Once the tunnel is proven
on two networks it can be kept very short: one dependable "emergency" address. Terraform refuses an
empty list. After changing it, run `terraform apply` and check that `ssh` and `kubectl` still work
through the tunnel.

## 7. Everyday use

On my Mac the tunnel stops after a restart or sleep. Start it again with:

```bash
sudo env PATH="/opt/homebrew/bin:$PATH" wg-quick up ~/.config/wireguard-hetzner/hetzner.conf
```

(The extra part is needed because the Mac ships an old version of **bash**, the program that runs
this script.)

| Task | How |
|---|---|
| Add a device | Run the script on it, add it to the list with the next address (`10.8.0.3/32`), run playbook 04 |
| Remove a device, or a lost laptop | Delete its entry and run playbook 04. Its key stops working |
| Is it connected? | `sudo wg show` should show a recent "latest handshake" |

### When it will not work

| Symptom | Likely cause |
|---|---|
| No handshake | The port is not open, the server address is wrong, or the server does not have my public key |
| Handshake, but `ping` or `ssh` fails | The addresses in the two settings files do not match |
| `ssh` works but `kubectl` rejects the certificate | Step 5 was skipped |
| Every `ping` is lost | The tunnel is not up: start it again |
| Stopped working on a new network | That network blocks this kind of traffic. Try the hotspot |
| `Version mismatch: bash 3 detected` | Use the longer start command above (`brew install bash` if needed) |
| `connection refused` to `127.0.0.1` | `kubectl` is pointing at another cluster: `export KUBECONFIG=~/.kube/hetzner-portfolio.yaml` |

### With another VPN switched on

It works, with the tunnel running inside the other VPN, if:

1. the other VPN lets this traffic out,
2. it does not also use the `10.8.0.x` addresses,
3. large messages still fit. If `ping` works but `ssh` hangs, rebuild the laptop file with a
   smaller size: add `WG_MTU=1280` in front of the command in step 6.

## 8. What I saw, and what went wrong

On 3 October 2026 the server side installed cleanly, the ping answered in about 150 to 190 ms, and
`kubectl` worked through the tunnel.

| Mistake | Lesson |
|---|---|
| Wrong spacing in the device list | Ansible could not read the file at all |
| Key with a passphrase | Load it first: `ssh-add --apple-use-keychain ~/.ssh/hetzner_portfolio` |
| Preview runs failed on steps that depend on earlier ones | Normal in a preview |
| The script failed on the Mac's old bash | It was rewritten to be simpler |
| Another VPN changed my address | It looked like a dead server, but was the firewall list |

## 9. Words

| Word | Meaning |
|---|---|
| VPN | An encrypted connection that acts like a private network |
| Key pair | A secret private key and a shareable public key |
| Peer | The device at the other end |
| Split tunnel | Only some traffic goes through the VPN |
| Handshake | The two ends proving their keys to each other |
| Emergency ("break-glass") route | A spare way in, used only when the normal one fails |

## Check yourself

1. Which key may be shared, and which never leaves the device?
2. Why does changing Wi-Fi no longer lock me out?
3. What is the first command to try if the tunnel seems dead?
