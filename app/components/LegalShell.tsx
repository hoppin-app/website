import HopTitle from "./HopTitle";
import { PageTone } from "./LavaCanvas";
import Nav from "./Nav";
import SiteFooter from "./SiteFooter";
import { LAST_UPDATED } from "../site";
import type { Tone } from "./world/lava";

/**
 * Shared chrome for the standalone text pages (privacy, terms, support,
 * accessibility, the waiting list): the title on the page's lava, which leans
 * to `tone` here and which the rabbit hops along, then the document on paper. Body copy inside `children` is
 * styled by the `.legal` rules in globals.css.
 */
export default function LegalShell({
  title,
  intro,
  tone = "home",
  showUpdated = true,
  children,
}: {
  title: string;
  intro?: string;
  tone?: Exclude<Tone, "warm" | "dusk" | "night">;
  showUpdated?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <Nav />
      <PageTone tone={tone} />
      <main id="main" className="flex-1">
        <header className="ground ground-lava gutter relative overflow-hidden pb-12 pt-44 sm:pb-16 sm:pt-52 lg:pt-64">
          <HopTitle className="t-display">{title}</HopTitle>
          {(intro || showUpdated) && (
            <div className="mt-6 flex flex-col gap-x-12 gap-y-4 lg:mt-8 lg:flex-row lg:items-end lg:justify-between">
              {intro && <p className="t-lead max-w-[46ch]">{intro}</p>}
              {showUpdated && <p className="shrink-0 text-[1.0625rem] font-medium">Last updated: {LAST_UPDATED}</p>}
            </div>
          )}
        </header>
        <div className="ground-paper gutter pb-28 pt-14 sm:pt-20">
          <div className="legal mx-auto max-w-3xl" style={{ "--mark": `var(--c-${tone === "home" ? "lilac" : tone})` } as React.CSSProperties}>
            {children}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
