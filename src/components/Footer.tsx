import { profile } from "../data/content";

const LINKS = [
  { label: "GitHub", href: profile.github },
  { label: "LinkedIn", href: profile.linkedin },
  { label: "LeetCode", href: profile.leetcode },
  { label: "Résumé", href: "/resume/" },
  { label: "Contact", href: "#contact" },
];

const YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer>
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap gap-x-6">
          {LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target={link.href.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
              className="label inline-flex min-w-11 items-center py-1.5 transition-opacity duration-200 hover:opacity-50 max-md:min-h-11 pointer-coarse:min-h-11"
            >
              {link.label}
            </a>
          ))}
        </div>
        <p className="label text-white/50" suppressHydrationWarning>© {YEAR} Suraj Patel</p>
      </div>
    </footer>
  );
}
