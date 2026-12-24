"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";

/** The visitor's Reduce Motion setting. The server and the hydrating render
    both say "motion on"; the real setting takes over right after. */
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

/** Whether at least `amount` of an element is on screen; with `once`, whether
    it has ever been. */
export function useInView(ref: RefObject<Element | null>, { amount = 0, once = false } = {}) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const now = entry.isIntersecting && entry.intersectionRatio >= amount;
        if (now || !once) setSeen(now);
        if (now && once) observer.disconnect();
      },
      { threshold: amount },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, amount, once]);
  return seen;
}

/** How far a tall track has been scrolled past the window, 0 to 1. */
export function useTrackProgress(track: RefObject<HTMLElement | null>, onProgress: (progress: number) => void) {
  const latest = useRef(onProgress);
  useEffect(() => {
    latest.current = onProgress;
  });
  useEffect(() => {
    let before = -1;
    const read = () => {
      const el = track.current;
      if (!el) return;
      const { top, height } = el.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -top / Math.max(1, height - window.innerHeight)));
      if (progress !== before) latest.current(progress);
      before = progress;
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, [track]);
}
