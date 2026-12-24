"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowCounterClockwiseIcon, PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { HopMark } from "./HopMark";
import HopWords from "./HopWords";
import WorldCanvas from "./WorldCanvas";
import { usePrefersReducedMotion, useTrackProgress } from "./motion";
import { runWhileVisible } from "./world/rabbit";
import type { Scene, Tone, View } from "./world/World";

/* ==========================================================================
   The journey of one message

   The hero is the first frame of a pinned scene. Scrolling closes the roads a
   message can take one by one, and the message (the rabbit) finds the next:
   the same Wi-Fi, the internet, Bluetooth, and at last the relay. The picture
   is World.ts; this file says where the phones stand in each scene.

   Left alone, the story turns its own pages: each stage has a time, the bar of
   roads fills as it passes, and then the page scrolls itself on to the next.
   Scrolling, touching or typing holds the clock, and there is a pause button.

   Every stage's copy is in the DOM from the start (stacked in one grid cell
   and faded, not mounted and unmounted), so screen readers and crawlers get
   the whole story in order and the layout never jumps.
   ========================================================================== */

/** The bar of roads at the bottom, which the phones stand on (h-14). */
const BAR = 56;

/** A phone at a fraction of the width, standing a fraction of the height tall. */
const at = (v: View, x: number, tall: number, w: number) => ({
  x: v.left + v.span * x,
  top: v.floor - v.H * tall * v.lift,
  w: v.unit * w,
});

const SCENES: Scene[] = [
  {
    tone: "home",
    route: ["you", "a", "b", "c", "d", "alex"],
    tappable: true,
    note: ["Sealed on your phone,", "opened on this one."],
    phones: (v) =>
      v.wide
        ? {
            you: at(v, 0.1, 0.17, 0.125),
            a: at(v, 0.245, 0.1, 0.072),
            b: at(v, 0.385, 0.2, 0.082),
            c: at(v, 0.52, 0.13, 0.068),
            d: at(v, 0.665, 0.31, 0.088),
            alex: at(v, 0.86, 0.47, 0.165),
          }
        : {
            you: at(v, 0.15, 0.12, 0.21),
            a: at(v, 0.365, 0.07, 0.12),
            b: at(v, 0.555, 0.15, 0.13),
            alex: at(v, 0.82, 0.24, 0.27),
          },
  },
  {
    tone: "pink",
    route: ["you", "alex"],
    road: "house",
    note: ["Straight from your phone.", "No server in between."],
    phones: (v) =>
      v.wide
        ? // The house fills the right-hand half already, so measure across it all.
          { you: at({ ...v, left: 0, span: v.W }, 0.59, 0.27, 0.15), alex: at({ ...v, left: 0, span: v.W }, 0.855, 0.42, 0.165) }
        : { you: at(v, 0.23, 0.13, 0.24), alex: at(v, 0.77, 0.22, 0.27) },
  },
  {
    tone: "teal",
    route: ["you", "alex"],
    road: "globe",
    note: ["Straight across.", "The relay never saw it."],
    phones: (v) =>
      v.wide
        ? { you: at(v, 0.13, 0.19, 0.13), alex: at(v, 0.875, 0.34, 0.15) }
        : { you: at(v, 0.14, 0.12, 0.21), alex: at(v, 0.84, 0.19, 0.25) },
  },
  {
    tone: "blue",
    route: ["you", "a", "b", "c", "d", "e", "alex"],
    road: "mesh",
    tappable: true,
    note: ["Carried by strangers.", "None could read it."],
    phones: (v) =>
      v.wide
        ? {
            you: at(v, 0.085, 0.16, 0.12),
            a: at(v, 0.21, 0.1, 0.07),
            b: at(v, 0.33, 0.2, 0.078),
            c: at(v, 0.455, 0.12, 0.066),
            d: at(v, 0.585, 0.25, 0.082),
            e: at(v, 0.715, 0.36, 0.076),
            alex: at(v, 0.88, 0.46, 0.155),
          }
        : {
            you: at(v, 0.13, 0.1, 0.2),
            a: at(v, 0.32, 0.055, 0.11),
            b: at(v, 0.47, 0.13, 0.115),
            c: at(v, 0.625, 0.075, 0.11),
            alex: at(v, 0.84, 0.21, 0.25),
          },
  },
  {
    tone: "dusk",
    route: ["you", "den", "alex"],
    road: "relay",
    note: ["Collected.", "The relay has nothing left."],
    phones: (v) =>
      v.wide
        ? { you: at(v, 0.12, 0.19, 0.125), alex: at(v, 0.88, 0.44, 0.16) }
        : { you: at(v, 0.12, 0.1, 0.2), alex: at(v, 0.87, 0.19, 0.24) },
  },
];

/** `seconds`: long enough for the message to arrive and the words to be read. */
const STAGES: { id: string; road?: string; tone: Tone; seconds: number; title: string; body: string }[] = [
  {
    id: "intro",
    tone: "home",
    seconds: 9,
    title: "Messages that find a way.",
    body: "Encrypted on your iPhone, then sent by whichever road is open: your Wi-⁠Fi, the internet, or Bluetooth.",
  },
  {
    id: "wifi",
    road: "Same Wi-⁠Fi",
    tone: "pink",
    seconds: 9,
    title: "On the same Wi-⁠Fi",
    body: "Your phones find each other and talk directly. The message never leaves the network, so there is nothing for a server to hold.",
  },
  {
    id: "internet",
    road: "Internet",
    tone: "teal",
    seconds: 7,
    title: "Across the internet",
    body: "When both phones can be reached, hoppin sends the message straight from one to the other. The relay never sees it.",
  },
  {
    id: "bluetooth",
    road: "No signal",
    tone: "blue",
    seconds: 10,
    title: "With no signal at all",
    body: "Texts hop between nearby hoppin phones over Bluetooth until one reaches Alex. Nobody on the way can open them. Tap a phone to switch it off.",
  },
  {
    id: "relay",
    road: "Later",
    tone: "dusk",
    seconds: 13,
    title: "When Alex is offline",
    body: "The relay holds the sealed message until Alex’s phone collects it, then deletes it. It keeps nothing for more than seven days, and it can never read it.",
  },
];

/* Each stage after the first gets 60vh of scrolling. Tailwind needs literal
   class names, so the track height (4 x 60 = 240vh) and the #routes offset
   (0.3 of that, inside stage 1 of 5) are written out below. */

export default function Journey() {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const reduce = usePrefersReducedMotion();
  const progress = useRef(0);

  // Stage changes are the only thing that touches React state.
  useTrackProgress(track, (p) => {
    progress.current = p;
    setActive(Math.min(STAGES.length - 1, Math.floor(p * STAGES.length)));
  });

  const scrollToStage = (index: number) => {
    const el = track.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const travel = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + ((index + 0.5) / STAGES.length) * travel, behavior: reduce ? "auto" : "smooth" });
  };

  const { playing, ended, setPlaying } = useStoryClock(stage, active, () => progress.current < 1, scrollToStage, reduce);

  return (
    <section aria-label="How a hoppin message travels" className="pointer-events-none relative">
      {/* Without JavaScript nothing scrolls the story, so don't leave a tall
          empty track: collapse it to the hero. */}
      <noscript>
        <style>{`#journey-track{height:auto!important}#journey-track>div{position:relative!important}`}</style>
      </noscript>

      <div id="journey-track" ref={track} className="relative h-[calc(100svh+240vh)]">
        {/* Where /#routes lands: the scroll position that opens the first road. */}
        <div id="routes" aria-hidden className="pointer-events-none absolute left-0 top-[72vh] h-px w-px" />

        {/* svh, not dvh: dvh follows Safari's toolbar as it shrinks on scroll.
            z-[-1]: Safari colours its bars from a pinned box unless it is
            behind the page, and would keep the first colour it saw. */}
        <div
          ref={stage}
          className="ground pointer-events-auto sticky top-0 z-[-1] h-svh min-h-120 overflow-hidden flat:min-h-80"
        >
          <WorldCanvas scenes={SCENES} scene={active} floor={BAR} beside />

          <div className="gutter pointer-events-none absolute inset-x-0 top-[max(5.1rem,10svh)] grid flat:top-19 flat:right-[53%] lg:top-[11svh]">
            {STAGES.map((stage, i) => {
              const on = i === active;
              return (
                <div
                  key={stage.id}
                  data-on={on}
                  className={`col-start-1 row-start-1 transition-opacity ${on ? "duration-300" : "opacity-0 duration-150"}`}
                >
                  {i === 0 ? (
                    <>
                      <h1 className="t-poster max-w-[9ch] flat:max-w-none lg:max-w-[10ch]">
                        <HopWords>{stage.title}</HopWords>
                      </h1>
                      <p className="t-lead mt-4 max-w-[34ch] flat:mt-2.5 lg:mt-6 lg:max-w-[36ch]">{stage.body}</p>
                      <div className={`mt-5 flex flex-wrap gap-2.5 flat:mt-3.5 flat:flex-nowrap lg:mt-7 ${on ? "pointer-events-auto" : ""}`}>
                        <button type="button" onClick={() => scrollToStage(1)} className="btn btn-quiet btn-timed" tabIndex={on ? 0 : -1}>
                          How it travels
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <h2 className="t-title max-w-[9ch] lg:text-[clamp(3rem,min(6.4vw,12svh),7.5rem)]!">
                        <HopWords>{stage.title}</HopWords>
                      </h2>
                      <p className="t-lead mt-4 max-w-[36ch] flat:mt-2.5 lg:mt-6">{stage.body}</p>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          <nav aria-label="Ways a message travels" className="absolute inset-x-0 bottom-0 flex h-14 bg-(--bar)">
            <div className="relative flex-1">
              <ol className="grid h-full grid-cols-4">
                {STAGES.map((stage, i) =>
                  stage.road ? (
                    <li key={stage.id}>
                      <button
                        type="button"
                        onClick={() => scrollToStage(i)}
                        aria-current={i === active ? "step" : undefined}
                        data-state={i === active ? "open" : i < active ? "closed" : "ahead"}
                        className="road"
                        style={{ "--road": `var(--c-${stage.tone})`, "--i": i - 1 } as React.CSSProperties}
                      >
                        <span>{stage.road}</span>
                        <span aria-hidden className="road-fill">
                          {stage.road}
                        </span>
                      </button>
                    </li>
                  ) : null,
                )}
              </ol>
              <div aria-hidden className="road-rail">
                <HopMark className="road-rabbit" />
              </div>
            </div>
            {!reduce && (
              <button
                type="button"
                className="road-pause"
                aria-label={ended ? "Play the story again" : playing ? "Pause the story" : "Play the story"}
                onClick={() => {
                  if (ended) scrollToStage(1);
                  setPlaying(ended || !playing);
                }}
              >
                {ended ? <ArrowCounterClockwiseIcon weight="bold" /> : playing ? <PauseIcon weight="fill" /> : <PlayIcon weight="fill" />}
              </button>
            )}
          </nav>
        </div>
      </div>
    </section>
  );
}

/** How long scrolling, a touch or a key holds the clock, in milliseconds. */
const HOLD = 2500;

/** Counts each stage's seconds and then calls `goTo` with the next one. What it
    shows goes straight into CSS variables, not through React. On the bar:
    --tip, how far along the four roads (0 to 4), and --up and --facing, the
    small rabbit on the end of it. On the hero's button: --lead, how much of the
    first stage's time is gone. */
function useStoryClock(
  stage: React.RefObject<HTMLDivElement | null>,
  active: number,
  pinned: () => boolean,
  goTo: (index: number) => void,
  still: boolean,
) {
  const [playing, setPlaying] = useState(true);
  const [ended, setEnded] = useState(false);
  const clock = useRef({ stage: 0, gone: 0, tip: 0, dt: 0, asked: false, heldUntil: 0 });
  // The latest of what the loop reads, so that it need not start over.
  const now = useRef({ active, playing, pinned, goTo });
  useEffect(() => {
    now.current = { active, playing, pinned, goTo };
  });

  useEffect(() => {
    const el = stage.current;
    if (!el || !still) return;
    // Nothing moves by itself: the road you are on is simply filled in.
    el.querySelector("nav")?.style.setProperty("--tip", String(active));
  }, [stage, still, active]);

  useEffect(() => {
    const el = stage.current;
    if (!el || still) return;
    const c = clock.current;
    const bar = el.querySelector("nav");
    const button = el.querySelector<HTMLElement>(".btn-timed");
    let held = false;
    const shown: Record<string, string> = {};
    const show = (on: HTMLElement | null, name: string, value: string) => {
      if (shown[name] !== value) on?.style.setProperty(name, value);
      shown[name] = value;
    };

    const tick = (dt: number) => {
      const { active, playing, goTo } = now.current;
      const { seconds } = STAGES[active];
      const last = active === STAGES.length - 1;
      if (c.stage !== active) {
        Object.assign(c, { stage: active, gone: 0, asked: false });
        setEnded(false);
      }
      if (held) {
        // Never turn the page the moment someone lets go of it.
        if (!last) c.gone = Math.min(c.gone, seconds - 2);
        c.asked = false;
      } else if (playing) c.gone = Math.min(seconds, c.gone + dt);
      if (c.gone >= seconds && !c.asked) {
        c.asked = true;
        if (last) setEnded(true);
        else goTo(active + 1);
      }

      c.dt += dt;
    };

    const draw = () => {
      const { active } = now.current;
      const { seconds } = STAGES[active];
      // One hop a second: forward in the air, still on the ground.
      const at = Math.min(c.gone, seconds - 0.001);
      const air = Math.min(1, (at % 1) / 0.5);
      const along = (Math.floor(at) + air * air * (3 - 2 * air)) / seconds;
      const target = active === 0 ? 0 : active - 1 + along;
      const behind = target - c.tip;
      c.tip += behind * (1 - Math.exp(-c.dt * 11));
      c.dt = 0;
      const leap = Math.min(1, Math.abs(behind) / 0.4);
      show(bar, "--tip", c.tip.toFixed(4));
      show(bar, "--up", `${(-(active === 0 ? 0 : 4 * air * (1 - air)) * 9 - leap * 20).toFixed(1)}px`);
      show(bar, "--facing", behind < -0.03 ? "-1" : "1");
      show(button, "--lead", active === 0 ? (c.gone / seconds).toFixed(4) : "0");

      const focus = document.activeElement;
      held =
        performance.now() < c.heldUntil ||
        !now.current.pinned() ||
        !!document.querySelector('[role="dialog"]') ||
        // Someone going through it by keyboard sets their own pace.
        (!!focus && el.contains(focus) && focus.matches(":focus-visible:not(.road-pause)"));
    };

    const hold = (event: Event) => {
      const button = event.target instanceof Element && event.target.closest("button");
      if (button && event.type !== "wheel" && event.type !== "touchmove") return;
      c.heldUntil = performance.now() + HOLD;
    };
    const events = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
    for (const name of events) window.addEventListener(name, hold, { passive: true });
    const stop = runWhileVisible(el, tick, draw);
    return () => {
      stop();
      for (const name of events) window.removeEventListener(name, hold);
    };
  }, [stage, still]);

  return { playing, ended, setPlaying };
}
