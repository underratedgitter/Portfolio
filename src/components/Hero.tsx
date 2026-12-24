import { useSyncExternalStore } from "react";
import * as m from "motion/react-m";
import { type Easing } from "motion/react";
import { useReducedMotion } from "../useReducedMotion";
import { experience, profile } from "../data/content";
import { SystemGraphic } from "./SystemGraphic";
import { PillLink } from "./PillLink";
import { Rule } from "./Rule";
import { Scramble } from "./Scramble";

const YEAR = new Date().getFullYear();

// The hero always names the role marked current in content.ts, so it can't drift from the experience list.
const CURRENT_ORG = experience.find((item) => item.status === "current")?.org ?? "Open to work";

const EASE: Easing = [0.16, 1, 0.3, 1];

// Marks elements that prerender hidden for an entry animation; index.css shows them at once for reduced-motion visitors.
// The hook can't do this itself: it reports "no preference" until after hydration, so the first paint would stay hidden.
const ENTRY = "motion-entry";

const INDEX = [
  { label: "Selected work", href: "#work" },
  { label: "Experience", href: "#experience" },
  { label: "Toolkit", href: "#toolkit" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];

function formatIST(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function subscribeToClock(notify: () => void) {
  const id = window.setInterval(notify, 1000);
  return () => window.clearInterval(id);
}

function LocalTime() {
  const time = useSyncExternalStore(subscribeToClock, () => formatIST(new Date()), () => "--:--:--");
  return <>{time} IST</>;
}

function MaskedLine({ children, delay, className = "", tracking }: { children: string; delay: number; className?: string; tracking: string }) {
  const reduceMotion = useReducedMotion();
  // The padding, cancelled by the margin, keeps the tall capitals of the fallback font from being clipped.
  return (
    <span className={`-my-[0.04em] block overflow-hidden py-[0.04em] leading-[1] ${className}`}>
      <m.span
        className={`inline-block ${ENTRY}`}
        style={{ letterSpacing: tracking }}
        initial={reduceMotion ? false : { y: "110%" }}
        animate={{ y: "0%" }}
        transition={{ duration: 1.1, delay, ease: EASE }}
      >
        {children}
      </m.span>
    </span>
  );
}

export function Hero() {
  const reduceMotion = useReducedMotion();
  const fade = (delay: number) =>
    reduceMotion ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 1, delay, ease: EASE } };

  const meta = [
    { k: "Discipline", v: "IAM, DevOps, cloud" },
    { k: "Currently", v: CURRENT_ORG },
    { k: "Based in", v: profile.location },
    { k: "Local time", v: <LocalTime /> },
  ];

  return (
    <section id="top" className="relative overflow-hidden">
      <m.dl {...fade(0.1)} className={`${ENTRY} relative grid grid-cols-2 md:grid-cols-[1fr_1.6fr_1.15fr_0.75fr]`}>
        {meta.map((item, i) => (
          <div key={item.k} className="relative px-4 py-3 sm:px-6">
            {i !== 3 && <Rule side="right" className={i === 1 ? "hidden md:block" : ""} />}
            {i < 2 && <Rule className="md:hidden" />}
            <dt className="label text-white/50">{item.k}</dt>
            <dd className="label mt-1.5 text-white">{typeof item.v === "string" ? <Scramble text={item.v} delay={250 + i * 120} /> : item.v}</dd>
          </div>
        ))}
        <Rule />
      </m.dl>

      <div className="relative">
        {/* Own GPU layer: the animated graph repaints only itself, and scrolling just moves the cached layer. */}
        <SystemGraphic className="pointer-events-none absolute inset-0 h-full w-full text-white opacity-45 will-change-transform [mask-composite:intersect] [mask-image:linear-gradient(to_left,#000_28%,transparent_62%),linear-gradient(to_bottom,#000_55%,transparent_80%)]" />

        <div className="relative px-4 pt-10 sm:px-6 sm:pt-14">
          <m.p {...fade(0.2)} className={`${ENTRY} label -ml-2 inline-flex items-center gap-2 bg-black px-2 py-1.5 text-white/70`}>
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            IAM Intern at North Star Identity
          </m.p>

          {/* The name is 9.47em wide in Akira Expanded, its widest font, so 1/9.5 of the line always fits. At normal text size that is below the maximum on screens under about 400px and from `sm` to 766px. It may still wrap, for browsers that enlarge text after layout units are resolved. */}
          <h1 className="hero-type @container mt-6 text-right leading-none sm:mt-8">
            <MaskedLine delay={0.15} tracking="0em" className="text-[min(2.25rem,calc(100cqw/9.5))] sm:text-[min(4.5rem,calc(100cqw/9.5))]">
              Suraj Patel
            </MaskedLine>
          </h1>

          <m.div {...fade(0.45)} className={`${ENTRY} label relative mt-6 flex items-center justify-between pb-4 pt-3 text-white/55 sm:mt-8`}>
            <Rule side="top" soft />
            <span suppressHydrationWarning>Portfolio {YEAR}</span>
            <a href="#work" className="transition-opacity duration-200 hover:opacity-50">
              Scroll <span aria-hidden>↓</span>
            </a>
          </m.div>
        </div>
      </div>

      <div className="relative grid bg-black lg:grid-cols-12">
        <Rule side="top" />
        <m.div {...fade(0.55)} className={`${ENTRY} relative px-4 pb-10 pt-6 sm:px-6 lg:col-span-8`}>
          <Rule className="lg:hidden" />
          <Rule side="right" className="hidden lg:block" />
          <p className="display max-w-[20ch] text-[2.4rem] leading-[0.98] sm:text-[3.4rem]">
            I build the <em>pipelines</em> that ship code, the <em>telemetry</em> that says it broke, and the <em>systems</em> that work out why.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <PillLink href="#contact" variant="solid">
              Start a conversation
            </PillLink>
            <PillLink href={profile.resume} external>
              Résumé <span aria-hidden>↗</span>
            </PillLink>
          </div>
        </m.div>

        <m.nav {...fade(0.7)} aria-label="Sections" className={`${ENTRY} hidden flex-col lg:col-span-4 lg:flex`}>
          {INDEX.map((item, i) => (
            <a
              key={item.href}
              href={item.href}
              className="relative flex flex-1 items-center px-4 py-4 transition-colors duration-300 hover:bg-white hover:text-black sm:px-6"
            >
              {i < INDEX.length - 1 && <Rule />}
              <span className="display text-[2rem] leading-none sm:text-[2.4rem]">{item.label}</span>
            </a>
          ))}
        </m.nav>
      </div>
      <Rule />
    </section>
  );
}
