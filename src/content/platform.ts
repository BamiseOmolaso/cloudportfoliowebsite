/**
 * The depth behind the platform project: proof, layers, Kubernetes decisions and what broke.
 * Shown under the diagram on /projects/production-platform-on-hetzner.
 * Every figure and choice here is recorded in the guide it links to. Do not add one that is not.
 */
import type { Stat } from "./portfolio";

const guide = (file: string) =>
  `https://github.com/BamiseOmolaso/cloudportfoliowebsite/blob/main/docs/infra/${file}`;

export const platformProof: { note: string; stats: Stat[] } = {
  note: "The first two were timed on a small test app on the same cluster, and the third on a real backup. The last is the backup schedule, not a measurement.",
  stats: [
    {
      value: "33–81 s",
      label: "from merging a change to Argo CD applying it",
    },
    {
      value: "2 s",
      label:
        "to undo a change made by hand, so the cluster matches git (drift correction)",
    },
    {
      value: "13 s",
      label: "to restore a night's database backup, all 19 tables",
    },
    {
      value: "24 h",
      label:
        "the most data a disaster should cost, from nightly off-site backups (recovery point)",
    },
  ],
};

export interface PlatformLayer {
  title: string;
  body: string;
  tools: string[];
  href: string;
}

export const platformLayers: {
  title: string;
  intro: string;
  cta: string;
  items: PlatformLayer[];
} = {
  title: "What I built, layer by layer",
  intro:
    "Each layer has a guide that explains why it is there and how to check it.",
  cta: "Read the guide",
  items: [
    {
      title: "Infrastructure as code",
      body: "Network, firewall, server, disk and DNS in four Terraform modules. A pull request shows the plan, and nothing is applied until I approve it.",
      tools: ["Terraform", "Hetzner", "Cloudflare"],
      href: guide("01-terraform-hetzner.md"),
    },
    {
      title: "Server hardening",
      body: "Ansible playbooks set up the server the same way every time: key-only SSH, no root login, fail2ban against password guessing, then Kubernetes.",
      tools: ["Ansible", "SSH", "Linux"],
      href: guide("03-ansible-harden-server.md"),
    },
    {
      title: "Private access",
      body: "I manage the server through an encrypted WireGuard tunnel (a VPN) instead of the open internet.",
      tools: ["WireGuard"],
      href: guide("12-wireguard.md"),
    },
    {
      title: "Edge and certificates",
      body: "The firewall accepts web traffic from Cloudflare only. Traefik routes it into the cluster, and cert-manager renews the HTTPS certificates.",
      tools: ["Cloudflare", "Traefik", "cert-manager"],
      href: guide("05-domain-and-https.md"),
    },
    {
      title: "Kubernetes and Helm",
      body: "The website is a Helm chart: one set of templates for its deployment, network rules, migration job and scheduled clean-up.",
      tools: ["k3s", "Helm", "Kyverno"],
      href: guide("14-helm.md"),
    },
    {
      title: "Release engineering",
      body: "GitHub Actions builds, scans and signs an immutable image. Argo CD rolls it out from git, so a rollback is reverting a pull request.",
      tools: ["GitHub Actions", "Argo CD", "cosign", "Trivy"],
      href: guide("06-argocd-gitops.md"),
    },
    {
      title: "Disaster recovery",
      body: "PostgreSQL is backed up off the server every night. A restore job loads the newest backup into a scratch database, and I compare it with the live one.",
      tools: ["PostgreSQL", "Cloudflare R2"],
      href: guide("07-postgres.md"),
    },
    {
      title: "Monitoring and alerting",
      body: "Prometheus checks the server and every application against alert rules, and Alertmanager sends the warnings. UptimeRobot checks the site from outside, so it can still notice when the whole server is down. Grafana draws the graphs when I need them.",
      tools: ["Prometheus", "Alertmanager", "Grafana", "UptimeRobot"],
      href: guide("13-monitoring.md"),
    },
  ],
};

export const platformDecisions = {
  title: "Kubernetes decisions, and why",
  rows: [
    {
      from: "Start the new copy before stopping the old one",
      to: "The old pod serves until the new one passes its readiness check, then waits 10 seconds so open requests can finish.",
    },
    {
      from: "Migrate the database in its own job, first",
      to: "Argo CD runs releases in ordered waves, so the tables are ready before the new version starts. If the migration fails, the release stops.",
    },
    {
      from: "A StatefulSet with its own disk for PostgreSQL",
      to: "The data outlives the pod. I deleted the pod on purpose, and the data was intact when it came back.",
    },
    {
      from: "Closed network by default",
      to: "Network policies let only the website and the backup jobs reach the database. Everything else is refused.",
    },
    {
      from: "Least privilege for the website",
      to: "It runs without root, with a read-only file system and no extra powers, so a break-in can do less.",
    },
    {
      from: "Policy checks report before they block",
      to: "Kyverno looks for unsigned images in audit mode. I can see what a rule would refuse before it can stop a release.",
    },
    {
      from: "One server, one copy",
      to: "An honest trade-off: low cost, not highly available. With more nodes I would run several copies spread across them, and a replicated database.",
    },
  ],
};

export const platformIncidents = {
  title: "What broke, and how I found it",
  items: [
    {
      title: "The first backup was refused",
      happened:
        'It failed three times with "connection refused", though the database was healthy.',
      found:
        "I tested one thing at a time. A brand-new pod is blocked for a second or two, until the network rules learn about it. A pod a few seconds old connected.",
      fixed:
        "Backup and restore jobs now wait for the database, up to two minutes, before they start.",
      href: guide("07-postgres.md"),
    },
    {
      title: "Server access timed out",
      happened: "SSH and kubectl stopped answering, though the website was up.",
      found:
        "My own internet address had changed, and the firewall accepts administration from known addresses only.",
      fixed:
        "I wrote a runbook, then added the WireGuard tunnel so access no longer depends on where I am.",
      href: guide("runbooks/01-my-ip-changed.md"),
    },
    {
      title: "The image build failed on a font",
      happened:
        "A build stopped because it could not download the site's fonts.",
      found: "The build depended on an outside service that did not answer.",
      fixed:
        "The font files are now part of the repository, so a build needs no download.",
      href: "https://github.com/BamiseOmolaso/cloudportfoliowebsite/blob/main/docs/troubleshooting/04-case-files.md",
    },
  ],
};
