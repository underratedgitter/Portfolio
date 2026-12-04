export const profile = {
  email: "sp9023156004@gmail.com",
  github: "https://github.com/underratedgitter",
  linkedin: "https://www.linkedin.com/in/thepatelsuraj",
  linkedinCertifications: "https://www.linkedin.com/in/thepatelsuraj/details/certifications/",
  leetcode: "https://leetcode.com/u/sp9023156004",
  // Replace public/Suraj_Patel_Resume.pdf to update the résumé; every link on the site points here.
  resume: "/Suraj_Patel_Resume.pdf",
  location: "Bharuch / Surat, India",
  bio: [
    "Final-year B.Tech CSE student (2027) and DevOps/SRE intern who owns two production systems end to end: self-managed infrastructure, CI/CD with automatic rollback, security hardening, and encrypted backup and recovery.",
    "Hands-on with Docker, Kubernetes, Terraform on AWS, GitHub Actions, and Prometheus/Grafana/Loki observability, with incident-response practice through chaos testing, runbooks, and MTTR tracking.",
    "Comfortable across the full incident lifecycle: detect, triage, mitigate, resolve, postmortem.",
  ],
};

export const experience = [
  {
    id: "dtech",
    range: "Aug 2026 — present",
    role: "Software & Solutions Architect Intern",
    org: "D-Tech Solution Integrators",
    location: "Bharuch, India",
    status: "current",
    description:
      "Platform owner for two production systems, dtechindia.com and bccibharuch.in (the BCCI membership portal), across infrastructure, delivery, security, and data protection. Re-platformed D-Tech from Vercel serverless to a containerised Node.js service behind Nginx on a self-managed Ubuntu VPS, running as a non-root, read-only container. Built GitHub Actions CI/CD with test and CSP gates, container smoke tests, and digest-pinned images; health-checked rollouts auto-roll back on failure, deployed with a least-privilege deploy key. Implemented nightly AES-256 encrypted off-site backups with scripted restore. Enforced a security baseline: hash-based CSP, HttpOnly/SameSite=Strict sessions, rate limiting, file-signature validation, and HMAC-signed expiring URLs. Architected BCCI for portability (Vercel or Docker, Redis or Postgres) with 675+ automated tests gating CI, shipping the full membership lifecycle: OTP auth, document intake, approval workflow, QR credentials, renewals, and event ticketing.",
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

export const projects = [
  {
    id: "aegis",
    name: "Aegis",
    year: "2026",
    tagline: "AI SRE incident-response copilot",
    href: "https://github.com/underratedgitter/Aegis",
    stack: ["Python", "FastAPI", "Prometheus", "Loki", "Grafana", "Kubernetes"],
    description:
      "Correlates Prometheus/Loki signals into one incident per root cause (thresholds, z-scores, SLO burn rate), checks logs and runbooks, and runs allowlisted fixes exactly once after human approval.",
    details: [
      "Multi-arch images released to GHCR (v2.2.0); CI runs CodeQL and smoke-tests Kustomize overlays on kind.",
    ],
    featured: true,
  },
  {
    id: "societyos",
    name: "SocietyOS",
    year: "2026",
    tagline: "Gate access platform",
    href: "https://github.com/underratedgitter/SocietyOS",
    stack: ["Next.js", "NestJS", "PostgreSQL", "Redis", "MQTT", "Docker", "Nginx"],
    description:
      "Multi-tenant visitor access (web, mobile, kiosk, biometric terminals) with hashed PIN/QR passes, atomic redemption, and HMAC-signed, nonce-bound MQTT gate commands.",
    details: [
      "Containerised the stack behind Nginx with Prometheus, Grafana, Alertmanager, and an ops runbook; CI tests against real Postgres, Redis, and Mosquitto, and tagged releases push images with SBOMs to GHCR.",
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
      "Provisioned VPC, ECS on EC2, and an ALB across 2 AZs from 3 modules, with ECR scan-on-push, CloudWatch alarms, and S3 + DynamoDB-locked state, sized for the AWS free tier.",
    details: [
      "CI runs fmt, validate, tflint, and Trivy and plans every PR through GitHub OIDC (no long-lived keys); enforced IMDSv2, scoped IAM, and SSM-only access (no SSH).",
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
      "Newsletters over your own SMTP with resumable sends and no tracking; non-root Docker image on GHCR.",
    details: [],
    featured: false,
  },
  {
    id: "drift",
    name: "Drift",
    year: "2026",
    tagline: "Encrypted Mac-to-Mac file transfer",
    href: "https://github.com/underratedgitter/Drift",
    stack: ["Rust", "Tauri", "React", "TypeScript"],
    description:
      "P2P transfers over TLS with resume and BLAKE3 verification; macOS CI builds a universal DMG release.",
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
