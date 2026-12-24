import type { Metadata } from "next";
import Link from "next/link";
import AppStoreLink from "../components/AppStoreLink";
import HopWords from "../components/HopWords";
import InviteScene from "../components/InviteScene";
import Nav from "../components/Nav";
import SiteFooter from "../components/SiteFooter";
import { REPO_URL } from "../site";

export const metadata: Metadata = {
  title: "You have been invited to hoppin",
  description:
    "Someone wants to message you on hoppin: end-to-end encrypted messaging for iPhone. Coming to the App Store. Requires iOS 18 or later.",
  openGraph: {
    title: "You have been invited to hoppin",
    description:
      "Someone wants to message you on hoppin: end-to-end encrypted messaging for iPhone. Coming to the App Store. Requires iOS 18 or later.",
    url: "/join",
    siteName: "hoppin",
    type: "website",
  },
};

const points = [
  {
    title: "Encrypted end to end",
    body: "Messages and photos are sealed on the phone that sends them and opened only on the phone that receives them.",
  },
  {
    title: "One SMS, no account",
    body: "You verify your phone number once. There is no password, no email address and no profile to fill in.",
  },
  {
    title: "It finds a way",
    body: "Straight across the same Wi-Fi, directly across the internet, or over Bluetooth with no signal. Otherwise a relay holds it, sealed, until your phone collects it.",
  },
];

export default function JoinPage() {
  return (
    <>
      <Nav />

      <main id="main" className="flex-1">
        <section className="ground relative h-svh min-h-150 overflow-hidden flat:min-h-80">
          <InviteScene />
          <div data-on="true" className="gutter pointer-events-none relative pt-[max(5.1rem,11svh)] flat:mr-[53%] flat:pr-0 flat:pt-19">
            <h1 className="t-display max-w-[11ch] flat:max-w-none flat:text-[2rem]! lg:text-[clamp(3.5rem,min(6.6vw,12.5svh),8rem)]!">
              <HopWords>Someone wants to message you on hoppin.</HopWords>
            </h1>
            <p className="t-lead mt-4 max-w-[34ch] flat:mt-2.5 lg:mt-6">
              An end-to-end encrypted messenger for iPhone. Nobody in between can read what you send, including us.
            </p>
            <div className="pointer-events-auto mt-5 flex w-fit flex-wrap gap-2.5 flat:mt-3.5 lg:mt-7">
              <AppStoreLink className="btn btn-ink">Coming soon to the App Store</AppStoreLink>
              <a href={REPO_URL} target="_blank" rel="noreferrer noopener" className="btn btn-quiet flat:hidden!">
                Read the source
              </a>
            </div>
          </div>
        </section>

        <section className="gutter py-24 sm:py-32 lg:py-40">
          <h2 className="t-title max-w-[12ch]">What happens when you join.</h2>
          <div className="mt-6 grid gap-x-12 gap-y-5 lg:grid-cols-2">
            <p className="t-lead max-w-[46ch] text-muted">
              You install hoppin, verify your number with a code, and the person who invited you can reach you. Your
              contacts stay on your phone, and you can block or report anyone from inside the app.
            </p>
            <p className="t-lead max-w-[46ch] text-muted">
              You need iOS 18 or later and a phone number that can receive one SMS. Read the{" "}
              <Link href="/privacy" className="link text-foreground">
                privacy policy
              </Link>{" "}
              and the{" "}
              <Link href="/terms" className="link text-foreground">
                terms
              </Link>{" "}
              first, or see{" "}
              <Link href="/#transparency" className="link text-foreground">
                what the relay can and can&rsquo;t see
              </Link>
              .
            </p>
          </div>

          <ul className="mt-20 grid gap-x-10 gap-y-9 sm:grid-cols-3 lg:mt-28">
            {points.map((point) => (
              <li key={point.title} className="border-t-4 border-foreground pt-4">
                <h3 className="t-head">{point.title}</h3>
                <p className="mt-3 max-w-[38ch] text-[1.0625rem] leading-normal text-muted">{point.body}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
