import { useEffect, useRef, useState } from "react";
import { profile } from "../data/content";
import { useHydrated } from "../useHydrated";
import { CommandPalette } from "./CommandPalette";
import { Scramble } from "./Scramble";

const LINKS = [
  { href: "#work", label: "Work" },
  { href: "#experience", label: "Experience" },
  { href: "#about", label: "About" },
  { href: "#contact", label: "Contact" },
];

export function NavBar() {
  // Solid rather than a translucent backdrop-blur: the blur re-rendered the full-width strip on every
  // scroll frame, which dropped frames on Retina screens with integrated graphics. On this all-black
  // site it looks the same.
  const [open, setOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const hydrated = useHydrated();
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Escape closes the open mobile menu and puts keyboard focus back on the toggle that opened it.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-white bg-black">
      <div className="flex items-center justify-between px-4 py-3 sm:px-6">
        <a href="#top" className="display text-[1.35rem] leading-none transition-opacity duration-200 hover:opacity-60">
          Suraj Patel
        </a>

        {/* Full nav from `sm` up; below that the toggle reveals the same links stacked. */}
        <nav aria-label="Primary" className="ml-auto mr-5 hidden items-center gap-5 sm:flex md:gap-7 md:mr-7">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="label block py-2 transition-opacity duration-200 hover:opacity-50"
            >
              <Scramble text={link.label} trigger="hover" />
            </a>
          ))}
          <a
            href={profile.resume}
            target="_blank"
            rel="noreferrer"
            className="label block py-2 transition-opacity duration-200 hover:opacity-50"
          >
            <Scramble text="Résumé" trigger="hover" /> <span aria-hidden>↗</span>
          </a>
        </nav>

        <CommandPalette open={paletteOpen} setOpen={setPaletteOpen} />

        <button
          ref={toggleRef}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          className="label min-h-11 min-w-11 px-2 py-3 text-right transition-opacity duration-200 hover:opacity-50 sm:hidden"
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>

      <nav
        id="mobile-menu"
        aria-label="Primary"
        className={`${open ? "flex" : "hidden"} flex-col border-t border-white sm:hidden`}
      >
        {LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            onClick={() => setOpen(false)}
            className="label flex min-h-11 items-center justify-between border-b border-white/20 px-4 py-4 transition-colors duration-200 hover:bg-white hover:text-black"
          >
            {link.label}
          </a>
        ))}
        <a
          href={profile.resume}
          target="_blank"
          rel="noreferrer"
          onClick={() => setOpen(false)}
          className="label flex min-h-11 items-center justify-between px-4 py-4 transition-colors duration-200 hover:bg-white hover:text-black"
        >
          Résumé <span aria-hidden>↗</span>
        </a>
        {/* Phones have no shortcut for the palette. Without JavaScript it cannot open, so it is not offered. */}
        {hydrated && (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              setOpen(false);
              // The palette gives focus back to where it was, and this button is about to be hidden.
              toggleRef.current?.focus();
              setPaletteOpen(true);
            }}
            className="label flex min-h-11 items-center justify-between border-t border-white/20 px-4 py-4 text-left transition-colors duration-200 hover:bg-white hover:text-black"
          >
            Search
          </button>
        )}
      </nav>
    </header>
  );
}
