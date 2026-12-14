import { useEffect, useRef, useState } from "react";
import { profile } from "../data/content";
import { ENQUIRIES, emailAddress, enquiryHref, type Enquiry } from "../data/contact";
import { PillLink } from "./PillLink";
import { Reveal } from "./Reveal";
import { Rule } from "./Rule";

function CopyEmailButton() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const resetTimer = useRef<number | undefined>(undefined);

  // Clear any pending reset when the button unmounts.
  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(emailAddress());
      setState("copied");
    } catch {
      setState("failed");
    }
    // Restart the timer on each click, so a quick second click doesn't get reset early by the first.
    window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setState("idle"), 2200);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-live="polite"
      className="inline-block rounded-full border border-white px-5 py-2.5 text-[15px] font-normal leading-none text-white transition-colors duration-300 hover:bg-white hover:text-black"
    >
      {state === "copied" ? "Copied ✓" : state === "failed" ? emailAddress() : "Copy email"}
    </button>
  );
}

export function Contact() {
  return (
    <section id="contact" className="relative scroll-mt-14">
      <Rule />
      <Reveal className="grid px-4 pb-24 pt-16 sm:px-6 sm:pb-32 sm:pt-24 lg:grid-cols-12">
        <h2 className="display max-w-[12ch] text-[4rem] leading-[0.88] sm:text-[8rem] lg:col-span-9">
          Let&rsquo;s build something reliable.
        </h2>
        <div className="mt-10 lg:col-span-5 lg:col-start-8 lg:mt-16">
          <p className="max-w-[40ch] text-[15px] leading-[1.6] text-white/70">
            Open to DevOps, cloud, and SRE roles, including onsite in Surat, and interesting infrastructure problems in general.
          </p>

          <div className="mt-10 flex flex-wrap gap-3">
            {(Object.keys(ENQUIRIES) as Enquiry[]).map((kind) => (
              <PillLink
                key={kind}
                // Without JavaScript the link goes to LinkedIn; with it, it opens a drafted email.
                href={profile.linkedin}
                variant="solid"
                onClick={(event) => {
                  event.preventDefault();
                  window.location.href = enquiryHref(kind);
                }}
              >
                {ENQUIRIES[kind].label}
              </PillLink>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <CopyEmailButton />
            <PillLink href={profile.linkedin} external>
              LinkedIn <span aria-hidden>↗</span>
            </PillLink>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
