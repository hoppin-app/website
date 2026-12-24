"use client";

import { useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { usePrefersReducedMotion } from "./motion";

/* The page is light unless you ask for dark. The choice is set on <html> by
   the inline script in layout.tsx before the first paint, so there is no
   flash; this button flips it and remembers it for the next visit. */

export const THEME_KEY = "hoppin-theme";

type Theme = "light" | "dark";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

const readTheme = (): Theme =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";

export default function ThemeToggle() {
  const theme = useSyncExternalStore(
    subscribe,
    readTheme,
    (): Theme => "light",
  );
  const reduce = usePrefersReducedMotion();
  const next: Theme = theme === "dark" ? "light" : "dark";

  const toggle = () => {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Private mode or blocked storage: the switch still works for this visit.
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={
        next === "dark" ? "Switch to dark mode" : "Switch to light mode"
      }
      title={next === "dark" ? "Dark mode" : "Light mode"}
      className="btn btn-ink tab min-h-11! w-11 rounded-xl! px-0!"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={reduce ? false : { y: 16, opacity: 0 }}
          animate={{ y: [null, -4, 0], opacity: 1 }}
          exit={reduce ? undefined : { y: 16, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="flex"
        >
          {theme === "dark" ? (
            <MoonIcon weight="fill" className="h-4.5 w-4.5" />
          ) : (
            <SunIcon weight="fill" className="h-4.5 w-4.5" />
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
