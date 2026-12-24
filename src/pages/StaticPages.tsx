import type { ReactNode } from "react";
import { actionsUrl, repoStats } from "../data/repo-stats";
import { describeStats } from "../data/repo-stats-format";
import { certifications, education, experience, profile, projects, siteOrigin, skillGroups, type Project } from "../data/content";

type Meta = { path: string; description: string; image: string } | { noindex: true };

// The fonts static-pages.css loads: both are used above the fold on every static page.
const FONTS = ["/fonts/google/instrument-serif-normal-400-latin.woff2", "/fonts/google/geist-normal-300-600-latin.woff2"];

// `skipTo` is the id of the first content after the page's navigation.
function Page({ title, meta, ogType = "profile", skipTo, children }: { title: string; meta: Meta; ogType?: string; skipTo?: string; children: ReactNode }) {
  const fullTitle = `${title} — Suraj Patel`;
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="dark" />
        <meta name="theme-color" content="#000000" />
        <title>{fullTitle}</title>
        {"noindex" in meta ? (
          <meta name="robots" content="noindex" />
        ) : (
          <>
            <meta name="description" content={meta.description} />
            <link rel="canonical" href={`${siteOrigin}${meta.path}`} />
            <meta property="og:type" content={ogType} />
            <meta property="og:locale" content="en_IN" />
            <meta property="og:site_name" content="Suraj Patel" />
            <meta property="og:url" content={`${siteOrigin}${meta.path}`} />
            <meta property="og:title" content={fullTitle} />
            <meta property="og:description" content={meta.description} />
            <meta property="og:image" content={`${siteOrigin}${meta.image}`} />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
            <meta property="og:image:type" content="image/png" />
            <meta property="og:image:alt" content={`${fullTitle}`} />
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={fullTitle} />
            <meta name="twitter:description" content={meta.description} />
            <meta name="twitter:image" content={`${siteOrigin}${meta.image}`} />
          </>
        )}
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        {FONTS.map((href) => <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="anonymous" />)}
        <link rel="stylesheet" href="/static-pages.css" />
      </head>
      <body>
        {skipTo && <a className="skip-link" href={`#${skipTo}`}>Skip to content</a>}
        {children}
      </body>
    </html>
  );
}

const RESUME_DESCRIPTION =
  "Résumé of Suraj Patel, IAM Intern at North Star Identity: experience, selected projects, skills, education and certifications.";

export function ResumePage() {
  // The PDF is printed from <main>, so the skip link uses an id that was already there: the first section's heading.
  return (
    <Page title="Résumé" meta={{ path: "/resume/", description: RESUME_DESCRIPTION, image: "/og/resume.png" }} skipTo="summary">
      <main className="sheet">
        <nav className="topnav" aria-label="Page navigation">
          <a href="/">Portfolio</a>
          <a href={profile.resume}>Download PDF</a>
        </nav>
        <header className="intro">
          <p className="eyebrow">IAM · DevOps · Cloud</p>
          <h1>Suraj Patel</h1>
          <p>{profile.location}</p>
          <div className="contact-links">
            <a href={profile.github}>GitHub</a>
            <a href={profile.linkedin}>LinkedIn</a>
          </div>
        </header>

        <section aria-labelledby="summary">
          <h2 id="summary">Profile</h2>
          {profile.bio.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </section>
        <section aria-labelledby="experience">
          <h2 id="experience">Experience</h2>
          {experience.map((entry) => (
            <article key={entry.id}>
              <h3>{entry.role}</h3>
              <p className="meta">{entry.org} · {entry.location} · {entry.range}</p>
              <p>{entry.description}</p>
              {entry.highlights.length > 0 && (
                <ul>
                  {entry.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}
                </ul>
              )}
            </article>
          ))}
        </section>
        <section aria-labelledby="projects">
          <h2 id="projects">Selected projects</h2>
          {projects.filter((project) => project.featured).map((project) => (
            <article key={project.id}>
              <h3><a href={project.href}>{project.name}</a></h3>
              <p className="meta">{project.tagline} · {project.stack.join(" · ")}</p>
              <p>{project.description}</p>
              {project.details.map((detail) => <p key={detail}>{detail}</p>)}
            </article>
          ))}
        </section>
        <section aria-labelledby="skills">
          <h2 id="skills">Skills</h2>
          <dl className="skills">
            {skillGroups.map((group) => (
              <div key={group.title}><dt>{group.title}</dt><dd>{group.items.join(", ")}</dd></div>
            ))}
          </dl>
        </section>
        <section aria-labelledby="education">
          <h2 id="education">Education</h2>
          <h3>{education.degree}</h3>
          <p>{education.school} · {education.range}</p>
        </section>
        <section aria-labelledby="certifications">
          <h2 id="certifications">Certifications &amp; contributions</h2>
          <ul>{certifications.map((item) => <li key={item.name}>{item.name} — {item.org}</li>)}</ul>
        </section>
      </main>
    </Page>
  );
}

const featured = projects.filter((project) => project.featured);

export function CaseStudyPage({ project }: { project: Project }) {
  // The first and last case studies link to each other, so every page leads on to another one.
  const position = featured.findIndex(({ id }) => id === project.id);
  const previous = featured.at(position - 1) ?? project;
  const next = featured[(position + 1) % featured.length];
  return (
    <Page
      title={`${project.name}: ${project.tagline}`}
      meta={{ path: `/work/${project.id}/`, description: project.description, image: `/og/${project.id}.png` }}
      ogType="article"
      skipTo="content"
    >
      <main className="sheet">
        <nav className="topnav" aria-label="Page navigation">
          <a href="/#work">Portfolio</a>
          <a href="/resume/">Résumé</a>
        </nav>
        <header className="intro" id="content">
          <p className="eyebrow">Case study · {project.year}</p>
          <h1>{project.name}</h1>
          <p>{project.tagline}</p>
          <div className="contact-links">
            <a href={project.href}>Code</a>
            {project.demo && <a href={project.demo}>Live demo</a>}
          </div>
          {describeStats(repoStats[project.id]) && (
            <p className="meta"><a href={actionsUrl(repoStats[project.id])}>{describeStats(repoStats[project.id])}</a></p>
          )}
        </header>
        <section aria-labelledby="overview">
          <h2 id="overview">Overview</h2>
          <p>{project.description}</p>
        </section>
        {project.problem && (
          <section aria-labelledby="problem">
            <h2 id="problem">Problem</h2>
            <p>{project.problem}</p>
          </section>
        )}
        {project.built && (
          <section aria-labelledby="built">
            <h2 id="built">What I built</h2>
            <p>{project.built}</p>
          </section>
        )}
        <section aria-labelledby="how">
          <h2 id="how">How it works</h2>
          <ol>{project.how.map((step) => <li key={step}>{step}</li>)}</ol>
          {project.details.map((detail) => <p key={detail}>{detail}</p>)}
        </section>
        <section aria-labelledby="stack">
          <h2 id="stack">Stack</h2>
          <p>{project.stack.join(" · ")}</p>
        </section>
        <section className="next-steps" aria-labelledby="next-steps">
          <h2 id="next-steps">Next steps</h2>
          <div className="actions">
            <a href="/#contact">Contact me</a>
            <a href="/resume/">Read my résumé</a>
          </div>
          <nav className="pager" aria-label="Case studies">
            <a href={`/work/${previous.id}/`} rel="prev">
              <span className="eyebrow">Previous case study</span>
              <span className="name">{previous.name}</span>
              <span className="meta">{previous.tagline}</span>
            </a>
            <a href={`/work/${next.id}/`} rel="next">
              <span className="eyebrow">Next case study</span>
              <span className="name">{next.name}</span>
              <span className="meta">{next.tagline}</span>
            </a>
          </nav>
        </section>
      </main>
    </Page>
  );
}

export function NotFoundPage() {
  return (
    <Page title="Page not found" meta={{ noindex: true }}>
      <main className="not-found">
        <p className="eyebrow">Suraj Patel · Portfolio</p>
        <p className="code" aria-hidden="true">404</p>
        <h1>Page not found</h1>
        <p>The page you are looking for is unavailable or may have moved.</p>
        <a className="home-link" href="/">Return to the portfolio</a>
      </main>
    </Page>
  );
}
