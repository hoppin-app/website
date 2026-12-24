"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { HopMark } from "./HopMark";
import HopWords from "./HopWords";
import { useInView, usePrefersReducedMotion, useTrackProgress } from "./motion";
import { claimPage } from "./world/lava";

/* ==========================================================================
   Transparency: one letter, looked at from the relay's side. It goes into an
   envelope, turns over to show the address, is held up to the light, and is
   shredded. Pinned like the journey: scrolling moves it on, and the line along
   the bottom says how far.
   ========================================================================== */

const STAGES: { step: string; title: string; body: string; link?: { href: string; label: string } }[] = [
  {
    step: "Sealed",
    title: "Encryption hides what you say.",
    body: "It doesn’t hide that you said something. So here is exactly what our relay handles when a message passes through it.",
  },
  {
    step: "Outside",
    title: "The relay sees the outside.",
    body: "Which number a message is for, when it arrived and how big it is. It also sees your network address while you’re connected, and doesn’t keep it.",
  },
  {
    step: "Inside",
    title: "It never sees what’s inside.",
    body: "Not a word of any message or photo. And anything sent over your Wi-⁠Fi, directly across the internet or by Bluetooth never reaches it at all.",
  },
  {
    step: "Forgotten",
    title: "And then it forgets.",
    body: "A message is deleted the moment it’s collected, and after seven days at most. There are no ads and no analytics, so there’s nothing worth selling.",
    link: { href: "/privacy", label: "Read the privacy policy" },
  },
];

const CIPHERTEXT =
  "PJM7mqQ8ToDqW/ShvrnoKhX2vw4JoSRDeh7UjvfPl7N3L4pZJYh6kDoOc1vWkoUZIWyoMbQQ6JaMQtrBkKNClavd68NK0/ynY3ebmFbsZPkwjcSmBVfmGRZBIFfqDK3U54hX52ZxfcqBdoXNgJg3c3fnL4B7Yaxn88/6r8hvj4J8Pq/N8Xx04UBAwyoMbQQ6JaMQtrBkKNClavd68NK0/ynY3ebmFbsZPkwjcSmBVfmGRZBIFfqDK3U54hX52Zx";

/** Strips the shredder cuts the envelope into, and how each one falls. */
const STRIPS = Array.from({ length: 12 }, (_, i) => ({
  delay: ((i * 5) % 12) * 0.045,
  turn: ((i * 7) % 11) - 5,
}));

export function TransparencyChapter() {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const reduce = usePrefersReducedMotion();
  const line = useRef<HTMLDivElement>(null);

  // The rabbit rides the end of the line, two hops to a step.
  useTrackProgress(track, (p) => {
    setActive(Math.min(STAGES.length - 1, Math.floor(p * STAGES.length)));
    line.current?.style.setProperty("--done", p.toFixed(4));
    line.current?.style.setProperty("--up", `${reduce ? 0 : -Math.abs(Math.sin(p * STAGES.length * 2 * Math.PI)) * 16}px`);
  });

  // The page's lava turns the relay's colour while this is on screen.
  const stage = useRef<HTMLDivElement>(null);
  const here = useInView(stage, { amount: 0.5 });
  useEffect(() => {
    const owner = {};
    claimPage(owner, here ? "dusk" : null);
    return () => claimPage(owner, null);
  }, [here]);

  const goTo = (index: number) => {
    const el = track.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const travel = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + ((index + 0.5) / STAGES.length) * travel, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <section id="transparency" aria-label="What the relay can and can’t see" className="pointer-events-none relative">
      {/* 3 x 60vh of scrolling after the first stage. */}
      <div ref={track} data-scene-track className="relative h-[calc(100svh+180vh)]">
        {/* z-[-1]: see Journey.tsx, it keeps Safari's bars the right colour. */}
        <div
          ref={stage}
          className="ground ground-lava gutter pointer-events-auto sticky top-0 z-[-1] grid h-svh min-h-120 grid-rows-[auto_minmax(0,1fr)] gap-6 overflow-hidden pb-24 pt-[max(5.1rem,11svh)] flat:min-h-80 flat:grid-cols-[1.1fr_1fr] flat:grid-rows-1 flat:pt-19 lg:grid-cols-[1fr_1.05fr] lg:grid-rows-1 lg:items-center lg:gap-14 lg:pb-16 lg:pt-0"
        >
          <div className="grid">
            {STAGES.map((stage, i) => {
              const on = i === active;
              return (
                <div
                  key={stage.title}
                  data-on={on}
                  className={`col-start-1 row-start-1 transition-opacity lg:self-center ${on ? "duration-300" : "opacity-0 duration-150"}`}
                >
                  <h2 className="t-title max-w-[10ch] lg:text-[clamp(2.75rem,min(5.4vw,11svh),6.25rem)]!">
                    <HopWords>{stage.title}</HopWords>
                  </h2>
                  <p className="t-lead mt-4 max-w-[40ch] flat:mt-2.5 lg:mt-6">{stage.body}</p>
                  {stage.link && (
                    <Link
                      href={stage.link.href}
                      tabIndex={on ? 0 : -1}
                      className={`link mt-4 inline-block flat:mt-2 text-[1.0625rem] font-bold lg:mt-6 ${on ? "pointer-events-auto" : "pointer-events-none"}`}
                    >
                      {stage.link.label}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex min-h-0 items-center justify-center">
            <Envelope stage={active} />
          </div>

          <nav aria-label="What happens to a message at the relay" className="gutter absolute inset-x-0 bottom-0">
            <div ref={line} aria-hidden className="relative h-1 rounded-full bg-foreground/20">
              <div className="h-full origin-left scale-x-(--done) rounded-full bg-foreground" />
              <div className="step-rail">
                <HopMark className="-ml-4 w-8 text-(--message)" />
              </div>
            </div>
            <ol className="grid grid-cols-4">
              {STAGES.map((stage, i) => (
                <li key={stage.step}>
                  <button type="button" onClick={() => goTo(i)} aria-current={i === active ? "step" : undefined} className="step">
                    <span className="max-sm:hidden">{i + 1}. </span>
                    {stage.step}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </div>
    </section>
  );
}

/* ---------------- The envelope: globals.css moves it by data-stage -------- */

function Envelope({ stage }: { stage: number }) {
  return (
    <div aria-hidden className="envelope" data-stage={stage}>
      <p className="envelope-gone">Nothing left to read.</p>

      <div className="envelope-turn">
        {/* The back: the letter goes in here, and the flap closes over it. */}
        <div className="envelope-side envelope-back">
          <span className="envelope-inside" />
          <div className="envelope-letter">
            <span>On my way.</span>
          </div>
          <svg viewBox="0 0 600 390" className="absolute inset-0 h-full w-full">
            <path d="M0 60 L300 262 L600 60 V364 Q600 390 574 390 H26 Q0 390 0 364 Z" className="fill-(--envelope)" />
            <path d="M8 382 L248 226 M592 382 L352 226" className="stroke-(--envelope-line)" strokeWidth="4" fill="none" />
          </svg>
          <svg viewBox="0 0 600 250" className="envelope-flap">
            <path d="M0 0 H600 L322 226 Q300 244 278 226 Z" className="fill-(--envelope-flap)" />
          </svg>
        </div>

        {/* The front, in strips so it can be shredded. */}
        <div className="envelope-side envelope-front">
          {STRIPS.map((strip, i) => (
            <div
              key={i}
              className="envelope-strip"
              style={{ left: `${(i / 12) * 100}%`, "--delay": `${strip.delay}s`, "--turn": `${strip.turn}deg` } as React.CSSProperties}
            >
              <div className="envelope-address" style={{ left: `${-i * 100}%` }}>
                <dl>
                  <dt>For</dt>
                  <dd>+44 7700 900456</dd>
                  <dt>Arrived</dt>
                  <dd>14:02</dd>
                  <dt>Size</dt>
                  <dd>2.1 KB</dd>
                  <dt>From</dt>
                  <dd>Your network address</dd>
                </dl>
                <span className="envelope-stamp">
                  <HopMark />
                </span>
              </div>
            </div>
          ))}
          <div className="envelope-lens">
            <p>{CIPHERTEXT}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
