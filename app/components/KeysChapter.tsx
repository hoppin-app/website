"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, usePrefersReducedMotion } from "./motion";
import { claimPage } from "./world/lava";

/* ==========================================================================
   Keys: instead of describing a key change, let the visitor cause one.

   The number is the app's own safety number for a chat: 60 digits in 12
   groups, half from each person's key. "Alex gets a new phone" replaces
   Alex's half, the way a real key change does, and the lava heats up
   from the button; sending pauses until you verify (scan Alex's code in person) or
   accept the new key, which leaves Alex unverified. Same choices, same words,
   as the app's key-change screen.
   ========================================================================== */

type State = "verified" | "changed" | "scanning" | "reverified" | "accepted";

const YOURS = ["37192", "80456", "11903", "62847", "09381", "55720"];
const BEFORE = ["48116", "90263", "27704", "61839", "04527", "73390"];
const AFTER = ["86431", "15078", "39925", "70412", "58860", "21947"];

const STATUS: Record<State, { title: string; body: string }> = {
  verified: {
    title: "Verified.",
    body: "Pinned the first time you talked, and compared in person since.",
  },
  changed: {
    title: "Sending paused until you look.",
    body: "Alex’s half of the number changed. Usually that means a new phone. Sometimes it means someone standing in for Alex.",
  },
  scanning: { title: "Scanning Alex’s code.", body: "Comparing the codes on both phones, in person." },
  reverified: { title: "Verified again.", body: "The codes matched on both phones: the new key really is Alex’s." },
  accepted: { title: "Not verified.", body: "Messages flow again, but Alex is no longer marked verified." },
};

const POINTS = [
  {
    title: "Pinned the first time",
    body: "hoppin remembers the key it first sees for each person, and checks every message against it.",
  },
  { title: "Paused when it changes", body: "If a contact’s key changes, nothing is sent until you’ve looked." },
  { title: "Checked in person", body: "Scan each other’s code to be sure it’s really them." },
];

const SCAN = 1.7; // seconds

export function KeysChapter() {
  const [state, setState] = useState<State>("verified");
  const reduce = usePrefersReducedMotion();

  // Verifying stands in for scanning Alex's QR code: a moment, then a match.
  useEffect(() => {
    if (state !== "scanning") return;
    const timer = window.setTimeout(() => setState("reverified"), reduce ? 300 : SCAN * 1000 + 250);
    return () => window.clearTimeout(timer);
  }, [state, reduce]);

  // The page's lava says how things stand, for as long as this is on screen.
  const section = useRef<HTMLElement>(null);
  const press = useRef<{ x?: number; y?: number }>({});
  const here = useInView(section, { amount: 0.05 });
  const alert = state === "changed" || state === "scanning";
  const status = STATUS[state];
  const tone = !here ? null : alert ? "warm" : state === "reverified" ? "teal" : null;
  useEffect(() => {
    claimPage(section, tone, press.current.x, press.current.y);
    press.current = {};
  }, [tone]);
  useEffect(() => () => claimPage(section, null), []);

  return (
    <section
      ref={section}
      id="keys"
      onPointerDown={(e) => {
        press.current = { x: e.clientX, y: e.clientY };
      }}
      aria-labelledby="keys-title"
      className="ground ground-lava gutter overflow-hidden py-24 sm:py-32 lg:py-40"
    >
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[1.5fr_1fr] lg:items-end">
        <h2 id="keys-title" className="t-display max-w-[10ch]">
          Your keys are made on your phone.
        </h2>
        <p className="t-lead max-w-[38ch] text-muted lg:pb-2">
          The private halves never leave it. They live in the iPhone’s Keychain, and no server, backup or other phone
          ever gets a copy.
        </p>
      </div>

      {/* The safety number */}
      <div className="relative mt-16 lg:mt-24">
        <Half label="Your half" groups={YOURS} scanning={state === "scanning"} />
        <Half
          label={state === "verified" ? "Alex’s half" : "Alex’s new half"}
          groups={state === "verified" ? BEFORE : AFTER}
          scanning={state === "scanning"}
          fresh={state !== "verified"}
        />
        {state === "scanning" && !reduce && (
          <span aria-hidden className="key-scan pointer-events-none absolute inset-y-[-1rem] left-0 w-full" />
        )}
      </div>

      {/* What it means, and what to do about it. Kept out of scroll anchoring,
          or the browser scrolls the page to compensate when the text changes. */}
      <div className="mt-10 grid gap-x-12 gap-y-7 [overflow-anchor:none] lg:mt-14 lg:min-h-34 lg:grid-cols-[1.5fr_1fr]">
        <div aria-live="polite" className="min-h-37 sm:min-h-0">
          <p className="t-head">{status.title}</p>
          <p className="t-lead mt-2 max-w-[46ch] text-muted">{status.body}</p>
        </div>
        <div className="flex flex-wrap content-start gap-2.5">
          {state === "verified" && (
            <button type="button" onClick={() => setState("changed")} className="btn btn-ink">
              Alex gets a new phone
            </button>
          )}
          {state === "changed" && (
            <>
              <button type="button" onClick={() => setState("scanning")} className="btn btn-ink">
                Verify
              </button>
              <button type="button" onClick={() => setState("accepted")} className="btn btn-quiet">
                Accept anyway
              </button>
            </>
          )}
          {(state === "reverified" || state === "accepted") && (
            <button type="button" onClick={() => setState("verified")} className="btn btn-quiet">
              Start over
            </button>
          )}
        </div>
      </div>

      <ul className="mt-20 grid gap-x-10 gap-y-9 sm:grid-cols-3 lg:mt-28">
        {POINTS.map(({ title, body }) => (
          <li key={title} className="border-t-4 border-foreground pt-4">
            <h3 className="text-[1.25rem] font-extrabold leading-tight tracking-[-0.025em] [font-stretch:115%]">{title}</h3>
            <p className="mt-2 max-w-[36ch] text-[1.0625rem] leading-normal text-muted">{body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Half of the number: six groups of five digits, as large as the page allows. */
function Half({ label, groups, scanning, fresh = false }: { label: string; groups: string[]; scanning: boolean; fresh?: boolean }) {
  return (
    <div className="mb-7 last:mb-0 lg:mb-9">
      <p className="text-[1.0625rem] font-bold tracking-[-0.01em]">{label}</p>
      <p className="mt-1.5 grid grid-cols-3 gap-x-4 gap-y-1 font-mono text-[clamp(1.45rem,7.1vw,3.5rem)] font-bold leading-[1.12] tracking-[-0.07em] lg:grid-cols-6 lg:gap-x-0 lg:text-[clamp(2rem,3.95vw,5.25rem)]">
        {groups.map((group, g) => (
          <span
            key={group}
            className={`whitespace-nowrap ${scanning ? "key-checked" : ""}`}
            style={{ "--d": `${(g / 6) * SCAN}s` } as React.CSSProperties}
          >
            {group.split("").map((digit, i) => (
              <span
                key={i}
                className={fresh ? "key-digit" : "inline-block"}
                style={{ "--i": g * 5 + i } as React.CSSProperties}
              >
                {digit}
              </span>
            ))}
          </span>
        ))}
      </p>
    </div>
  );
}
