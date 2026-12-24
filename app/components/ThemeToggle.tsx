"use client";

import { useState, useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "@phosphor-icons/react";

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
  // Only a switch you made yourself is animated, not the one on arrival.
  const [pressed, setPressed] = useState(false);
  const next: Theme = theme === "dark" ? "light" : "dark";

  const toggle = () => {
    setPressed(true);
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
      className="btn tab min-h-11! w-11 rounded-xl! px-0!"
    >
      <span key={theme} className={`flex ${pressed ? "theme-in" : ""}`}>
        {theme === "dark" ? <MoonIcon weight="fill" className="h-4.5 w-4.5" /> : <SunIcon weight="fill" className="h-4.5 w-4.5" />}
      </span>
    </button>
  );
}
