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
      label: "for Argo CD to undo a change made by hand (drift correction)",
    },
    {
      value: "13 s",
      label: "to restore the database from a backup (19 tables)",
    },
    {
      value: "24 h",
      label:
        "the most data I could lose, because backups run every night (recovery point)",
    },
  ],
};

export const platformRelease = {
  title: "How a change goes live",
  intro:
    "This is continuous delivery: the pipeline does the work, and I approve each release.",
  rows: [
    {
      from: "Open a pull request",
      to: "Lint, type checks and tests run when the website's code changes. A secret scan runs every time.",
    },
    {
      from: "Build the image once",
      to: "After the change is merged into staging, GitHub Actions builds, scans and signs one image.",
    },
    {
      from: "Promote the same image",
      to: "That image goes from staging to main. It isn't built again, so what I checked is what goes live.",
    },
    {
      from: "Approve it for main",
      to: "The main branch is protected. It needs a pull request, passing checks and an approval.",
    },
    {
      from: "Deploy",
      to: "Argo CD sees the change in main and does a rolling update.",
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
  title: "What I set up",
  intro: "I wrote a guide for each part.",
  cta: "Read the guide",
  items: [
    {
      title: "Infrastructure as code",
      body: "Terraform creates the network, firewall, server, disk and DNS. I see the plan in a pull request and approve it before anything changes.",
      tools: ["Terraform", "Hetzner", "Cloudflare"],
      href: guide("01-terraform-hetzner.md"),
    },
    {
      title: "Server hardening",
      body: "Ansible sets up SSH with keys only, blocks root login, adds fail2ban and installs Kubernetes.",
      tools: ["Ansible", "SSH", "Linux"],
      href: guide("03-ansible-harden-server.md"),
    },
    {
      title: "Private access",
      body: "I connect to the server through a WireGuard VPN.",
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
      body: "The website is packaged as a Helm chart, which includes its network rules, database migration job and clean-up job.",
      tools: ["k3s", "Helm", "Kyverno"],
      href: guide("14-helm.md"),
    },
    {
      title: "Release engineering",
      body: "GitHub Actions builds, scans and signs the image. Argo CD then deploys it from git. To roll back, I revert the pull request.",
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
      body: "Prometheus checks the server and every application against alert rules, and Alertmanager sends the warnings. UptimeRobot checks the site from outside, in case the whole server goes down. I turn on Grafana when I need graphs.",
      tools: ["Prometheus", "Alertmanager", "Grafana", "UptimeRobot"],
      href: guide("13-monitoring.md"),
    },
  ],
};

export const platformDecisions = {
  title: "Why I set up Kubernetes this way",
  rows: [
    {
      from: "Start the new copy before stopping the old one",
      to: "The old pod serves until the new one passes its readiness check, then waits 10 seconds so open requests can finish.",
    },
    {
      from: "Run database migrations first, in a separate job",
      to: "Argo CD runs releases in ordered waves, so the tables are ready before the new version starts. If the migration fails, the release stops.",
    },
    {
      from: "A StatefulSet with its own disk for PostgreSQL",
      to: "The data stays when the pod is replaced. I tested this by deleting the pod.",
    },
    {
      from: "Block network traffic by default",
      to: "Network policies let only the website and the backup jobs reach the database. Everything else is refused.",
    },
    {
      from: "Least privilege for the website",
      to: "It doesn't run as root and its file system is read-only, which limits what an attacker could do.",
    },
    {
      from: "Kyverno only reports for now",
      to: "It checks for unsigned images in audit mode. I want to see what it would block before I let it stop a release.",
    },
    {
      from: "One server, one copy",
      to: "This keeps the cost low, but it is not highly available. With more servers I would run several copies and a replicated database.",
    },
  ],
};

export const platformIncidents = {
  title: "Problems I ran into",
  items: [
    {
      title: "The first backup was refused",
      happened:
        'It failed three times with "connection refused", though the database was healthy.',
      found:
        "New pods are blocked for a second or two until the network rules update. A pod that was a few seconds old could connect.",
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
        "I wrote a runbook, then set up WireGuard so I can connect from anywhere.",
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
