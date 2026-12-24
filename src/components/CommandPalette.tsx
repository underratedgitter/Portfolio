import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { searchCommands, type Command } from "../data/commands";
import { emailAddress } from "../data/contact";
import { useCopyEmail } from "../useCopyEmail";
import { useHydrated } from "../useHydrated";

const LIST_ID = "command-list";
const optionId = (command: Command) => `command-${command.id}`;

const shortcutLabel = () => (/Mac OS X|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K");

const MARKS = { "new-tab": "↗", download: "↓" };

function Palette({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [copyState, copyEmail] = useCopyEmail();
  const listRef = useRef<HTMLDivElement>(null);
  const results = searchCommands(query);
  const selected = results.at(active);

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    // The row grows when it shows the address, so bring it back into view then too.
  }, [active, query, copyState]);

  function onKeyDown(event: ReactKeyboardEvent) {
    if (event.nativeEvent.isComposing || !selected) return;
    if (event.key === "ArrowDown") setActive((active + 1) % results.length);
    else if (event.key === "ArrowUp") setActive((active - 1 + results.length) % results.length);
    // A real click, so links keep the browser's own behaviour for anchors, new tabs and downloads.
    else if (event.key === "Enter") document.getElementById(optionId(selected))?.click();
    else return;
    event.preventDefault();
  }

  const copyMessage = copyState === "copied" ? "Copied ✓" : copyState === "failed" ? emailAddress() : "";

  return (
    <>
      <div className="flex items-center border-b border-white">
        <input
          type="text"
          role="combobox"
          aria-label="Search commands"
          aria-expanded
          aria-controls={LIST_ID}
          aria-activedescendant={selected && optionId(selected)}
          autoComplete="off"
          spellCheck={false}
          placeholder="Where to?"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className="display min-w-0 flex-1 bg-transparent px-4 py-4 text-[1.75rem] leading-none outline-none! placeholder:text-white/50 sm:px-5"
        />
        <button type="button" onClick={onClose} aria-label="Close" className="label self-stretch px-4 text-white/60 transition-colors hover:text-white -outline-offset-4! sm:px-5">
          <span className="hidden sm:pointer-fine:inline">Esc</span>
          <span className="sm:pointer-fine:hidden">Close</span>
        </button>
      </div>

      <div
        ref={listRef}
        id={LIST_ID}
        role="listbox"
        aria-label="Commands"
        // The arrow keys and Enter work in the search field, so neither Tab (browsers let it stop on anything that
        // scrolls) nor a click may move focus here.
        tabIndex={-1}
        onMouseDown={(event) => event.preventDefault()}
        className="max-h-[min(56vh,30rem)] overflow-y-auto overscroll-contain"
      >
        {results.map((command, i) => {
          const isActive = i === active;
          const row = {
            id: optionId(command),
            role: "option",
            "aria-selected": isActive,
            onPointerMove: () => setActive(i),
            className: `grid cursor-pointer grid-cols-[6.5rem_1fr_auto] items-baseline gap-x-3 border-b border-white/20 px-4 py-2.5 last:border-b-0 sm:px-5 ${isActive ? "bg-white text-black" : ""}`,
          };
          const mark = command.href ? command.target && MARKS[command.target] : copyMessage;
          const content = (
            <>
              <span className={`label ${isActive ? "text-black/70" : "text-white/60"}`}>{command.verb}</span>
              <span className="display text-[1.5rem] leading-none">{command.label}</span>
              {/* The address is too long to share a row on a small phone, so there it takes the next one. */}
              <span aria-hidden className={`label ${!command.href && copyState === "failed" ? "max-sm:col-span-full max-sm:break-all" : ""}`}>
                {mark}
              </span>
            </>
          );

          return command.href ? (
            <a
              key={command.id}
              {...row}
              href={command.href}
              tabIndex={-1}
              target={command.target === "new-tab" ? "_blank" : undefined}
              rel={command.target === "new-tab" ? "noreferrer" : undefined}
              download={command.target === "download" ? "" : undefined}
              onClick={onClose}
            >
              {content}
            </a>
          ) : (
            <div key={command.id} {...row} onClick={copyEmail}>
              {content}
            </div>
          );
        })}
      </div>
      {results.length === 0 && <p className="label px-4 py-4 text-white/60 sm:px-5">Nothing matches.</p>}
      <p role="status" className="sr-only">
        {copyMessage}
      </p>
    </>
  );
}

/** The nav bar's shortcut button and the palette, which Cmd+K or Ctrl+K also opens from anywhere. */
export function CommandPalette({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // The button does nothing without JavaScript, so it stays invisible until hydration.
  const hydrated = useHydrated();

  // A modal <dialog> brings Escape, the focus trap and returning focus to where it was.
  const close = () => dialogRef.current?.close();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      // Opens only: closing an open palette here would throw away a search being typed.
      setOpen(true);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label="Open command palette"
        aria-keyshortcuts="Meta+K Control+K"
        className={`label hidden w-16 border border-white/40 py-1 text-center text-white/70 transition-colors duration-200 hover:border-white hover:bg-white hover:text-black sm:block ${hydrated ? "" : "invisible"}`}
      >
        {hydrated ? shortcutLabel() : "⌘K"}
      </button>
      <dialog
        ref={dialogRef}
        aria-label="Command palette"
        onClose={() => setOpen(false)}
        // The panel fills the dialog, so a click that lands on the dialog itself is on the backdrop.
        onClick={(event) => event.target === event.currentTarget && close()}
        className="mx-auto mt-[12vh] w-[min(40rem,calc(100vw-1.5rem))] max-w-none border border-white bg-black text-white backdrop:bg-black/75"
      >
        {open && <Palette onClose={close} />}
      </dialog>
    </>
  );
}
