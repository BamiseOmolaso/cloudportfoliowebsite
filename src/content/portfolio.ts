/**
 * All copy for the redesigned home page lives here. Components only render
 * this data, so adding a project, a pattern or a certification is an edit to
 * this file and nothing else.
 *
 * Content rules (enforced by src/__tests__/content/portfolio-content.test.ts):
 *  - no wedding site; hotel / VPS / automation projects stay generic
 *  - no server addresses, hostnames, file paths or secret values
 *  - one idle-cost figure: "Under $5"
 *  - only claim what is true and verified
 */

export interface Link {
  label: string;
  href: string;
}

export interface StoryStep {
  /** Mono label above the title, e.g. "Step 1 of 5 · Edge". */
  label: string;
  /** Short name shown on the progress rail. */
  rail: string;
  title: string;
  body: string;
  why?: string;
}

export interface Stat {
  /** What is shown. For counted stats this is the final text. */
  value: string;
  /** If set, the number counts up from 0 to this when scrolled into view. */
  to?: number;
  pre?: string;
  suf?: string;
  label: string;
}

export interface PipelineStage {
  title: string;
  /** Runs and reports, but doesn't block the deploy (shown as "reported", not "passed"). */
  reportOnly?: boolean;
}

export type PatternVisual =
  "three-tier" | "iam" | "oidc" | "environments" | "secrets" | "defence";

export interface Pattern {
  visual: PatternVisual;
  title: string;
  body: string;
  /** "Used in: …" line. */
  usedIn: string;
  /** For the "iam" visual: the policy lines to draw. */
  rows?: { text: string; ok: boolean }[];
}

export type ProjectStatus = "Live" | "Built" | "In progress" | "Learning lab";

/** The URL-safe name of a project, used by /projects/<slug> and the database seed. */
export const projectSlug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export interface Project {
  title: string;
  /** Shown on the home page (two at most); the rest live on /projects. */
  featured?: boolean;
  status: ProjectStatus;
  body: string;
  stack: string[];
  /** Public links only. Private repositories get `note` instead. */
  links: Link[];
  note?: string;
  /** The path a request or a change takes, as a few named steps (drawn by FlowStrip). */
  flow?: string[];
  /** A shorter line for the home page card; the full `body` is on the project's own page. */
  blurb?: string;
}

export interface TerraformStep {
  when: string;
  title: string;
  body: string;
  concept: string;
  href: string;
}

export interface VpsTab {
  name: string;
  title: string;
  body: string;
  points: string[];
}

export interface Incident {
  title: string;
  happened: string;
  changed: string;
  lesson: string;
}

/** "working" = used in a real project (see the repos); "learning" = hands-on practice so far. */
export type SkillLevel = "working" | "learning";

export interface Skill {
  name: string;
  level: SkillLevel;
}

export interface SkillRow {
  label: string;
  items: Skill[];
}

export interface Video {
  title: string;
  /** YouTube video id (11 characters). */
  id: string;
}

export interface Testimonial {
  quote: string;
  name: string;
  role: string;
  project?: string;
  /** Stand-in text. Never shown in a production build. */
  placeholder?: boolean;
}

export interface Experience {
  when: string;
  title: string;
  org: string;
  description: string;
}

export type TimelineTag = "Medicine" | "Data" | "Cloud" | "Study";

export interface TimelineEntry {
  /** The heading it sits under: the year it began. */
  year: string;
  when: string;
  tag: TimelineTag;
  title: string;
  body: string;
  link?: Link;
}

export interface ActiveProject {
  title: string;
  status: ProjectStatus;
  body: string;
  /** The one large card at the top. It shows the platform's measured figures. */
  lead?: boolean;
  /** A real screenshot, 1280 by 720, in public/images/learning/. */
  image?: { src: string; alt: string };
  /** The path a request or a change takes, shown when there is no screenshot. */
  flow?: string[];
  link?: Link;
  note?: string;
}

export interface Certification {
  name: string;
  year: string;
}

export interface ClinicalMapping {
  from: string;
  to: string;
}

export interface WritingCard {
  kind: string;
  title: string;
  body: string;
  cta: string;
  href: string;
}

export const profile = {
  name: "Bamise Omolaso",
  fullName: "Dr. Oluwabamise David Omolaso",
  mark: "OO",
  role: "Platform, DevOps and data · former medical doctor",
  email: "davidbams3@gmail.com",
  location: "London, United Kingdom",
  /** The CV page. The PDFs themselves are managed at Admin > CVs. */
  cv: "/cv",
  links: {
    linkedin: "https://www.linkedin.com/in/dr-bamise-omolaso/",
    github: "https://github.com/BamiseOmolaso",
    x: "https://x.com/devsecops_dr",
    youtube: "https://www.youtube.com/@bamiseteachescloud/videos",
  },
} as const;

export const hero = {
  headlineStart: "I build ",
  headlineEmphasis: "secure",
  headlineEnd: ", repeatable cloud and data systems.",
  intro:
    "This is the AWS setup I built for this portfolio. It is paused now, because the site has moved to a Hetzner server. Scroll to follow one request through it.",
  primaryCta: "Work with me",
  secondaryCta: "View CV",
} as const;

/** The home page's calm hero: who, what, and one way into the detail. */
export const homeHero = {
  intro:
    "I'm a former doctor working in cloud, DevOps and data. Here is what I've built and how it works.",
  primaryCta: "See my work",
  secondaryCta: "View CV",
} as const;

/** The logo strip under the hero: one moving row per track. */
export const tools = {
  label: "Technical tools",
  rows: [
    {
      name: "Cloud and DevOps",
      items: [
        "Terraform",
        "Ansible",
        "Kubernetes",
        "Argo CD",
        "Helm",
        "Docker",
        "AWS",
        "GCP",
        "Cloudflare",
        "PostgreSQL",
        "GitHub Actions",
        "Prometheus",
        "Grafana",
        "Linux",
        "Go",
        "Git",
        "Next.js",
      ],
    },
    {
      name: "Data and analytics",
      items: [
        "Python",
        "SQL",
        "Power BI",
        "Tableau",
        "Pandas",
        "scikit-learn",
        "TensorFlow",
        "Streamlit",
        "Jupyter",
        "R",
        "MongoDB",
        "n8n",
      ],
    },
  ],
  /** Tools with no logo in the open sets we use (the brand asked for its logo to be removed): drawn as a short mark. */
  marks: { "Power BI": "BI", SQL: "SQL" } as Record<string, string>,
} as const;

/** "See all" links from the home page into each full page. */
export const seeAll = {
  projects: { label: "See all projects", href: "/projects" },
  patterns: { label: "See all patterns", href: "/learning#patterns" },
  timeline: { label: "See the full timeline", href: "/learning#timeline" },
  platform: {
    label: "Read how I built it",
    href: "/projects/production-platform-on-hetzner",
  },
} as const;

/** The home page's showcase of the platform this site runs on. */
export const platformFeature = {
  title: "How this site runs.",
  intro:
    "This site runs on Kubernetes, on a server I set up myself. The three steps below show how a visitor reaches it, how I release a change and how I back up the data.",
} as const;

/** The five scroll steps that follow the hero (edge → app → data → security → cost). */
export const story: StoryStep[] = [
  {
    label: "Step 1 of 5 · Edge",
    rail: "Edge",
    title: "Every visit starts at the front door.",
    body: "A DNS record points the domain at the load balancer. ACM supplies the TLS certificate, and the Application Load Balancer ends HTTPS, redirects plain HTTP, and spreads traffic across healthy containers.",
    why: "Visitors never reach a container directly, and an unhealthy one is taken out of rotation automatically.",
  },
  {
    label: "Step 2 of 5 · Application",
    rail: "App",
    title: "Stateless containers do the work.",
    body: "A Next.js image is built in CI, stored in ECR and run on ECS Fargate across two availability zones. There are no servers to patch, and auto scaling adds tasks, up to four, when CPU or memory runs hot.",
    why: "Nothing important lives in the container, so deploys roll forward and a bad release rolls back to the previous revision.",
  },
  {
    label: "Step 3 of 5 · Data",
    rail: "Data",
    title: "All the data is kept in the database.",
    body: "PostgreSQL on RDS holds the content, reached through Prisma, with encrypted storage and seven days of backups. Redis Cloud handles rate limiting. Credentials are injected from Secrets Manager when the container starts.",
    why: "Because the data is only here, I can delete and rebuild everything else.",
  },
  {
    label: "Step 4 of 5 · Security",
    rail: "Security",
    title: "Who can access what.",
    body: "Three security groups form a chain: the internet can reach only the load balancer, the load balancer is the only way in to the app, and the database firewall allows the app and nothing else by default. GitHub Actions deploys through OIDC, so I don't store any AWS keys.",
    why: "Each hop is allowed only from the one before it, and the pipeline proves who it is with a short-lived token tied to this repository.",
  },
  {
    label: "Step 5 of 5 · Cost",
    rail: "Cost",
    title: "Pausing it to save money.",
    body: "A pause and resume mechanism stops the parts that cost money. Terraform keeps the definition of everything else, so the full stack returns with one command.",
  },
];

/** Words for the tour controls: they make it obvious there is something to follow. */
export const tour = {
  start: "Follow one request through the stack",
  cue: "Scroll",
  back: "Back",
  next: "Next",
  keepGoing: "Keep going",
} as const;

/** The cost readout on the last step. */
export const cost = {
  running: "~$250",
  runningNote: " / month running",
  paused: "Under $5",
  pausedNote: " / month paused",
  pauseLabel: "Pause environment",
  resumeLabel: "Resume environment",
} as const;

export const results = {
  label: "Results",
  title: "Some numbers.",
};

export const stats: Stat[] = [
  {
    value: "Under $5",
    label:
      "monthly idle cost of the AWS version of this site (paused), down from about $250",
  },
  {
    value: "3",
    to: 3,
    label: "environments (dev, staging, prod) from one Terraform codebase",
  },
  {
    value: "5",
    to: 5,
    label: "certifications, including AWS Solutions Architect Associate",
  },
];

export const pipeline = {
  label: "Delivery",
  title: "How a change goes live.",
  intro:
    "Run the pipeline to see the steps. If you break a test, the release stops and the live site stays as it was.",
  stages: [
    { title: "Push to branch" },
    { title: "Lint and type-check" },
    { title: "Run tests" },
    { title: "Build the image" },
    { title: "Security scans", reportOnly: true },
    { title: "Assume AWS role via OIDC" },
    { title: "Rolling deploy to ECS" },
  ] as PipelineStage[],
  /** The stage (0-based) that fails when "Break a test" is ticked. */
  failAt: 2,
  notes: {
    idle: "New tasks have to pass their health checks before the old ones stop.",
    running: "Each stage must pass before the next one starts.",
    failed:
      "The image isn't built and nothing changes on AWS, so the live site stays as it was.",
  },
  /** Said plainly under the demo: scans report, tests and type checks gate. */
  footnote:
    "Lint, type-checks and tests gate the build. Security scans (dependency audit, secret check, Snyk, Trivy on the image) run on every change and report to GitHub's Security tab.",
};

export const patternsSection = {
  label: "Patterns I use",
  title: "Infrastructure patterns.",
  intro: "I used each of these when I built this site on AWS.",
};

export const patterns: Pattern[] = [
  {
    visual: "three-tier",
    title: "Three-tier separation",
    body: "The load balancer, the containers and the database are separate layers with one job each, and each accepts traffic only from the layer in front of it. Only the database holds state.",
    usedIn: "this site, end to end",
  },
  {
    visual: "iam",
    title: "Scoped secrets access",
    body: "The container's role can read exactly the secrets it needs to start, and nothing else in Secrets Manager. Anything not listed is denied by default.",
    usedIn: "ECS task execution role",
    rows: [
      { text: "GetSecretValue · app secrets", ok: true },
      { text: "GetSecretValue · database URL", ok: true },
      { text: "every other secret", ok: false },
    ],
  },
  {
    visual: "oidc",
    title: "OIDC federation",
    body: "The pipeline proves who it is with a signed token and receives short-lived credentials. Trust is limited to this repository's branches, and there is no access key to rotate or leak.",
    usedIn: "GitHub Actions to AWS",
  },
  {
    visual: "environments",
    title: "One codebase, three environments",
    body: "Dev, staging and production are built from the same Terraform modules, so they differ only by variables. Dev deploys on its own, staging waits on a timer, and production needs a reviewer's approval.",
    usedIn: "Terraform and deploy workflows",
  },
  {
    visual: "secrets",
    title: "Secrets at runtime",
    body: "Database URLs and API keys are injected from Secrets Manager when a container starts. They never appear in the repository or the image.",
    usedIn: "ECS task definition",
  },
  {
    visual: "defence",
    title: "Rate limits and input checks",
    body: "Abusive traffic is stopped by rate limits and reCAPTCHA. What gets through is validated and sanitised before any handler sees it.",
    usedIn: "contact and newsletter APIs",
  },
];

export const record = {
  label: "Record",
  title: "Experience and certifications.",
  experienceHeading: "Experience",
  certificationsHeading: "Certifications",
};

export const experience: Experience[] = [
  {
    when: "Jan to Dec 2025",
    title: "Data Science Consultant",
    org: "AMDARI · Alberta, Canada",
    description:
      "I built predictive models and customer segments to help improve retention, and dashboards the business teams could use.",
  },
  {
    when: "Dec 2024 to Sep 2026",
    title: "Cloud Community Lead",
    org: "NextWork",
    description:
      "I ran AWS demos and workshops on ECS, networking and IAM, mentored learners, and looked after the project guides.",
  },
  {
    when: "2014 to 2021",
    title: "Doctor of Medicine (MBChB)",
    org: "Obafemi Awolowo University, Ile-Ife",
    description: "I worked as a doctor in Lagos after this.",
  },
];

export const certifications: Certification[] = [
  { name: "HashiCorp Certified: Terraform Associate", year: "2026" },
  { name: "AWS Certified Solutions Architect, Associate", year: "2025" },
  { name: "ALX Cloud Computing Professional", year: "2025" },
  { name: "AWS Certified Cloud Practitioner", year: "2024" },
  { name: "Google Data Analytics Professional", year: "2023" },
];

export const clinical = {
  label: "Why a doctor",
  title: "What I still use from medicine.",
  rows: [
    {
      from: "Triage",
      to: "Deciding which alert to deal with first, and when to call for help.",
    },
    {
      from: "The patient chart",
      to: "Keeping a written record of the system and what was changed.",
    },
    {
      from: "Handover",
      to: "Writing pull requests so the next person knows what I did.",
    },
    {
      from: "Differential diagnosis",
      to: "Ruling out causes one at a time to find the real one.",
    },
  ] as ClinicalMapping[],
};

export const writing = {
  label: "Building in public",
  title: "Things I've written.",
  cards: [
    {
      kind: "LinkedIn · 10-day series",
      title: "Building a production-grade site like a cloud engineer",
      body: "Ten posts on how I built this site on AWS, from the database to CI/CD.",
      cta: "Read the series →",
      href: profile.links.linkedin,
    },
    {
      kind: "GitHub · Architecture guide",
      title: "The full design of this stack",
      body: "How the site is set up and why, with the Terraform code.",
      cta: "Read the guide →",
      href: "https://github.com/BamiseOmolaso/cloudportfoliowebsite/blob/main/docs/infra/00-architecture-overview.md",
    },
  ] as WritingCard[],
};

export const contact = {
  label: "Contact",
  title: "Get in touch.",
  body: "I'm looking for platform and DevOps roles. I also take on client work, including healthcare data projects.",
  copyLabel: "Copy email",
  copiedLabel: "Copied",
  // The full contact form lives on its own page.
  formLabel: "Send a message",
  formHref: "/contact",
  links: [
    { label: "LinkedIn", href: profile.links.linkedin },
    { label: "GitHub", href: profile.links.github },
    { label: "X", href: profile.links.x },
    { label: "YouTube", href: profile.links.youtube },
  ] as Link[],
};

/* ------------------------------------------------------------------ */
/* Step 7: selected work, the Terraform journey, the VPS stack, lessons */
/* ------------------------------------------------------------------ */

const repo = (name: string) => `https://github.com/BamiseOmolaso/${name}`;

export const work = {
  label: "Selected work",
  title: "Projects.",
  intro:
    "Real systems, with the architecture and the trade-offs written down. Where a repository is private, I say so.",
};

export const projects: Project[] = [
  {
    title: "Production platform on Hetzner",
    flow: ["Visitor", "Cloudflare", "Traefik", "Next.js", "PostgreSQL"],
    status: "Live",
    blurb:
      "The server and Kubernetes setup this site runs on, built with Terraform, Ansible and Argo CD.",
    body: "This is the platform my website runs on. I create the server with Terraform and set it up with Ansible. It runs Kubernetes (k3s), and Argo CD deploys from git. PostgreSQL runs on the same server and is backed up every night, and I have tested a restore. I wrote a guide for each part.",
    stack: [
      "Terraform",
      "Ansible",
      "k3s",
      "Helm",
      "Argo CD",
      "PostgreSQL",
      "Prometheus",
      "UptimeRobot",
      "WireGuard",
      "Cloudflare",
      "GitHub Actions",
      "Next.js",
    ],
    links: [{ label: "Repository", href: repo("cloudportfoliowebsite") }],
  },
  {
    title: "Cloud portfolio on AWS",
    flow: ["Visitor", "Load balancer", "ECS Fargate", "PostgreSQL"],
    featured: true,
    blurb:
      "Containers on ECS Fargate behind a load balancer, PostgreSQL on RDS, and GitHub OIDC instead of access keys.",
    status: "Built",
    body: "This is the AWS version of my website. It ran in containers on ECS Fargate behind a load balancer, with PostgreSQL on RDS. I used the same Terraform modules for three environments, and GitHub OIDC instead of access keys. I also wrote a script to pause it, which cut the cost from about $250 a month to under $5.",
    stack: [
      "AWS",
      "ECS Fargate",
      "Terraform",
      "GitHub Actions",
      "Next.js",
      "PostgreSQL",
    ],
    links: [{ label: "Repository", href: repo("cloudportfoliowebsite") }],
  },
  {
    title: "Hotel booking platform",
    flow: ["Guest", "Nginx", "Next.js", "PostgreSQL"],
    featured: true,
    blurb:
      "A production booking app for a small hotel: timed holds, an admin panel and nightly backups, on one VPS with Docker Compose.",
    status: "Live",
    body: "A production booking app for a small hotel: multi-room bookings with timed holds, an admin panel, email notifications and bot protection. It runs on a single VPS with Docker Compose, deploys as an image tagged with the commit (so rollback is one command), and is backed up nightly.",
    stack: ["Next.js", "PostgreSQL", "Drizzle", "Docker", "Nginx"],
    links: [],
    note: "Private repository",
  },
  {
    title: "Self-hosted automation on a VPS",
    flow: ["Visitor", "Cloudflare", "Nginx", "n8n"],
    featured: true,
    blurb:
      "n8n behind Nginx and HTTPS, rebuildable from the docs, with encrypted off-server backups and a restore I have tested.",
    status: "Live",
    body: "A workflow-automation tool behind Nginx and HTTPS, with every step documented so it can be rebuilt from scratch: encrypted off-server backups with a tested restore, key-only SSH, and secrets kept out of git.",
    stack: [
      "n8n",
      "Docker Compose",
      "Nginx",
      "Certbot",
      "Cloudflare",
      "rclone",
    ],
    links: [],
    note: "Private repository",
  },
  {
    title: "DeployMentor",
    flow: ["GitHub Actions", "API Gateway", "AWS Lambda", "Explanation"],
    status: "Built",
    body: "A serverless agent that reads a failed GitHub Actions run and explains the likely root cause and a fix. Lambda behind API Gateway, infrastructure in Terraform, CI/CD through OIDC, with a dev, staging and production promotion path.",
    stack: ["AWS Lambda", "API Gateway", "Python", "Terraform", "GitHub OIDC"],
    links: [{ label: "Repository", href: repo("deploymentor") }],
  },
  {
    title: "infergate",
    flow: ["Client", "Go", "OpenAI API"],
    status: "In progress",
    body: "An AI inference gateway in Go that speaks the OpenAI API and will sit in front of several model providers. Milestone 1 of 7 is done: a streaming reverse proxy that keeps tokens flowing as they arrive. Caching, rate limiting, routing and a Prometheus and Grafana observability stack are next.",
    stack: ["Go", "SSE streaming", "OpenAI API", "Prometheus"],
    links: [],
    note: "Not published yet",
  },
  {
    title: "Kubernetes and GitOps labs",
    flow: ["Docker", "Kubernetes", "Argo CD"],
    status: "Learning lab",
    body: "I moved an application from Docker Compose to a local Kubernetes cluster (kind), and practised GitOps with Argo CD, Kustomize and Helm.",
    stack: ["Kubernetes", "kind", "Argo CD", "Helm", "Kustomize"],
    links: [{ label: "Argo CD practice repo", href: repo("argo-examples") }],
  },
];

/* ------------------------------------------------------------------ */
/* The two tracks: the home page offers a door into each               */
/* ------------------------------------------------------------------ */

export type TrackId = "data" | "cloud";

export interface Track {
  id: TrackId;
  href: string;
  /** The door on the home page. */
  cardTitle: string;
  cardBody: string;
  tools: string[];
  /** The button to the CV page. */
  cv: { label: string; href: string };
  /** The track's own page. */
  label: string;
  title: string;
  intro: string;
}

export const tracks: Record<TrackId, Track> = {
  data: {
    id: "data",
    href: "/data",
    cardTitle: "See my data projects",
    cardBody: "Dashboards, forecasting and machine-learning models.",
    tools: ["Python", "SQL", "Power BI", "Streamlit"],
    cv: {
      label: "View data CV",
      href: "/cv",
    },
    label: "Data and analytics",
    title: "Data projects.",
    intro:
      "Cleaning, modelling and dashboards for people who are not data specialists. Where a project is live or public, it links straight to it.",
  },
  cloud: {
    id: "cloud",
    href: "/cloud",
    cardTitle: "See my cloud projects",
    cardBody: "Terraform, Kubernetes, AWS and CI/CD.",
    tools: ["Terraform", "Kubernetes", "AWS", "Argo CD"],
    cv: {
      label: "View DevOps CV",
      href: "/cv",
    },
    label: "Cloud and DevOps",
    title: "Cloud projects.",
    intro:
      "Real systems, with the architecture and the trade-offs written down. Where a repository is private, I say so.",
  },
};

/** The wording of /cv. The CVs listed there come from the database. */
export const cvPage = {
  label: "CV",
  title: "My CVs.",
  intro: "Cloud, DevOps and data, from a former medical doctor.",
  view: "View PDF",
  contact: "Get in touch",
  emptyTitle: "CVs are available on request.",
  emptyBody: "Send a message and I will reply with the right one.",
  emptyCta: "Contact me",
};

export const trackChoice = {
  label: "Choose a path",
  title: "What would you like to see first?",
};

export const dataProjects: Project[] = [
  {
    title: "Diabetes risk prediction",
    flow: ["Clinical data", "Clean zeros", "Compare models", "Streamlit app"],
    status: "Live",
    blurb:
      "A diabetes risk model for the PIMA Indians dataset, deployed as a live app for real-time risk assessment.",
    body: "A diabetes prediction model for the PIMA Indians dataset. I used clinical knowledge to correct impossible zero values in key variables, compared several algorithms (Logistic Regression scored best on accuracy and precision), and deployed it as a live app.",
    stack: ["Python", "scikit-learn", "Streamlit", "Pandas"],
    links: [
      {
        label: "Live app",
        href: "https://diabetes-prediction-pima-indians.streamlit.app/",
      },
    ],
  },
  {
    title: "Currency exchange rate forecasting",
    flow: ["Rates data", "Stationarity", "ARIMA and Prophet", "Streamlit"],
    status: "Built",
    blurb:
      "Closing-price forecasts for 7 base and 113 target currencies. My team ranked second best.",
    body: "Forecast closing prices for 7 base and 113 target currencies with ARIMA and Prophet, deployed on Streamlit. Built with a multinational team on the Hamoye Data Science Internship: I tested stationarity, applied log transformations, downsampled the data and evaluated each model. We presented it live on YouTube and ranked second.",
    stack: ["Python", "ARIMA", "Prophet", "Streamlit"],
    links: [
      { label: "Repository", href: repo("Currency-Foreign-Exchange-Rates") },
    ],
  },
  {
    title: "Awesome Chocolates sales dashboard",
    flow: ["Raw sales", "Clean", "Calculated fields", "Power BI"],
    status: "Built",
    blurb:
      "Found a 10.8% sales decline hidden behind $34M in revenue, and recommended where to act.",
    body: "Cleaned the data (missing values, date, revenue and cost formats, currency conversion) and built calculated fields such as profit margin and month-on-month change. The dashboard showed a 10.8% sales decline despite $34M in revenue and a 19.3% cost improvement, so I recommended actions for underperforming products, shipment efficiency and low-demand periods.",
    stack: ["Power BI", "DAX", "Power Query"],
    links: [],
    note: "Screenshots coming soon",
  },
  {
    title: "FordGo bike data exploration",
    flow: ["183,412 trips", "Clean", "Explore", "Findings"],
    status: "Built",
    blurb:
      "Univariate, bivariate and multivariate analysis of 183,412 trips from the San Francisco Bay area.",
    body: "Cleaned, transformed and analysed 183,412 trip records using univariate, bivariate and multivariate analysis. Ride duration and distance had an inverse relationship, and female users and customers took longer trips on average. Built for the Udacity Data Analyst Nanodegree.",
    stack: ["Python", "Pandas", "Matplotlib", "Seaborn"],
    links: [
      {
        label: "Repository",
        href: repo("Udacity-Stage-3-FordGO-Bike-Data-Exploration-Project"),
      },
    ],
  },
  {
    title: "WorldQuant applied data science lab",
    flow: ["Extract", "Clean", "Model", "Explain"],
    status: "Built",
    blurb:
      "Eight projects from apartment prices in Buenos Aires to air quality in Nairobi and bankruptcy in Poland.",
    body: "Eight data science projects covering extraction (files, SQL and NoSQL databases, APIs), cleaning, ETL pipelines and machine-learning models: apartment price prediction, air quality modelling, bankruptcy prediction, customer segmentation, A/B testing and volatility forecasting. Each ended with visualisations or a dashboard that explained the result to a non-technical reader.",
    stack: ["Python", "SQL", "MongoDB", "scikit-learn"],
    links: [],
    note: "Write-ups coming soon",
  },
  {
    title: "AI workflow automation",
    flow: ["Trigger", "n8n", "LLM API", "Business process"],
    status: "Live",
    blurb:
      "Self-hosted n8n workflows that connect Claude, DeepSeek and Perplexity to everyday business processes.",
    body: "Self-hosted n8n automation workflows that connect LLM APIs (Claude, DeepSeek, Perplexity) to business processes. I also use agentic and AI-assisted tools (Claude Code, GitHub Copilot, Cursor) to speed up development, analysis and research.",
    stack: ["n8n", "Claude", "Python", "Docker Compose"],
    links: [],
    note: "Private repository",
  },
];

/** The projects shown on each track's page. */
export const projectsByTrack: Record<TrackId, Project[]> = {
  data: dataProjects,
  cloud: projects,
};

export const terraformJourney = {
  label: "Terraform, week by week",
  title: "How I learned Terraform.",
  intro:
    "I started with the HUG Lagos/Ibadan challenge, then used it to build this site.",
  steps: [
    {
      when: "Challenge · Week 1",
      title: "One flat configuration",
      body: "A VPC, a public subnet, a security group and an EC2 instance serving a page through Nginx, all written by hand in a few files.",
      concept: "Resources and dependencies",
      href: repo("HUG-Terraform-Challenge-"),
    },
    {
      when: "Challenge · Week 2",
      title: "Modules and remote state",
      body: "The same build split into four reusable modules, with state kept in S3 instead of on a laptop.",
      concept: "Modules · remote state",
      href: repo("hug-terraform-challenge-week-2"),
    },
    {
      when: "Challenge · Week 3",
      title: "A two-tier network",
      body: "A public web tier and a database in private subnets across two availability zones, with a NAT gateway, and a database firewall that accepts traffic only from the web tier.",
      concept: "Network isolation",
      href: repo("hug-terraform-challenge-week-3"),
    },
    {
      when: "Then, in production",
      title: "This site",
      body: "Shared modules for three environments, GitHub OIDC instead of keys, and pause and resume. To save money I used public subnets with strict security groups instead of a NAT gateway.",
      concept: "Trade-offs",
      href: repo("cloudportfoliowebsite"),
    },
  ] as TerraformStep[],
};

/** What I am building now: the first thing on /learning. */
export const activeProjects = {
  label: "Active projects",
  title: "What I'm working on.",
  intro: "Some of these are live and some aren't finished yet.",
  items: [
    {
      title: "Production platform",
      lead: true,
      status: "Live",
      body: "The Kubernetes setup this site runs on. Recently I moved it to a Helm chart, added checks for signed images, and added a check that blocks database changes that would break the live version.",
      flow: ["Pull request", "GitHub Actions", "Argo CD", "Kubernetes"],
      link: {
        label: "See the platform",
        href: "/projects/production-platform-on-hetzner",
      },
    },
    {
      title: "AI-native engineering labs",
      status: "In progress",
      body: "Six labs on my laptop for Linux, DevOps, generative AI, security, coding and system design. I'm working through them now.",
      image: {
        src: "/images/learning/labs.webp",
        alt: "The labs' own page, showing an architecture diagram of the Linux lab, with a menu for all six labs.",
      },
      link: { label: "How they are built", href: "/learning#labs" },
    },
    {
      title: "Engineering lessons on video",
      status: "In progress",
      body: "Short animated lessons, starting with Linux. Each one covers one topic and ends with a quiz.",
      image: {
        src: "/images/learning/lesson.webp",
        alt: "A lesson frame that draws Linux folders as rooms in a house to explain absolute and relative paths.",
      },
      note: "Not published yet",
    },
    {
      title: "infergate",
      status: "In progress",
      body: "A gateway in Go that will let an app use several AI providers through one API. Streaming works. Rate limits and caching are next.",
      flow: ["Client", "Go", "OpenAI API"],
      link: { label: "Read about it", href: "/projects/infergate" },
    },
    {
      title: "Mock interviewer for platform engineers",
      status: "In progress",
      body: "A practice tool that asks me interview questions out loud, scores my answers and repeats the ones I get wrong. The speech is processed on my own computer.",
      flow: ["Question", "Spoken answer", "Score", "Weak areas return"],
      note: "Not published yet",
    },
    {
      title: "Hotel booking platform",
      status: "Live",
      body: "A booking website for a small hotel, with an admin panel and nightly backups. I can roll back a release with one command.",
      flow: ["Guest", "Nginx", "Next.js", "PostgreSQL"],
      link: {
        label: "See the project",
        href: "/projects/hotel-booking-platform",
      },
    },
  ] as ActiveProject[],
};

/** Vercel, then AWS, then my own Kubernetes. Told once, on /learning. */
export const hostingStory = {
  label: "Where this site has been hosted",
  title: "Vercel, then AWS, then Kubernetes.",
  intro:
    "I moved the site twice because I wanted to learn how to run more of it myself.",
  steps: [
    {
      when: "Apr 2025",
      title: "Vercel",
      body: "I built the first version with Next.js and Supabase. It was quick to put online, but Vercel handled the servers, so I didn't learn much about infrastructure.",
      concept: "Managed hosting",
    },
    {
      when: "Nov 2025",
      title: "AWS",
      body: "I rebuilt it with Terraform on ECS Fargate, with a managed database and a load balancer. It cost about $250 a month, so I added a way to pause it for under $5.",
      concept: "Infrastructure as code",
    },
    {
      when: "Oct 2026 to now",
      title: "My own Kubernetes",
      body: "It now runs on one Hetzner server that I look after myself. I handle the releases, certificates, backups and monitoring.",
      concept: "Reliability and operations",
    },
  ],
  link: {
    label: "See the current setup",
    href: "/projects/production-platform-on-hetzner",
  },
};

export const labsStory = {
  label: "How the labs are built",
  title: "How I build with AI.",
  intro:
    "AI coding agents write most of the lab code. I decide what to build, write the specification, and use automated tests to check the result.",
  steps: [
    {
      from: "Specify",
      to: "I write down what the lab should do and how it will be tested.",
    },
    {
      from: "Build",
      to: "The agents build it in small steps that I can review.",
    },
    {
      from: "Verify",
      to: "Automated graders check the answers. I also test the graders with right and wrong answers.",
    },
    {
      from: "Practise",
      to: "I do the exercises: something is broken, and I have to find and fix it in a set time.",
    },
  ],
  statsTitle: "What's in the DevOps lab",
  stats: [
    {
      value: "16",
      label:
        "modules, including Kubernetes troubleshooting, blue-green and canary releases, SLOs and disaster recovery",
    },
    {
      value: "41",
      label: "troubleshooting exercises where I have to find a hidden fault",
    },
    {
      value: "57",
      label: "timed drills for the CKAD, CKA and CKS Kubernetes exams",
    },
  ] as Stat[],
};

/**
 * From medicine to now. Stored OLDEST FIRST and reversed on the page: an edit made in the admin
 * is saved by position, so a new entry must go at the END, never in the middle.
 */
export const timeline = {
  label: "Timeline",
  title: "My path so far.",
  intro: "From medical school to cloud and data.",
  earlier: "Earlier years",
  entries: [
    {
      year: "2014",
      when: "2014 to 2021",
      tag: "Medicine",
      title: "Medical degree (MBChB)",
      body: "Obafemi Awolowo University, Nigeria.",
    },
    {
      year: "2021",
      when: "2021 to 2022",
      tag: "Medicine",
      title: "Medical intern",
      body: "Hospital rotations in Lagos. I also built the spreadsheets used for morbidity and mortality reviews.",
    },
    {
      year: "2023",
      when: "2023",
      tag: "Data",
      title: "Google Data Analytics, and my first data projects",
      body: "I learned data cleaning, modelling and dashboards, some of it with health data.",
      link: { label: "See the data projects", href: "/data" },
    },
    {
      year: "2024",
      when: "2024",
      tag: "Cloud",
      title: "AWS Certified Cloud Practitioner",
      body: "My first cloud certification.",
    },
    {
      year: "2024",
      when: "Feb 2024 to Aug 2026",
      tag: "Medicine",
      title: "Senior Medical Officer",
      body: "I led a clinical team in Lagos while working on cloud and data projects.",
    },
    {
      year: "2024",
      when: "Dec 2024",
      tag: "Data",
      title: "Third place, 10Alytics Global DataHackathon",
      body: "More than 1,000 people took part.",
    },
    {
      year: "2024",
      when: "Dec 2024 to Sep 2026",
      tag: "Cloud",
      title: "Cloud Community Lead, NextWork",
      body: "I ran AWS demos and workshops, and mentored beginners.",
      link: { label: "Watch the videos", href: profile.links.youtube },
    },
    {
      year: "2025",
      when: "Jan to Dec 2025",
      tag: "Data",
      title: "Data Science Consultant, AMDARI",
      body: "I built predictive models, customer segments and dashboards.",
    },
    {
      year: "2025",
      when: "Apr 2025",
      tag: "Cloud",
      title: "The first version of this site",
      body: "Next.js on Vercel, with Supabase for the data.",
      link: { label: "See the code", href: repo("portfoliowebsite") },
    },
    {
      year: "2025",
      when: "2025",
      tag: "Cloud",
      title: "AWS Certified Solutions Architect, Associate",
      body: "My second AWS certification.",
    },
    {
      year: "2025",
      when: "Nov 2025",
      tag: "Cloud",
      title: "This site, rebuilt for AWS",
      body: "ECS Fargate and a managed database, in three environments from one Terraform codebase.",
      link: {
        label: "See the project",
        href: "/projects/cloud-portfolio-on-aws",
      },
    },
    {
      year: "2026",
      when: "2026",
      tag: "Cloud",
      title: "HashiCorp Certified: Terraform Associate",
      body: "My Terraform certification.",
    },
    {
      year: "2026",
      when: "Mar 2026",
      tag: "Cloud",
      title: "DeployMentor",
      body: "A tool that reads a failed GitHub Actions run and suggests the cause.",
      link: { label: "See the project", href: "/projects/deploymentor" },
    },
    {
      year: "2026",
      when: "May 2026 to now",
      tag: "Cloud",
      title: "A hotel booking platform, now live",
      body: "I built it for a small hotel, and I look after the server.",
      link: {
        label: "See the project",
        href: "/projects/hotel-booking-platform",
      },
    },
    {
      year: "2026",
      when: "Jul to Aug 2026",
      tag: "Cloud",
      title: "Terraform challenge, HashiCorp User Group Lagos and Ibadan",
      body: "A three-week challenge covering modules, remote state and networking.",
      link: { label: "Follow it week by week", href: "/learning#terraform" },
    },
    {
      year: "2026",
      when: "Oct 2026",
      tag: "Cloud",
      title: "This site moved to my own Kubernetes platform",
      body: "Built with Terraform, Ansible, k3s and Argo CD.",
      link: {
        label: "See the platform",
        href: "/projects/production-platform-on-hetzner",
      },
    },
    {
      year: "2026",
      when: "Oct 2026 to now",
      tag: "Study",
      title: "MSc Data Science and Artificial Intelligence",
      body: "Birkbeck, University of London.",
    },
    {
      year: "2026",
      when: "Dec 2026 to now",
      tag: "Cloud",
      title: "AI-native engineering labs",
      body: "Six labs for practising Linux, Kubernetes, security, coding and generative AI.",
      link: { label: "How they are built", href: "/learning#labs" },
    },
  ] as TimelineEntry[],
};

export const vps = {
  label: "Running apps on one server",
  title: "My VPS setup.",
  intro:
    "I also run apps on a single VPS. I set up the backups, HTTPS and updates myself.",
  tabs: [
    {
      name: "Request path",
      title: "Only Nginx faces the internet.",
      body: "Visitors reach Cloudflare, then Nginx on the server, which ends HTTPS with a certificate that renews itself and forwards to containers.",
      points: [
        "Containers listen on localhost only, so there is no way around the proxy.",
        "A database sits on a named volume that survives container rebuilds.",
        "Each app is its own Compose project in its own folder, so one can change without touching another.",
      ],
    },
    {
      name: "Backups",
      title: "Nightly backups.",
      body: "Each night the database is dumped to disk and kept for 14 days. A second job encrypts those files on the server and uploads them to object storage, which deletes them after 14 days.",
      points: [
        "Files are encrypted before they leave the server, so the storage provider only ever sees scrambled data.",
        "The upload credentials can reach one bucket and nothing else.",
        "I downloaded and decrypted a backup and checked it was byte-for-byte identical to the original.",
      ],
    },
    {
      name: "Hardening",
      title: "Securing the server.",
      body: "SSH accepts keys only. In one week the logs showed tens of thousands of password guesses and no real password logins, so I turned passwords off.",
      points: [
        "Deploys pull an image tagged with the exact commit, so the server holds no source code and rollback is one command.",
        "Secrets live in files only the deploy user can read, never in git.",
        "I check the server before and after every change.",
      ],
    },
  ] as VpsTab[],
};

export const incidents = {
  label: "Found and fixed",
  title: "Problems I've fixed.",
  intro: "Real problems from my own servers, all fixed now.",
  items: [
    {
      title: "A CAPTCHA that wasn't checking",
      happened:
        "The widget showed on the forms and the secret was in the server's settings, but the container never received it, so the check quietly accepted everything.",
      changed:
        "I compared every environment variable the code reads with what the container is given, passed the missing one through, and added two one-line checks to the runbook.",
      lesson: "Test that a security check really works.",
    },
    {
      title: "A deploy that failed safely",
      happened:
        "The registry login stored on the server had expired. The deploy stopped at the very first step, before anything changed, so the site never went down.",
      changed:
        "I replaced the stored token with a short-lived login created for each deploy, and recorded the new version only after every step succeeded.",
      lesson: "Do the steps that can fail first, before anything changes.",
    },
    {
      title: "66,559 password guesses in a week",
      happened:
        "The SSH logs showed constant automated guessing and not a single real password login.",
      changed:
        "I turned password logins off, tested a fresh key login from a second window before closing the first, and documented how to get back in.",
      lesson: "Read the logs first, and keep a way back in.",
    },
    {
      title: "A database open to the whole Wi-Fi",
      happened:
        "A Docker port mapping without an address listens on every network interface. From the laptop's network address I could log in to a development database.",
      changed:
        "I bound it to localhost, proved the network address was now refused, and wrote the check up as a lesson in the repo.",
      lesson: "Test the problem before and after fixing it.",
    },
    {
      title: "Restarting one container restarted its database",
      happened:
        "Compose recreated a dependency because its image tag had moved on. The data was safe on its volume, but the downtime was longer than planned.",
      changed:
        "Every deploy step now uses --no-deps, and I verify the volume and the data afterwards.",
      lesson: "Check what a command will change before running it.",
    },
    {
      title: '"The site is down", but only for me',
      happened:
        "A new subdomain didn't load on my laptop. My phone's hotspot had cached a \"doesn't exist\" answer from before I created the record.",
      changed:
        "I wrote a layer-by-layer checklist (container, proxy, CDN, public DNS, my DNS), and a one-line command that skips DNS to isolate it.",
      lesson: "Find out which part is broken before changing anything.",
    },
  ] as Incident[],
};

/* ------------------------------------------------------------------ */
/* Step 8: skills, YouTube, live posts, testimonials, newsletter        */
/* ------------------------------------------------------------------ */

export const skillsSection = {
  label: "The stack",
  title: "Tools I use.",
  intro: "Solid ones I use in my projects. The others I'm still learning.",
  legend: {
    working: "Used in my projects",
    learning: "Learning, hands-on so far",
  },
};

/**
 * Three rows that scroll sideways, read left to right and top to bottom as a
 * learning path. Levels are set from evidence in the repositories; change one
 * line here if a skill has moved from "learning" to "working".
 */
export const skillRows: SkillRow[] = [
  {
    label: "01 · Foundations",
    items: [
      { name: "Linux", level: "working" },
      { name: "Bash", level: "working" },
      { name: "Python", level: "working" },
      { name: "Go", level: "working" },
      { name: "TypeScript", level: "working" },
      { name: "SQL", level: "working" },
      { name: "HCL", level: "working" },
      { name: "Git", level: "working" },
    ],
  },
  {
    label: "02 · Build and ship",
    items: [
      { name: "GitHub", level: "working" },
      { name: "GitHub Actions", level: "working" },
      { name: "GitLab", level: "learning" },
      { name: "GitOps", level: "working" },
      { name: "Terraform", level: "working" },
      { name: "Ansible", level: "working" },
      { name: "Docker", level: "working" },
      { name: "Docker Compose", level: "working" },
      { name: "Nginx", level: "working" },
      { name: "Trivy", level: "working" },
    ],
  },
  {
    label: "03 · Run it in the cloud",
    items: [
      { name: "Kubernetes", level: "working" },
      { name: "Helm", level: "working" },
      { name: "Argo CD", level: "working" },
      { name: "AWS", level: "working" },
      { name: "Azure", level: "learning" },
      { name: "GCP", level: "learning" },
      { name: "ECS Fargate", level: "working" },
      { name: "Lambda", level: "working" },
      { name: "PostgreSQL", level: "working" },
      { name: "Redis", level: "working" },
      { name: "Power BI", level: "working" },
      { name: "scikit-learn", level: "working" },
    ],
  },
];

export const youtube = {
  label: "YouTube",
  title: "Bamise Teaches Cloud",
  body: "Step-by-step AWS tutorials for people who ship: hosting a WordPress site on an EC2 server, a static website on S3, and recordings from the NextWork Lagos community.",
  channel: profile.links.youtube,
  subscribe: "Subscribe to the channel",
  all: "All videos →",
  videos: [
    {
      title: "How to host a WordPress site on an Amazon EC2 server",
      id: "E23fKTyiSgM",
    },
    { title: "How to host a static website on Amazon S3", id: "yBJlQmUttwQ" },
    {
      title: "NextWork Lagos community meetup, December 2024",
      id: "6y595Svv5l4",
    },
  ] as Video[],
};

export const livePosts = {
  label: "From the blog",
  title: "Latest from the blog.",
  all: "All posts →",
};

export const liveProjects = {
  title: "More from the project log",
  all: "All projects →",
};

export const testimonialsSection = {
  label: "Kind words",
  title: "What people I've worked with say.",
};

export const testimonials: Testimonial[] = [
  {
    placeholder: true,
    quote:
      "Placeholder: replace this with a real quote from a past client or colleague. Two or three sentences about the result they got work best.",
    name: "Client name",
    role: "Role, Company",
    project: "Project or engagement",
  },
  {
    placeholder: true,
    quote:
      "Placeholder: a second quote, ideally about a different strength, such as communication, reliability or how clearly things were explained.",
    name: "Client name",
    role: "Role, Company",
    project: "Project or engagement",
  },
  {
    placeholder: true,
    quote:
      "Placeholder: a third quote. Real names and companies only, and ask permission before publishing.",
    name: "Client name",
    role: "Role, Company",
    project: "Project or engagement",
  },
];

/**
 * What the page may show. Placeholder quotes never reach production: until at
 * least one real testimonial exists, the whole section stays hidden there.
 */
export function visibleTestimonials(production: boolean): Testimonial[] {
  return testimonials.filter((t) => !t.placeholder || !production);
}

export const newsletter = {
  already: "You're already subscribed. Nothing more to do.",
  pending: "Almost done: check your inbox and click the link to confirm.",
  pendingSent:
    "We already sent you a confirmation email a moment ago. Check your inbox, and your spam folder.",
  title: "Newsletter.",
  body: "I'll email you when I publish something new. You can unsubscribe at any time.",
  placeholder: "you@example.com",
  button: "Subscribe",
  success: "Thank you for subscribing!",
  captcha: "One more step: please subscribe on the newsletter page.",
  captchaLink: "Open the newsletter page →",
};

export const footerLinks: Link[] = [
  { label: "Blog", href: "/blog" },
  { label: "Projects", href: "/projects" },
  { label: "About", href: "/about" },
  { label: "Newsletter", href: "/newsletter" },
  { label: "Privacy policy", href: "/privacy-policy" },
];
