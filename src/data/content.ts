export const siteOrigin = "https://thepatelsuraj.dev";

export const profile = {
  github: "https://github.com/underratedgitter",
  linkedin: "https://www.linkedin.com/in/thepatelsuraj",
  linkedinCertifications: "https://www.linkedin.com/in/thepatelsuraj/details/certifications/",
  leetcode: "https://leetcode.com/u/sp9023156004",
  // Replace public/Suraj_Patel_Resume.pdf to update the résumé; every link on the site points here.
  resume: "/Suraj_Patel_Resume.pdf",
  location: "Bharuch / Surat, India",
  availability: "Open to DevOps, SRE and IAM roles",
  bio: [
    "Final-year B.Tech CSE student (2027) and IAM Intern at North Star Identity. Previously ran DevOps for D-Tech, where I owned two production systems end to end: self-managed infrastructure, CI/CD with automatic rollback, security hardening, and encrypted backup and recovery.",
    "Hands-on with Docker, Kubernetes, Terraform on AWS, GitHub Actions, and Prometheus/Grafana/Loki observability, with incident-response practice through chaos testing, runbooks, and MTTR tracking.",
    "Comfortable across the full incident lifecycle: detect, triage, mitigate, resolve, postmortem.",
  ],
};

/** In-page sections, in page order, for the hero index and the command palette. */
export const sections = [
  { label: "Selected work", href: "#work" },
  { label: "Experience", href: "#experience" },
  { label: "Toolkit", href: "#toolkit" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];

export const experience: {
  id: string;
  range: string;
  role: string;
  org: string;
  location: string;
  status: "current" | "complete";
  /** One-sentence summary of the role. */
  description: string;
  /** What was shipped, one achievement per item. */
  highlights: string[];
}[] = [
  {
    id: "northstar",
    range: "Dec 2026 — present",
    role: "IAM Intern",
    org: "North Star Identity",
    location: "Remote",
    status: "current",
    description: "Identity and Access Management intern at North Star Identity (NSIdentity Consulting).",
    highlights: [],
  },
  {
    id: "dtech",
    range: "Aug 2026 — Dec 2026",
    role: "Software & Solutions Architect Intern",
    org: "D-Tech Solution Integrators",
    location: "Bharuch, India",
    status: "complete",
    description:
      "Platform owner for two production systems, dtechindia.com and bccibharuch.in (the BCCI membership portal), across infrastructure, delivery, security, and data protection.",
    highlights: [
      "Re-platformed D-Tech from Vercel serverless to a containerised Node.js service behind Nginx on a self-managed Ubuntu VPS, running as a non-root, read-only container.",
      "Built GitHub Actions CI/CD with test and CSP gates, container smoke tests, and digest-pinned images; health-checked rollouts auto-roll back on failure, deployed with a least-privilege deploy key.",
      "Implemented nightly AES-256 encrypted off-site backups with scripted restore.",
      "Enforced a security baseline: hash-based CSP, HttpOnly/SameSite=Strict sessions, rate limiting, file-signature validation, and HMAC-signed expiring URLs.",
      "Architected BCCI for portability (Vercel or Docker, Redis or Postgres) with 675+ automated tests gating CI, shipping the full membership lifecycle: OTP auth, document intake, approval workflow, QR credentials, renewals, and event ticketing.",
    ],
  },
  {
    id: "gdsc",
    range: "Aug 2023 — Jan 2024",
    role: "Cloud Event Manager",
    org: "Google Developer Student Club (GDSC), P.P. Savani University",
    location: "Surat, India",
    status: "complete",
    description:
      "Ran 25+ hands-on GCP labs and mentored a 12-member team that deployed 8 applications on GCP.",
    highlights: [],
  },
];

export const proofs: { claim: string; source: string; href?: string }[] = [
  { claim: "Every automated fix is bounded, allowlisted, and needs a named human approver.", source: "Aegis", href: "https://github.com/underratedgitter/Aegis" },
  { claim: "Code goes from push to live in under five minutes, gated on the tests passing.", source: "D-Tech Solution Integrators", href: "https://dtechindia.com" },
  { claim: "Not one long-lived AWS key. CI plans every pull request through OIDC.", source: "Terraform AWS ECS Platform", href: "https://github.com/underratedgitter/terraform-aws-ecs-platform" },
  { claim: "Two production systems, each deploy health-checked and rolled back automatically on failure.", source: "D-Tech Solution Integrators", href: "https://bccibharuch.in" },
  { claim: "25+ cloud labs and a 12-member team shipping 8 applications on GCP.", source: "GDSC, Cloud Event Manager" },
  { claim: "A merged refactor to an agent-infrastructure project with 9.3k stars.", source: "Bindu, open source", href: "https://github.com/GetBindu/Bindu" },
];

export type Project = {
  id: string;
  name: string;
  year: string;
  tagline: string;
  href: string;
  /** A hosted version people can open, when there is one. */
  demo?: string;
  stack: string[];
  description: string;
  /** The problem it answers, in a sentence or two. Featured projects only. */
  problem?: string;
  /** What I built, as opposed to what it does. Featured projects only. */
  built?: string;
  /** How it works, in order. Featured projects show these as numbered steps; the rest show them as one line. */
  how: string[];
  details: string[];
  featured: boolean;
};

export const projects: Project[] = [
  {
    id: "societyos",
    name: "SocietyOS",
    year: "2026",
    tagline: "Gate access platform",
    href: "https://github.com/underratedgitter/SocietyOS",
    stack: ["Next.js", "NestJS", "Expo", "PostgreSQL", "Redis", "MQTT", "Docker", "Nginx"],
    description:
      "Gate access for housing societies: residents issue time-limited PIN or QR passes, and guards, a kiosk, gate controllers and biometric terminals verify them server-side, with every decision in an append-only log.",
    problem:
      "Visitor entry at a housing society runs on paper registers and phone calls to residents, so there is no proof of who let whom in, and a shared PIN can be reused.",
    built:
      "All of it: the Next.js web app, the NestJS API, the Expo mobile app, the edge connector for biometric terminals and a virtual gate controller, plus the Docker, Nginx and monitoring stack and the CI that tests it against real Postgres, Redis and Mosquitto.",
    how: [
      "Invite: a resident picks a visitor, arrival window, gate and use limit; the PIN or QR is HMAC-hashed at rest and shown exactly once.",
      "Approve: delivery and cab passes wait until a resident or guard approves them.",
      "Verify: the server checks tenant scope, gate, window, remaining uses and revocation.",
      "Redeem: one conditional UPDATE inside a transaction consumes a use, so concurrent scans cannot spend a pass twice.",
      "Open: the gate gets an HMAC-signed, nonce-bound MQTT command that expires in 30 seconds.",
    ],
    details: [
      "A pnpm monorepo: Next.js web app, NestJS API, Expo mobile app, an edge connector for biometric terminals, and a virtual gate controller.",
      "Containerised behind Nginx with Prometheus, Grafana, Alertmanager and an ops runbook; CI tests against real Postgres, Redis and Mosquitto, and tagged releases push images with SBOMs to GHCR.",
    ],
    featured: true,
  },
  {
    id: "aegis",
    name: "Aegis",
    year: "2026",
    tagline: "AI SRE incident-response copilot",
    href: "https://github.com/underratedgitter/Aegis",
    stack: ["Python", "FastAPI", "Prometheus", "Loki", "Grafana", "Kubernetes"],
    description:
      "Turns Prometheus and Loki signals into one incident per root cause, investigates it against metrics, logs and runbooks, and proposes a bounded fix that runs only after a named person approves it.",
    problem:
      "On-call engineers get a page per symptom and spend the first minutes joining metrics, logs and runbooks by hand, and automation that fixes things on its own is hard to trust.",
    built:
      "The detector, the correlation into one incident per root cause, the deterministic and optional AI investigators, the approval-gated fixer with idempotency keys, the verification loop, and the multi-arch release and Kubernetes smoke-test pipeline.",
    how: [
      "Detect: thresholds that must hold for several cycles, a rolling z-score per signal, and an SLO burn-rate alert.",
      "Correlate: checkout errors caused by a failing inventory service become one dependency incident, not two.",
      "Investigate: a deterministic investigator cites metrics, logs and runbooks without any AI key; an OpenAI key adds a tool-calling one on top.",
      "Fix: a named approver and a second call run one allowlisted action, exactly once, under an idempotency key.",
      "Verify: Aegis re-reads the signal that fired; if it does not recover, the incident escalates to critical.",
    ],
    details: [
      "Missing telemetry opens its own incident instead of reading as healthy.",
      "Multi-arch images released to GHCR (v2.2.0); CI runs CodeQL and a Kubernetes smoke test on kind.",
    ],
    featured: true,
  },
  {
    id: "mailroom",
    name: "Mailroom",
    year: "2026",
    tagline: "Self-hosted newsletters",
    href: "https://github.com/underratedgitter/Mailroom-",
    stack: ["Node.js", "Docker", "GHCR", "SMTP"],
    description:
      "Sends a newsletter from your own mailbox over your own SMTP, with templates, real previews, scheduling and resumable sends. No tracking pixels and no rewritten links.",
    problem:
      "Newsletter services ask for a subscription, track opens and rewrite your links, while a plain SMTP script has no previews, no pacing and no way to resume a half-finished send.",
    built:
      "The sender end to end: mailbox setup with a connection test, templates and per-recipient previews, CSV import, suppression, delivery caps, resumable sends, and a non-root Docker image on GHCR.",
    how: [
      "Connect: enter your mailbox and SMTP details; Mailroom tests the connection before saving them.",
      "Compose: pick an HTML template, add recipients from a CSV or a pasted list, and preview each personalised message.",
      "Send: suppressed addresses are filtered out, and hourly, per-domain and daily caps pace delivery.",
      "Resume: every outcome is recorded in sent.jsonl, so an interrupted send picks up where it stopped.",
    ],
    details: [
      "v2.1.0 ships a non-root Docker image on GHCR; the container needs a scrypt-hashed password and TLS unless TLS ends at a reverse proxy.",
    ],
    featured: true,
  },
  {
    id: "terraform",
    name: "Terraform AWS ECS Platform",
    year: "2026",
    tagline: "The infrastructure under the pipeline",
    href: "https://github.com/underratedgitter/terraform-aws-ecs-platform",
    stack: ["Terraform", "AWS ECS", "ALB", "VPC", "IAM", "GitHub OIDC"],
    description:
      "Provisions a VPC, ECS on EC2 and an ALB across two availability zones from three modules, with ECR scan-on-push, CloudWatch alarms, and S3 state locked in DynamoDB.",
    how: [
      "Bootstrap once: an S3 state bucket, a DynamoDB lock table, and an IAM role GitHub Actions assumes through OIDC.",
      "Network: a VPC with public and private subnets in two zones; the NAT gateway is off by default because it would cost more than everything else combined.",
      "Compute: t3.micro ECS hosts in an auto-scaling group, IMDSv2 only, reachable only from the load balancer's security group.",
      "Operate: logs kept 14 days in CloudWatch, with alarms on unhealthy targets and a 5xx rate above 5%.",
      "CI: fmt, validate, tflint and a Trivy scan on every change, and a plan of the dev environment on every pull request.",
    ],
    details: ["No SSH anywhere: no key pair and no port 22; hosts are reached through SSM."],
    featured: false,
  },
  {
    id: "drift",
    name: "Drift",
    year: "2026",
    tagline: "Encrypted Mac-to-Mac file transfer",
    href: "https://github.com/underratedgitter/drift",
    stack: ["Rust", "Tauri", "React", "TypeScript"],
    description:
      "Sends files and folders directly between your Macs over your own network: encrypted, verified on arrival and resumable. No account and no cloud.",
    how: [
      "Discover: Macs find each other over mDNS, and treat what they hear only as a hint.",
      "Pair: both screens show a six-digit code derived from both certificates, so a middleman's certificate fails the check.",
      "Transfer: every connection is TLS pinned to the peer's fingerprint, and data moves in 16 MiB windows whose offsets persist, so transfers resume.",
      "Verify: each file is checked against its BLAKE3 digest before it appears in Downloads › Drift.",
    ],
    details: ["A universal macOS app (v0.3.0): Tauri 2 around a Rust engine; browser tests drive two real engines end to end."],
    featured: false,
  },
  {
    id: "rag",
    name: "RAG Teaching Assistant",
    year: "2026",
    tagline: "Ask your lecture videos",
    href: "https://github.com/underratedgitter/RAG-teaching-assistant",
    stack: ["Python", "faster-whisper", "Ollama", "NumPy", "Tkinter"],
    description:
      "Drop lecture videos in, ask a question, and get an answer grounded in what was said, with the timestamp where it was said. Runs entirely offline: no API key, nothing leaves the laptop.",
    how: [
      "Extract: ffmpeg pulls the audio in parallel and skips anything already converted.",
      "Transcribe: faster-whisper keeps each segment's timestamps, at 18–27× realtime on a plain CPU, and uses CUDA when it is there.",
      "Chunk and embed: segments merge into ~150-word chunks with a 30-word overlap, embedded with nomic-embed-text and cached per file.",
      "Answer: the 8 closest chunks above 0.3 cosine similarity go to qwen2.5:1.5b, and the answer cites each lecture and M:SS range it used.",
    ],
    details: [],
    featured: false,
  },
  {
    id: "meridian",
    name: "Meridian Chronometer",
    year: "2026",
    tagline: "Astronomical clock in the browser",
    href: "https://github.com/underratedgitter/Meridian-Chronometer",
    demo: "https://underratedgitter.github.io/Meridian-Chronometer/",
    stack: ["JavaScript", "Canvas 2D", "Web Audio"],
    description: "An astronomical clock and sun and moon tracker that runs in the browser with no dependencies.",
    how: [
      "Computes Julian date, sidereal time, solar position and lunar phase from IAU and Meeus formulas, then draws the dial, twilight map and moon on Canvas 2D.",
    ],
    details: [],
    featured: false,
  },
  {
    id: "event-horizon",
    name: "Event Horizon",
    year: "2026",
    tagline: "Gravity and flight simulator",
    href: "https://github.com/underratedgitter/Event-Horizon",
    demo: "https://underratedgitter.github.io/Event-Horizon/",
    stack: ["JavaScript", "Canvas 2D", "Web Audio"],
    description: "A browser astrophysics lab: an N-body gravity simulator and a flight simulator, with no dependencies.",
    how: [
      "Steps every body with a symplectic velocity Verlet integrator plus relativistic precession, and renders orbits, accretion disks and a curved spacetime grid on Canvas 2D.",
    ],
    details: [],
    featured: false,
  },
  {
    id: "text-to-audio",
    name: "Text-to-Audio Generator",
    year: "2026",
    tagline: "Text to MP3 voiceovers",
    href: "https://github.com/underratedgitter/text-to-audio-generator",
    stack: ["Python", "edge-tts", "gTTS", "Tkinter"],
    description: "Turns text into an MP3 voiceover from a CLI or a small desktop window, using free TTS engines.",
    how: [
      "Sends text from the CLI or a Tkinter window to edge-tts, or to gTTS when edge-tts is not installed, and saves the MP3 with a JSON record of what was generated.",
    ],
    details: [],
    featured: false,
  },
];

export const skillGroups = [
  {
    title: "Cloud & IaC",
    items: ["AWS (EC2, ECS, ALB, ECR, S3, IAM, VPC, CloudWatch)", "GCP", "Vercel", "Terraform", "GitHub OIDC"],
  },
  {
    title: "Containers & CI/CD",
    items: ["Docker", "Kubernetes (Helm, Kustomize, kind)", "GitHub Actions", "GHCR", "Trivy", "CodeQL"],
  },
  {
    title: "Observability & SRE",
    items: ["Prometheus", "Grafana", "Loki", "SLOs", "runbooks", "postmortems", "MTTR", "chaos testing"],
  },
  {
    title: "Identity & Access Management",
    items: ["Identity & Access Management", "SSO", "Okta"],
  },
  {
    title: "Security",
    items: ["CSP", "HMAC signing", "AES-256 encryption", "least-privilege IAM", "secrets management", "image scanning"],
  },
  {
    title: "Linux & Networking",
    items: ["Ubuntu", "systemd", "Nginx (reverse proxy, TLS)", "TCP/IP", "DNS", "HTTP/S", "CIDR", "firewalls"],
  },
  {
    title: "Languages",
    items: ["Python", "Bash", "TypeScript/Node.js", "Rust", "SQL", "C++"],
  },
  {
    title: "Data",
    items: ["PostgreSQL", "Redis", "MySQL", "MongoDB"],
  },
];

export const certifications = [
  { name: "AWS Cloud Foundations", org: "Amazon Web Services" },
  { name: "Open Source Contributor — GetBindu/Bindu", org: "GetBindu" },
];

export const education = {
  degree: "Bachelor of Technology, Computer Science & Engineering",
  school: "P.P. Savani University, Surat, India",
  range: "Jul 2023 — Jun 2027",
};
