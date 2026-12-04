import { experience } from "../data/content";
import { LabelCell } from "./LabelCell";
import { Reveal } from "./Reveal";
import { Rule } from "./Rule";

export function Experience() {
  return (
    <section>
      <LabelCell id="experience" align="indent" note="2023 to now" title="Experience" />
      {experience.map((item) => (
        <Reveal
          key={item.id}
          className="relative grid gap-x-6 gap-y-4 px-4 pb-8 pt-5 sm:px-6 md:grid-cols-[13rem_1fr_1.25fr]"
        >
          <Rule />
          <div className="flex items-center gap-2 self-start md:pt-3">
            {item.status === "current" && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
            <p className="label text-white/70">{item.range}</p>
          </div>
          <div>
            <h3 className="display text-[2.1rem] leading-[0.98] sm:text-[2.5rem]">{item.role}</h3>
            <p className="label mt-3 text-white/50">
              {item.org}, {item.location}
            </p>
          </div>
          <div className="max-w-[60ch] text-[15px] leading-[1.55]">
            <p className="text-white/85">{item.description}</p>
            {item.highlights.length > 0 && (
              <ul className="mt-4 list-disc space-y-2.5 pl-4 text-white/70 marker:text-white/35">
                {item.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            )}
          </div>
        </Reveal>
      ))}
    </section>
  );
}
