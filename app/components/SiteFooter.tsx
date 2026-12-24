import Link from "next/link";
import AppStoreLink from "./AppStoreLink";
import HopTitle from "./HopTitle";
import { REPO_URL } from "../site";

const links = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/support", label: "Support" },
  { href: "/accessibility", label: "Accessibility" },
];

/**
 * The closing block: one last line, the way to get the app, the small print,
 * and the name across the whole page with the rabbit loose on top of it.
 */
export default function SiteFooter() {
  return (
    <footer className="ground ground-lava overflow-hidden">
      <div className="gutter pt-24 sm:pt-32 lg:pt-40">
        <h2 className="t-display max-w-[12ch]">Say something only they can read.</h2>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4 lg:mt-11">
          <AppStoreLink className="btn btn-ink">Get the app</AppStoreLink>
          <p className="text-[1.0625rem] font-medium">Free, for iPhone on iOS 18 or later.</p>
        </div>

        <div className="mt-20 flex flex-col gap-x-10 gap-y-6 border-t-4 border-foreground pt-5 text-[1.0625rem] font-medium lg:mt-28 lg:flex-row lg:justify-between">
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-6 gap-y-2.5">
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="underline-offset-4 hover:underline hover:decoration-2">
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <a href={REPO_URL} target="_blank" rel="noreferrer noopener" className="underline-offset-4 hover:underline hover:decoration-2">
                  GitHub
                </a>
              </li>
            </ul>
          </nav>
          <p>
            Built by{" "}
            <a href="https://rloucao.dev" target="_blank" rel="noreferrer noopener" className="link">
              Rodrigo Loução
            </a>
            . Sealed on your device, before it goes anywhere.
          </p>
        </div>
      </div>

      <div className="wordmark relative">
        <HopTitle as="p" rabbit={0.3} wander>
          hoppin
        </HopTitle>
      </div>
    </footer>
  );
}
