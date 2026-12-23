import { profile, projects, sections } from "./content.ts";

export type Command = {
  id: string;
  /** What it does, shown in the narrow left column. */
  verb: string;
  label: string;
  /** Where it goes; the one command without a link copies the email address. */
  href?: string;
  target?: "new-tab" | "download";
};

const featured = projects.filter((project) => project.featured);

export const commands: Command[] = [
  ...sections.map(({ label, href }) => ({ id: href.slice(1), verb: "Go to", label, href })),
  ...featured.map(({ id, name }) => ({ id: `${id}-case-study`, verb: "Case study", label: name, href: `/work/${id}/` })),
  ...featured.map(({ id, name, href }): Command => ({ id: `${id}-code`, verb: "Code", label: name, href, target: "new-tab" })),
  { id: "github", verb: "Open", label: "GitHub", href: profile.github, target: "new-tab" },
  { id: "resume", verb: "Download", label: "Résumé", href: profile.resume, target: "download" },
  { id: "email", verb: "Copy", label: "Email" },
];

// Case- and accent-insensitive, so "resume" finds "Résumé".
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Commands whose verb and label contain every word of the query, in any order. */
export function searchCommands(query: string): Command[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return commands.filter(({ verb, label }) => {
    const text = fold(`${verb} ${label}`);
    return words.every((word) => text.includes(word));
  });
}
