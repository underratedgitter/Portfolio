import type { ReactNode } from "react";
import { CropMarks } from "./CropMarks";
import { Reveal } from "./Reveal";
import { Rule } from "./Rule";
import { Scramble } from "./Scramble";

type Align = "start" | "indent" | "end";

// Sections don't all hang their heading off the same edge; the shift is only applied once there's room for it.
const ALIGN: Record<Align, string> = {
  start: "",
  indent: "md:pl-[33.333%]",
  end: "md:text-right",
};

export function LabelCell({ title, note, id, align = "start" }: { title: ReactNode; note?: string; id?: string; align?: Align }) {
  return (
    <div id={id} className="relative scroll-mt-14 px-4 pb-5 pt-4 sm:px-6 sm:pb-6">
      {note && (
        <p className="label text-right text-white/50">
          <Scramble text={note} delay={120} />
        </p>
      )}
      <Reveal>
        <h2 className={`display text-[3.2rem] sm:text-[5.25rem] ${note ? "mt-8 sm:mt-12" : "mt-12 sm:mt-16"} ${ALIGN[align]}`}>{title}</h2>
      </Reveal>
      <Rule />
      <CropMarks />
    </div>
  );
}
