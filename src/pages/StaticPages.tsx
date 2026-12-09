import type { ReactNode } from "react";
import { certifications, education, experience, profile, projects, siteOrigin, skillGroups } from "../data/content";

type Meta = { path: string; description: string } | { noindex: true };

function Page({ title, meta, children }: { title: string; meta: Meta; children: ReactNode }) {
  const fullTitle = `${title} — Suraj Patel`;
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="dark light" />
        <title>{fullTitle}</title>
        {"noindex" in meta ? (
          <meta name="robots" content="noindex" />
        ) : (
          <>
            <meta name="description" content={meta.description} />
            <link rel="canonical" href={`${siteOrigin}${meta.path}`} />
            <meta property="og:type" content="profile" />
            <meta property="og:site_name" content="Suraj Patel" />
            <meta property="og:url" content={`${siteOrigin}${meta.path}`} />
            <meta property="og:title" content={fullTitle} />
            <meta property="og:description" content={meta.description} />
            <meta property="og:image" content={`${siteOrigin}/og-image.png`} />
          </>
        )}
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="stylesheet" href="/static-pages.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}

const RESUME_DESCRIPTION =
  "Résumé of Suraj Patel, a DevOps, Cloud and Site Reliability Engineer: experience, selected projects, skills, education and certifications.";

export function ResumePage() {
  return (
    <Page title="Résumé" meta={{ path: "/resume/", description: RESUME_DESCRIPTION }}>
      <main className="sheet">
        <nav className="topnav" aria-label="Page navigation">
          <a href="/">Portfolio</a>
          <a href={profile.resume}>Download PDF</a>
        </nav>
        <header className="intro">
          <p className="eyebrow">DevOps · Cloud · SRE</p>
          <h1>Suraj Patel</h1>
          <p>{profile.location}</p>
          <div className="contact-links">
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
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
