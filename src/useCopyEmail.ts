import { useEffect, useRef, useState } from "react";
import { emailAddress } from "./data/contact";

export type CopyState = "idle" | "copied" | "failed";

/** Copies the email address and reports the outcome for a couple of seconds. */
export function useCopyEmail(): [CopyState, () => Promise<void>] {
  const [state, setState] = useState<CopyState>("idle");
  const resetTimer = useRef<number | undefined>(undefined);

  // Clear any pending reset on unmount.
  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(emailAddress());
      setState("copied");
    } catch {
      setState("failed");
    }
    // Restart the timer on each copy, so a quick second one doesn't get reset early by the first.
    window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setState("idle"), 2200);
  }

  return [state, copy];
}
