"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AppStoreLink from "./AppStoreLink";
import { HopMark } from "./HopMark";
import ThemeToggle from "./ThemeToggle";

/**
 * Three solid labels stuck to the top of the page: they read on any colour
 * that passes underneath, so nothing has to change as you scroll.
 *
 * The bar starts 5px down (top-1.25) on purpose: Safari takes its status bar's
 * colour from whatever is pinned within 4px of the edge.
 */
export default function Nav() {
  const pathname = usePathname();

  // On the home page the name takes you back to the top instead of reloading it.
  const toTop = (event: React.MouseEvent) => {
    if (pathname !== "/") return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-1.25 z-50">
      <nav aria-label="Main" className="gutter flex items-start justify-between pt-2.5 sm:pt-3.5">
        <Link href="/" onClick={toTop} className="btn btn-ink tab pointer-events-auto min-h-11! px-3.5! rounded-xl!">
          <HopMark
            className="h-5 w-5"
            style={{ "--rabbit-top": "var(--on-ink)", "--rabbit-bottom": "var(--on-ink)" } as React.CSSProperties}
          />
          hoppin
        </Link>
        <div className="pointer-events-auto flex gap-1.5">
          <ThemeToggle />
          <AppStoreLink className="btn btn-ink tab min-h-11! px-3.5! rounded-xl!">Get the app</AppStoreLink>
        </div>
      </nav>
    </header>
  );
}
