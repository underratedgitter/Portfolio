import { certifications, education, profile } from "../data/content";
import { LabelCell } from "./LabelCell";
import { Reveal } from "./Reveal";
import { Rule } from "./Rule";

export function About() {
  return (
    <section>
      <LabelCell id="about" align="end" title="About" />
      <div className="relative grid lg:grid-cols-12">
        <Rule />
        <Reveal className="relative px-4 pb-10 pt-5 sm:px-6 lg:col-span-5">
          <Rule className="lg:hidden" />
          <Rule side="right" className="hidden lg:block" />
          <p className="display text-[2.6rem] leading-[0.98] sm:text-[3.2rem]">
            Reliable by default, from pipeline to production.
          </p>
        </Reveal>

        <Reveal className="relative px-4 pb-10 pt-5 sm:px-6 lg:col-span-4">
          <Rule className="lg:hidden" />
          <Rule side="right" className="hidden lg:block" />
          <div className="space-y-4 text-[15px] leading-[1.6] text-white/85">
            {profile.bio.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </Reveal>

        <Reveal className="flex flex-col gap-8 px-4 pb-10 pt-5 sm:px-6 lg:col-span-3">
          <a href={profile.resume} target="_blank" rel="noreferrer" className="group">
            <p className="label text-white/50">Résumé</p>
            <p className="display mt-3 text-[2.2rem] leading-none">
              Download <span aria-hidden className="inline-block transition-transform duration-300 group-hover:translate-x-1">↗</span>
            </p>
          </a>
          {/* The negative margins keep the spacing between lines while the link itself grows to 44px. */}
          <a
            href="/resume/"
            className="label inline-flex min-w-11 items-center underline underline-offset-4 max-md:-my-3.5 max-md:min-h-11 pointer-coarse:-my-3.5 pointer-coarse:min-h-11"
          >
            Read HTML résumé
          </a>
          <div>
            <p className="label text-white/50">Education</p>
            <p className="mt-3 text-[15px] leading-snug">{education.degree}</p>
            <p className="label mt-2 text-white/50">
              {education.school.split(",")[0]}, {education.range}
            </p>
          </div>
          <div>
            <p className="label text-white/50">Certifications</p>
            <ul className="mt-3 space-y-2.5">
              {certifications.map((cert) => (
                <li key={cert.name} className="text-[14px] leading-snug">
                  {cert.name}
                  <span className="label ml-2 text-white/55">{cert.org}</span>
                </li>
              ))}
            </ul>
            <a
              href={profile.linkedinCertifications}
              target="_blank"
              rel="noreferrer"
              className="group label mt-5 inline-flex min-w-11 items-end gap-2 border-b border-white/40 pb-1 transition-colors duration-200 hover:border-white max-md:mt-0 max-md:min-h-11 pointer-coarse:mt-0 pointer-coarse:min-h-11"
            >
              View credentials on LinkedIn
              <span aria-hidden className="inline-block transition-transform duration-300 group-hover:translate-x-1">↗</span>
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
