import { useEffect, useRef } from "react";
import { useReducedMotion } from "../useReducedMotion";

type Trigger = "view" | "hover";

const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%_/";
const LOWER = "abcdefghijklmnopqrstuvwxyz0123456789#%_/";
const DURATION = 480;

// Terminal-style decode for short mono labels. The label font is monospaced, so the scrambled
// glyphs never change the text's width; each glyph keeps the case of the letter it stands in for.
// "view" decodes once when the text scrolls into sight; "hover" re-decodes whenever the nearest link is hovered.
export function Scramble({ text, trigger = "view", delay = 0 }: { text: string; trigger?: Trigger; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduceMotion) return;

    let frame = 0;
    let timer = 0;
    let startedAt = 0;

    const draw = (now: number) => {
      if (startedAt === 0) startedAt = now;
      const progress = Math.min(1, (now - startedAt) / DURATION);
      const settled = Math.floor(progress * text.length);

      let out = "";
      for (let i = 0; i < text.length; i++) {
        const char = text[i];
        // Spaces and punctuation hold their place; only letters and digits flicker.
        const glyphs = char === char.toLowerCase() ? LOWER : UPPER;
        out += i < settled || !/[A-Za-z0-9]/.test(char) ? char : glyphs[Math.floor(Math.random() * glyphs.length)];
      }
      el.textContent = out;

      if (progress < 1) {
        frame = requestAnimationFrame(draw);
      } else {
        el.textContent = text;
      }
    };

    const run = (d: number) => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      startedAt = 0;
      timer = window.setTimeout(() => {
        frame = requestAnimationFrame(draw);
      }, d);
    };

    if (trigger === "hover") {
      const host = el.closest("a, button") ?? el;
      const onEnter = () => run(0);
      host.addEventListener("pointerenter", onEnter);
      return () => {
        host.removeEventListener("pointerenter", onEnter);
        cancelAnimationFrame(frame);
        window.clearTimeout(timer);
        el.textContent = text;
      };
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        run(delay);
      },
      { rootMargin: "0px 0px -40px 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      el.textContent = text;
    };
  }, [text, trigger, delay, reduceMotion]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={ref} aria-hidden>
        {text}
      </span>
    </>
  );
}
