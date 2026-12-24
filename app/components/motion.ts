"use client";

import { useSyncExternalStore } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";

/** The visitor's Reduce Motion setting. The server and the hydrating render
    both say "motion on"; the real setting takes over right after. motion's own
    useReducedMotion returns null on the server but the real value on the
    client's first render, so with Reduce Motion on the two renders disagreed
    and React reported a hydration mismatch. */
export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(REDUCED);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}
