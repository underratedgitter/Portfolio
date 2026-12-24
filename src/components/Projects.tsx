import { useState } from "react";
import { projects, type Project } from "../data/content";
import { actionsUrl, repoStats } from "../data/repo-stats";
import { describeStats } from "../data/repo-stats-format";
import { useHydrated } from "../useHydrated";
import { LabelCell } from "./LabelCell";
import { ProjectPlate } from "./ProjectPlate";
import { Reveal } from "./Reveal";
import { Rule } from "./Rule";

// Plate share of the row and how far the copy drops, per row; cycles if there are more projects.
const ROW_SHAPES = [
  { cols: "md:grid-cols-[1.9fr_1fr]", drop: "" },
  { cols: "md:grid-cols-[1fr_1.3fr]", drop: "md:pt-28" },
  { cols: "md:grid-cols-[1.15fr_1fr]", drop: "md:pt-12" },
  { cols: "md:grid-cols-[1fr_2.1fr]", drop: "md:pt-40" },
];

function WorkRow({ project, index, flip }: { project: Project; index: number; flip: boolean }) {
  const [open, setOpen] = useState(false);
  const hydrated = useHydrated();
  // Pointing at or focusing a step previews it on the plate; clicking keeps it there.
  const [previewed, setPreviewed] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const activeStep = open ? (previewed ?? pinned) : null;
  const shape = ROW_SHAPES[index % ROW_SHAPES.length];

  return (
    <article className={`group relative grid ${shape.cols}`}>
      <Rule />
      <a
        href={project.href}
        target="_blank"
        rel="noreferrer"
        // Same destination as the heading link, so keep it out of the tab order and away from screen readers.
        tabIndex={-1}
        aria-hidden
        // With the steps open, the plate stays in view on phones too, so the step being read and its drawing are both on screen.
        className={`relative block bg-black p-4 sm:p-6 ${open ? "max-md:portrait:sticky max-md:portrait:top-[69px] max-md:portrait:z-20" : ""} ${flip ? "md:order-2" : ""}`}
      >
        <Rule className="md:hidden" />
        <Rule side={flip ? "left" : "right"} className="hidden md:block" />
        <div className="overflow-hidden transition-transform duration-700 md:sticky md:top-20 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02]">
          <ProjectPlate id={project.id} title={project.name} activeStep={activeStep} />
        </div>
      </a>

      <div
        // Scroll margins keep whatever has keyboard focus, outline included, clear of the sticky header and, while the
        // plate is sticky too, of the plate: three quarters of the screen width, plus at most 81px with the header.
        className={`flex flex-col px-4 pb-6 pt-4 sm:px-6 [&_:is(a,button)]:scroll-mt-20 [&_:is(a,button)]:scroll-mb-3 ${open ? "max-md:portrait:[&_:is(a,button)]:scroll-mt-[calc(75vw+5.5rem)]" : ""} ${shape.drop} ${flip ? "md:order-1" : ""}`}
      >
        <span className="label text-white/50">{project.year}</span>

        <h3 className="display mt-10 text-[2.9rem] sm:text-[3.6rem]">
          <a href={project.href} target="_blank" rel="noreferrer">
            {project.name}
            <span aria-hidden className="ml-3 inline-block font-sans text-[0.5em] font-light transition-transform duration-300 group-hover:translate-x-2">
              ↗
            </span>
          </a>
        </h3>
        <p className="display mt-3 text-[1.5rem] italic leading-[1.05] text-white/70">{project.tagline}</p>
        <div className="mt-4 flex gap-5">
          <a href={`/work/${project.id}/`} className="label border-b border-white/40 pb-1 transition-colors hover:border-white">
            Case study →
          </a>
          <a href={project.href} target="_blank" rel="noreferrer" className="label border-b border-white/40 pb-1 transition-colors hover:border-white">
            Code ↗
          </a>
          {project.demo && (
            <a href={project.demo} target="_blank" rel="noreferrer" className="label border-b border-white/40 pb-1 transition-colors hover:border-white">
              Live demo ↗
            </a>
          )}
        </div>

        {describeStats(repoStats[project.id]) && (
          <p className="label mt-4 text-white/55">
            <a href={actionsUrl(repoStats[project.id])} target="_blank" rel="noreferrer" className="border-b border-white/30 hover:border-white">
              {describeStats(repoStats[project.id])}
            </a>
          </p>
        )}

        <p className="mt-8 max-w-[54ch] text-[15px] leading-[1.55] text-white/85">{project.description}</p>
        <dl className="mt-5 max-w-[54ch] space-y-4 text-[15px] leading-[1.55] text-white/70">
          {project.problem && (
            <div>
              <dt className="label text-white/60">Problem</dt>
              <dd className="mt-1">{project.problem}</dd>
            </div>
          )}
          {project.built && (
            <div>
              <dt className="label text-white/60">What I built</dt>
              <dd className="mt-1">{project.built}</dd>
            </div>
          )}
        </dl>

        {/* Before the steps, so Tab goes from here into them; `order-1` shows it, and the stack list, below them. */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={`${project.id}-how`}
          className="label order-1 mt-5 self-start border-b border-white/40 pb-1 transition-colors hover:border-white"
        >
          {open ? "− Hide steps" : "+ How it works"}
        </button>

        {/* Always in the DOM so aria-controls has a real target; `hidden` only hides it. */}
        <div
          id={`${project.id}-how`}
          className={`mt-5 max-w-[54ch] border-l border-white/40 pl-4 text-[15px] leading-[1.55] text-white/70${open ? "" : " hidden"}`}
        >
          <ol>
            {project.how.map((step, i) => {
              const tone = activeStep === i ? "text-white" : "";
              const content = (
                <>
                  <span className={`label pt-[3px] ${tone || "text-white/60"}`}>{String(i + 1).padStart(2, "0")}</span>
                  <span>{step}</span>
                </>
              );
              const row = "grid w-full grid-cols-[2.25rem_1fr] py-1.5";

              return (
                <li key={step}>
                  {hydrated ? (
                    <button
                      type="button"
                      aria-pressed={pinned === i}
                      onClick={() => setPinned(pinned === i ? null : i)}
                      // Taps also fire pointer and focus events; ignoring them there lets a second tap clear the step.
                      onPointerEnter={(event) => event.pointerType === "mouse" && setPreviewed(i)}
                      onPointerLeave={() => setPreviewed(null)}
                      onFocus={(event) => event.currentTarget.matches(":focus-visible") && setPreviewed(i)}
                      onBlur={() => setPreviewed(null)}
                      className={`${row} cursor-pointer select-text text-left transition-colors duration-300 ${tone}`}
                    >
                      {content}
                    </button>
                  ) : (
                    <div className={row}>{content}</div>
                  )}
                </li>
              );
            })}
          </ol>
          {project.details.length > 0 && (
            <ul className="mt-4 space-y-3 border-t border-white/20 pt-4">
              {project.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>

        <ul className="order-1 mt-auto flex flex-wrap gap-x-4 gap-y-1.5 pt-10">
          {project.stack.map((tech) => (
            <li key={tech} className="label text-white/55">
              {tech}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

export function Projects() {
  const featured = projects.filter((p) => p.featured);
  const more = projects.filter((p) => !p.featured);

  return (
    <section>
      <LabelCell id="work" align="end" note={`${featured.length} featured, ${more.length} smaller builds`} title="Selected work" />

      {featured.map((project, i) => (
        <Reveal key={project.id}>
          <WorkRow project={project} index={i} flip={i % 2 === 1} />
        </Reveal>
      ))}

      {more.length > 0 && (
        <>
          <div className="label relative px-4 py-3 text-white/50 sm:px-6">
            Also built
            <Rule />
          </div>
          {more.map((project) => (
            <article
              key={project.id}
              className="relative grid grid-cols-[3.5rem_1fr] items-baseline gap-x-4 px-4 py-5 sm:grid-cols-[5rem_1fr_1.4fr_11rem] sm:px-6"
            >
              <Rule />
              <span className="label opacity-60">{project.year}</span>
              <h3 className="display text-[2rem] leading-none">
                <a href={project.href} target="_blank" rel="noreferrer" className="hover:underline hover:decoration-1 hover:underline-offset-4">
                  {project.name}
                </a>
              </h3>
              <div className="col-start-2 mt-2 sm:col-start-3 sm:mt-0">
                <p className="text-[15px] text-white/70">{project.tagline}</p>
                <p className="mt-2 max-w-[60ch] text-[14px] leading-[1.55] text-white/55">{project.description}</p>
              </div>
              <div className="col-start-2 mt-3 flex gap-5 sm:col-start-4 sm:mt-0 sm:justify-end">
                <a href={project.href} target="_blank" rel="noreferrer" className="label border-b border-white/40 pb-1 transition-colors hover:border-white">
                  Code ↗
                </a>
                {project.demo && (
                  <a href={project.demo} target="_blank" rel="noreferrer" className="label border-b border-white/40 pb-1 transition-colors hover:border-white">
                    Live demo ↗
                  </a>
                )}
              </div>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
