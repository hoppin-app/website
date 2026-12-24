"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useMotionValueEvent, useScroll } from "motion/react";
import { HopMark } from "./HopMark";
import HopWords from "./HopWords";
import { SectionLava } from "./LavaCanvas";

/* ==========================================================================
   Transparency: one letter, looked at from the relay's side. It goes into an
   envelope, turns over to show the address, is held up to the light, and is
   shredded. Pinned like the journey: scrolling moves it on.
   ========================================================================== */

const STAGES: { title: string; body: string; link?: { href: string; label: string } }[] = [
  {
    title: "Encryption hides what you say.",
    body: "It doesn’t hide that you said something. So here is exactly what our relay handles when a message passes through it.",
  },
  {
    title: "The relay sees the outside.",
    body: "Which number a message is for, when it arrived and how big it is. It also sees your network address while you’re connected, and doesn’t keep it.",
  },
  {
    title: "It never sees what’s inside.",
    body: "Not a word of any message or photo. And anything sent over your Wi-⁠Fi, directly across the internet or by Bluetooth never reaches it at all.",
  },
  {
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
  const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const next = Math.min(STAGES.length - 1, Math.max(0, Math.floor(p * STAGES.length)));
    if (next !== active) setActive(next);
  });

  return (
    <section id="transparency" aria-label="What the relay can and can’t see" className="pointer-events-none relative">
      {/* 3 x 60vh of scrolling after the first stage. */}
      <div ref={track} data-scene-track className="relative h-[calc(100svh+180vh)]">
        {/* z-[-1]: see Journey.tsx, it keeps Safari's bars the right colour. */}
        <div className="ground ground-violet gutter pointer-events-auto sticky top-0 z-[-1] grid h-svh min-h-120 grid-rows-[auto_minmax(0,1fr)] gap-6 overflow-hidden pb-6 pt-[max(5.1rem,11svh)] flat:min-h-80 flat:grid-cols-[1.1fr_1fr] flat:grid-rows-1 flat:pt-19 lg:grid-cols-[1fr_1.05fr] lg:grid-rows-1 lg:items-center lg:gap-14 lg:py-0">
          <SectionLava />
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
        <div className="envelope-side">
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
                  <HopMark style={{ "--rabbit-top": "#141014", "--rabbit-bottom": "#141014" } as React.CSSProperties} />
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
