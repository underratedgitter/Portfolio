import { useSyncExternalStore } from "react";

const subscribeToNothing = () => () => {};

/** False in the prerendered page and while React takes it over: controls that need JavaScript wait for this. */
export function useHydrated() {
  return useSyncExternalStore(subscribeToNothing, () => true, () => false);
}
