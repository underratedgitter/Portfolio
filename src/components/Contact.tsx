import { profile } from "../data/content";
import { ENQUIRIES, emailAddress, enquiryHref, type Enquiry } from "../data/contact";
import { useCopyEmail } from "../useCopyEmail";
import { CropMarks } from "./CropMarks";
import { PillLink } from "./PillLink";
import { Reveal } from "./Reveal";
import { Rule } from "./Rule";

function CopyEmailButton() {
  const [state, copy] = useCopyEmail();

  return (
    <button
      type="button"
      onClick={copy}
      aria-live="polite"
      className="inline-block rounded-full border border-white px-5 py-2.5 text-[15px] font-normal leading-none text-white transition-[color,background-color,scale] duration-300 hover:bg-white hover:text-black active:scale-[0.98]"
    >
      {state === "copied" ? "Copied ✓" : state === "failed" ? emailAddress() : "Copy email"}
    </button>
  );
}

export function Contact() {
  return (
    <section id="contact" className="relative scroll-mt-14">
      <Rule />
      <CropMarks side="top" />
      <Reveal className="grid px-4 pb-24 pt-16 sm:px-6 sm:pb-32 sm:pt-24 lg:grid-cols-12">
        <h2 className="display max-w-[12ch] text-[4rem] leading-[0.88] sm:text-[8rem] lg:col-span-9">
          Let&rsquo;s build something reliable.
        </h2>
        <div className="mt-10 lg:col-span-5 lg:col-start-8 lg:mt-16">
          <p className="max-w-[40ch] text-[15px] leading-[1.6] text-white/70">
            Interested in IAM, DevOps and cloud work, and in interesting infrastructure problems in general.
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
