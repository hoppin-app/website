"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useInView } from "motion/react";
import HopWords from "./HopWords";
import { SectionLava } from "./LavaCanvas";
import Pocket from "./Pocket";
import Reveal from "./Reveal";
import WorldCanvas from "./WorldCanvas";
import type { Scene } from "./world/World";

/* ==========================================================================
   Features: the app itself, then one point at a time. Each shows the thing
   happening rather than describing it.
   ========================================================================== */

export function FeaturesChapter() {
  return (
    <section id="features" aria-labelledby="features-title">
      <TheApp />
      <SignUp />
      <div className="grid lg:grid-cols-2">
        <OnThePhone />
        <DirectSwitch />
      </div>
      <Everything />
    </section>
  );
}

/** True once most of the element has been on screen. */
function useSeen<T extends HTMLElement>(amount = 0.5) {
  const ref = useRef<T>(null);
  return [ref, useInView(ref, { once: true, amount })] as const;
}

/* ---------------- The app: three real screens, standing up ---------------- */

const SHOTS = [
  { src: "/shots/home", alt: "hoppin’s chat list, with the conversation with Alex at the top.", className: "mt-24 max-sm:hidden lg:mt-40" },
  {
    src: "/shots/messages",
    alt: "A hoppin conversation with Alex: Alex’s messages on the left, yours in violet on the right.",
    className: "",
  },
  {
    src: "/shots/bluetooth-mesh",
    alt: "hoppin’s Bluetooth mesh screen, with Send over Bluetooth switched on and a drawing of a sealed message passing through two phones on its way.",
    className: "mt-14 lg:mt-24",
  },
];

function TheApp() {
  return (
    <div className="ground-lava gutter relative overflow-hidden border-b-4 border-foreground pt-24 sm:pt-32 lg:pt-40">
      <div className="grid gap-x-10 gap-y-14 lg:grid-cols-[1fr_1.15fr]">
        <h2 id="features-title" className="t-title max-w-[9ch] lg:pb-40">
          Simple to start. Honest all the way.
        </h2>
        <div className="flex h-92 justify-center gap-3 sm:h-112 sm:gap-5 lg:h-150 lg:justify-end">
          {SHOTS.map((shot, i) => (
            <Reveal key={shot.src} delay={i * 110} className={`w-44 shrink-0 sm:w-52 lg:w-[min(17rem,18vw)] ${shot.className}`}>
              <div className="device">
                <div className="device-screen">
                  {(["light", "dark"] as const).map((theme) => (
                    <Image
                      key={theme}
                      src={`${shot.src}-${theme}.webp`}
                      alt={shot.alt}
                      fill
                      sizes="(max-width: 1024px) 210px, 272px"
                      className={`object-cover object-top theme-${theme}-only`}
                    />
                  ))}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Sign-up: the code hops out of the text ----------------- */

const CODE = "482913";

function SignUp() {
  const [ref, seen] = useSeen<HTMLDivElement>(0.45);
  return (
    <div className="ground ground-lava gutter overflow-hidden py-20 sm:py-28 lg:py-36">
      <div className="grid gap-x-12 gap-y-5 lg:grid-cols-[1.5fr_1fr] lg:items-end">
        <h3 className="t-display max-w-[11ch]">One text message. That’s the sign-up.</h3>
        <p className="t-lead max-w-[38ch] lg:pb-2">
          Your number is your identity. Verify it once by SMS and the server signs a certificate for your keys. No
          password, no email, no profile to fill in.
        </p>
      </div>

      <div ref={ref} data-on={seen} aria-hidden className="relative mt-14 lg:mt-24">
        <p className="w-fit rounded-[1.6rem] rounded-bl-md bg-white px-5 py-3 text-[17px] font-medium text-[#141014] lg:text-[21px]">
          Your hoppin code is {CODE}
        </p>
        <div className="mt-8 grid grid-cols-6 gap-[1.6vw] text-center text-[15.5vw] font-[880] leading-[0.92] tracking-[-0.04em] [font-stretch:112%] lg:mt-10 lg:text-[14.6vw]">
          {CODE.split("").map((digit, i) => (
            <span key={i} className="border-b-[max(5px,0.6vw)] border-current pb-[0.04em]">
              <span className="code-digit" style={{ "--i": i } as React.CSSProperties}>
                {digit}
              </span>
            </span>
          ))}
        </div>
        <p className="stamp absolute bottom-[-3.6rem] right-[1vw] rounded-xl bg-violet px-4 py-2.5 text-[17px] font-extrabold tracking-[-0.02em] text-white [font-stretch:120%] lg:bottom-auto lg:top-6 lg:px-7 lg:py-4 lg:text-[28px]">
          Certificate signed
        </p>
      </div>
    </div>
  );
}

/* ---------------- Stays on the phone ------------------------------------- */

function OnThePhone() {
  return (
    <div className="ground ground-ink gutter relative isolate flex flex-col items-center justify-between gap-14 overflow-hidden pt-20 lg:pr-[4vw] lg:pt-28">
      <SectionLava />
      <div className="w-full">
        <h3 className="t-title max-w-[10ch]">It all stays on your phone.</h3>
        <p className="t-lead mt-5 max-w-[40ch]">
          Messages, photos and contacts live on your iPhone and are left out of iCloud backups on purpose. Nobody else
          holds a copy, including us.
        </p>
      </div>
      <div className="-mb-7">
        <Pocket />
      </div>
    </div>
  );
}

/* ---------------- The switch, and what it costs --------------------------- */

const spot = (W: number, H: number, unit: number, x: number, tall: number, w: number) => ({ x: W * x, top: H - H * tall, w: unit * w });

const DELIVERY: Scene[] = [
  {
    tone: "teal",
    road: "relay",
    quick: true,
    route: ["you", "alex"],
    phones: ({ W, H, unit }) => ({ you: spot(W, H, unit, 0.15, 0.36, 0.21), alex: spot(W, H, unit, 0.85, 0.44, 0.21) }),
  },
  {
    tone: "violet",
    road: "relay",
    quick: true,
    route: ["you", "den", "alex"],
    phones: ({ W, H, unit }) => ({ you: spot(W, H, unit, 0.15, 0.36, 0.21), alex: spot(W, H, unit, 0.85, 0.44, 0.21) }),
  },
];

/** The same heights as the room left for it below the text. */
const deliveryHeight = () => (window.innerWidth >= 1024 ? 420 : window.innerWidth >= 640 ? 380 : 300);

function DirectSwitch() {
  const [on, setOn] = useState(true);
  return (
    <div className={`ground ${on ? "" : "ground-violet ground-stage"} relative flex flex-col justify-between overflow-hidden pt-20 lg:pt-28`}>
      <WorldCanvas scenes={DELIVERY} scene={on ? 0 : 1} rabbit={1.45} stage={deliveryHeight} />
      <div className="pointer-events-none relative px-[max(1.25rem,4.4vw)] lg:pl-[4vw]">
        <h3 className="t-title max-w-[11ch]">Every switch says what it costs.</h3>
        <div className="mt-8 flex items-center gap-5">
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-labelledby="direct-delivery-label"
            aria-describedby="direct-delivery-cost"
            onClick={() => setOn(!on)}
            className="pointer-events-auto relative h-14 w-26 shrink-0 cursor-pointer rounded-full bg-ink"
          >
            <span
              className={`absolute left-1.5 top-1.5 h-11 w-11 rounded-full bg-on-ink transition-transform duration-300 ease-[cubic-bezier(0.34,1.5,0.5,1)] ${on ? "translate-x-12" : ""}`}
            />
          </button>
          <span id="direct-delivery-label" className="text-[1.25rem] font-bold leading-tight tracking-[-0.02em]">
            Deliver directly when possible
          </span>
        </div>
        <p id="direct-delivery-cost" aria-live="polite" className="t-lead mt-6 min-h-[6em] max-w-[40ch] sm:min-h-[4.5em]">
          {on
            ? "Messages go straight to the other phone when it can be reached. The people you message learn your network address: roughly your city and provider."
            : "Everything goes through the relay, which sees your address instead."}
        </p>
      </div>
      {/* Room for the scene, which stands on the bottom of the canvas. */}
      <div aria-hidden className="h-75 sm:h-95 lg:h-105" />
    </div>
  );
}

/* ---------------- Everything else ---------------------------------------- */

const EVERYDAY = [
  "Photos.",
  "Groups of up to 32.",
  "Replies.",
  "Read receipts, optional.",
  "A Face ID lock.",
  "Translation on your phone.",
  "Delete for everyone.",
  "Delete your account.",
];

function Everything() {
  const [ref, seen] = useSeen<HTMLUListElement>(0.3);
  return (
    <div className="ground ground-lava gutter py-24 sm:py-32 lg:py-40">
      <h3 className="t-head">And everything else you’d expect.</h3>
      <ul ref={ref} data-on={seen} className="t-display mt-8 leading-[1.02]! text-pretty! lg:mt-12">
        {EVERYDAY.map((text) => (
          <li key={text} className="phrase inline">
            <HopWords>{text}</HopWords>{" "}
          </li>
        ))}
      </ul>
    </div>
  );
}
