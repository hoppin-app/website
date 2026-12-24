"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import {
  ArrowUpIcon,
  BatteryFullIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CellSignalFullIcon,
  CheckCircleIcon,
  CheckIcon,
  MicrophoneIcon,
  PlusIcon,
  TranslateIcon,
  TrashIcon,
  WifiHighIcon,
} from "@phosphor-icons/react";
import HopWords from "./HopWords";
import { SectionLava } from "./LavaCanvas";
import { usePrefersReducedMotion } from "./motion";
import { Hopper, onThemeChange, runWhileVisible, type Point } from "./world/rabbit";

/* ==========================================================================
   Try it: a conversation in the app, on two pretend phones.

   What you write hops over to Alex's phone, and Alex (a few lines of script)
   writes back. The three things to try work from the list or on the phone
   itself, whichever you reach for. It is all text and CSS, with one canvas for
   the rabbit: lighter than one photo of the app, and nothing is sent anywhere.
   ========================================================================== */

type Line = {
  id: number;
  mine: boolean;
  text: string;
  /** What the app's translation shows for a line in Portuguese. */
  english?: string;
  status: "sent" | "delivered" | "read";
  /** It has reached the other phone. */
  there: boolean;
  deleted?: boolean;
  deletedThere?: boolean;
};
type Task = "say" | "translate" | "undo";

const OPENING: Line[] = [
  { id: 1, mine: false, text: "Are you on the train?", status: "read", there: true },
  { id: 2, mine: true, text: "Yes. No signal for an hour.", status: "read", there: true },
  { id: 3, mine: false, text: "And yet here you are. Say something else.", status: "read", there: true },
];
const HELLO = "Hello from the website";
const PORTUGUESE = { text: "Boa! Jantamos na quinta?", english: "Nice! Dinner on Thursday?" };
const ANSWERS: { text: string; english?: string }[] = [
  { text: "It hopped right over. Nobody on the way could read it." },
  PORTUGUESE,
  { text: "I only know three lines, I’m part of a web page. Real people are in the app." },
];

const TASKS: { id: Task; title: string; body: string }[] = [
  { id: "say", title: "Say something", body: "Write to Alex, or press here and we’ll type for you." },
  { id: "translate", title: "Translate it", body: "Alex slips into Portuguese. The app turns it into your language right on your phone." },
  { id: "undo", title: "Take it back", body: "Tap a message you sent. Delete for everyone removes it from both phones." },
];

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

export default function TryIt() {
  const [lines, setLines] = useState(OPENING);
  const [draft, setDraft] = useState("");
  const [translating, setTranslating] = useState(false);
  const [typing, setTyping] = useState(false);
  const [menu, setMenu] = useState<number | null>(null);
  const [done, setDone] = useState<Task[]>([]);
  const title = useRef<HTMLHeadingElement>(null);
  const seen = useInView(title, { once: true, amount: 0.6 });

  const still = usePrefersReducedMotion();
  const { stage, yours, theirs, carry } = useCourier(still);

  // What the script needs to know between renders.
  const ids = useRef(OPENING.length + 1);
  const answers = useRef(0);
  const scolded = useRef(false);
  const busy = useRef(false);
  const latest = useRef(lines);
  useEffect(() => {
    latest.current = lines;
  }, [lines]);

  const finish = (task: Task) => setDone((before) => (before.includes(task) ? before : [...before, task]));
  const change = (id: number, update: Partial<Line>) =>
    setLines((all) => all.map((line) => (line.id === id ? { ...line, ...update } : line)));
  const add = (line: Omit<Line, "id" | "status" | "there">) => {
    const id = ids.current++;
    setLines((all) => [...all, { ...line, id, status: "sent", there: false }]);
    return id;
  };

  /** Alex writes something, and it hops over to you. */
  const answer = async ({ text, english }: { text: string; english?: string }) => {
    setTyping(true);
    await pause(1100);
    setTyping(false);
    const id = ids.current++;
    // On Alex's phone at once; on yours when it lands.
    setLines((all) => [...all, { id, mine: false, text, english, status: "sent", there: false }]);
    await carry("theirs");
    change(id, { there: true, status: "read" });
  };

  const send = async (text: string) => {
    setDraft("");
    finish("say");
    const id = add({ mine: true, text });
    await carry("yours");
    change(id, { there: true, status: "delivered" });
    await pause(500);
    change(id, { status: "read" });
    const next = ANSWERS[answers.current];
    if (next) {
      answers.current++;
      await answer(next);
    }
  };

  const takeBack = async (id: number) => {
    setMenu(null);
    change(id, { deleted: true });
    finish("undo");
    await carry("yours");
    change(id, { deletedThere: true });
    if (scolded.current) return;
    scolded.current = true;
    await pause(300);
    await answer({ text: "I had already read it. But it’s gone from here too." });
  };

  /** Type it out letter by letter, as you would. */
  const type = async (text: string) => {
    for (let i = 1; i <= text.length; i++) {
      setDraft(text.slice(0, i));
      await pause(34);
    }
    await pause(260);
    await send(text);
  };

  /** The list does it for you; the phone shows how. */
  const run = async (task: Task) => {
    if (busy.current) return;
    busy.current = true;
    setMenu(null);
    // On a phone the list is above the pretend one: bring that into view.
    yours.current?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
    if (task === "say") await type(draft.trim() || HELLO);
    if (task === "translate") {
      if (!latest.current.some((line) => line.english)) {
        const at = ANSWERS.indexOf(PORTUGUESE);
        if (answers.current <= at) answers.current = at + 1;
        await answer(PORTUGUESE);
        await pause(900);
      }
      setTranslating((on) => !on);
      finish("translate");
    }
    if (task === "undo") {
      const last = () => latest.current.filter((line) => line.mine && !line.deleted).at(-1);
      if (!last()) await type(HELLO);
      await pause(50);
      const target = last();
      if (target) {
        setMenu(target.id);
        await pause(800);
        await takeBack(target.id);
      }
    }
    busy.current = false;
  };

  const translate = () => {
    setTranslating((on) => !on);
    if (lines.some((line) => line.english && line.there)) finish("translate");
  };

  return (
    <div className="ground ground-lava relative overflow-hidden">
      <div className="gutter grid gap-x-12 gap-y-20 pb-10 pt-24 sm:pt-32 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-x-16 lg:pb-14 lg:pr-[max(8vw,6rem)] lg:pt-44">
        <div>
          <h2 ref={title} id="features-title" className="t-title max-w-[9ch]">
            <HopWords on={seen}>Go on, send one.</HopWords>
          </h2>
          <p className="t-lead mt-4 max-w-[36ch] lg:mt-6">
            Two pretend phones, and Alex is a script. Nothing you write leaves this page.
          </p>

          <ul className="mt-7 flex flex-wrap gap-2 lg:mt-12 lg:block lg:max-w-[28rem]">
            {TASKS.map((task) => {
              const ticked = done.includes(task.id);
              return (
                <li key={task.id} className="lg:border-t-[3px] lg:border-foreground lg:last:border-b-[3px]">
                  <button type="button" onClick={() => run(task.id)} data-done={ticked} className="task">
                    <span aria-hidden className="task-tick">
                      <CheckIcon weight="bold" />
                    </span>
                    <span>
                      <span className="block text-[1.0625rem] font-bold tracking-[-0.015em] lg:text-[1.625rem] lg:font-[850] lg:leading-none lg:tracking-[-0.024em] lg:[font-stretch:125%]">
                        {task.title}
                        {ticked && <span className="sr-only"> (done)</span>}
                      </span>
                      <span className="mt-2 block text-[1.0625rem] leading-snug text-muted max-lg:sr-only">{task.body}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative z-1 flex items-end justify-start sm:justify-center lg:justify-end">
          <figure className="relative z-1">
            <Phone ref={yours} name="Alex" className="mock-yours" translating={translating} onTranslate={translate}>
              <Thread role="log" aria-label="Conversation with Alex, who is a script">
                {lines
                  .filter((line) => line.mine || line.there)
                  .map((line, i, all) => (
                    <Bubble
                      key={line.id}
                      line={line}
                      mine={line.mine}
                      deleted={line.deleted}
                      translated={translating}
                      status={line.mine && !all.slice(i + 1).some((later) => later.mine) ? line.status : undefined}
                      open={menu === line.id}
                      onOpen={line.mine && !line.deleted ? () => setMenu(menu === line.id ? null : line.id) : undefined}
                      onDelete={() => takeBack(line.id)}
                    />
                  ))}
                {typing && (
                  <p className="mock-bubble mock-typing" aria-label="Alex is typing">
                    <span />
                    <span />
                    <span />
                  </p>
                )}
              </Thread>
              <form
                className="mock-composer"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (draft.trim()) send(draft.trim());
                }}
              >
                <span aria-hidden className="mock-round">
                  <PlusIcon weight="bold" />
                </span>
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={90}
                  placeholder="Message"
                  aria-label="Message to Alex"
                  autoComplete="off"
                  enterKeyHint="send"
                  className="mock-field"
                />
                <button type="submit" aria-label="Send" disabled={!draft.trim()} className="mock-round" data-ready={!!draft.trim()}>
                  {draft.trim() ? <ArrowUpIcon weight="bold" /> : <MicrophoneIcon weight="fill" />}
                </button>
              </form>
            </Phone>
            <figcaption className="mt-3 text-center text-[0.9375rem] font-bold">Your phone</figcaption>
          </figure>

          <figure aria-hidden className="-ml-5 sm:ml-8 lg:ml-10">
            <Phone ref={theirs} name="You" className="mock-theirs">
              <Thread>
                {lines
                  .filter((line) => !line.mine || line.there)
                  .map((line) => (
                    <Bubble key={line.id} line={line} mine={!line.mine} deleted={line.deletedThere} />
                  ))}
              </Thread>
            </Phone>
            <figcaption className="mt-3 text-center text-[0.9375rem] font-bold">Alex’s phone</figcaption>
          </figure>
        </div>
      </div>
      <canvas ref={stage} aria-hidden className="pointer-events-none absolute inset-0 z-2 h-full w-full" />
    </div>
  );
}

/* ---------------- The phones ---------------------------------------------- */

function Phone({
  ref,
  name,
  className,
  translating = false,
  onTranslate,
  children,
}: {
  ref: React.Ref<HTMLDivElement>;
  /** Who this phone is talking to. */
  name: string;
  className: string;
  translating?: boolean;
  onTranslate?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div ref={ref} className={`mock ${className}`}>
      <div className="mock-screen app-screen">
        <SectionLava />
        <div aria-hidden className="mock-status">
          <span>09:41</span>
          <span className="mock-island" />
          <span className="flex items-center gap-[1cqw]">
            <CellSignalFullIcon weight="fill" />
            <WifiHighIcon weight="bold" />
            <BatteryFullIcon weight="fill" />
          </span>
        </div>
        <div className="mock-header">
          <span aria-hidden className="mock-round">
            <CaretLeftIcon weight="bold" />
          </span>
          <span className="mock-who">
            <span aria-hidden>{name[0]}</span>
            <span>
              {name} <CaretRightIcon aria-hidden weight="bold" />
            </span>
          </span>
          {onTranslate ? (
            <button type="button" aria-label="Translate" aria-pressed={translating} onClick={onTranslate} className="mock-round" data-ready={translating}>
              <TranslateIcon weight={translating ? "bold" : "regular"} />
            </button>
          ) : (
            <span className="mock-round">
              <TranslateIcon />
            </span>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

/** The messages. Once they fill the screen, the newest stays in view. */
function Thread({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.dataset.full = String(el.scrollHeight > el.clientHeight + 1);
    el.scrollTop = el.scrollHeight;
  });
  return (
    <div ref={ref} className="mock-thread" {...props}>
      <span aria-hidden className="mock-day">
        Today
      </span>
      {children}
    </div>
  );
}

function Bubble({
  line,
  mine,
  deleted = false,
  translated = false,
  status,
  open = false,
  onOpen,
  onDelete,
}: {
  line: Line;
  mine: boolean;
  deleted?: boolean;
  translated?: boolean;
  status?: Line["status"];
  open?: boolean;
  onOpen?: () => void;
  onDelete?: () => void;
}) {
  const inEnglish = translated && !!line.english;
  const content = deleted ? (
    <i className="flex items-center gap-[1.6cqw] opacity-80">
      <TrashIcon aria-hidden /> This message was deleted
    </i>
  ) : (
    <>
      <span lang={line.english && !inEnglish ? "pt" : undefined}>{inEnglish ? line.english : line.text}</span>
      {inEnglish && <small>Translated</small>}
    </>
  );
  return (
    <div className="mock-line" data-mine={mine}>
      {onOpen ? (
        <button
          type="button"
          className="mock-bubble"
          aria-expanded={open}
          title="Delete for everyone"
          onClick={onOpen}
          onKeyDown={(event) => event.key === "Escape" && open && onOpen()}
        >
          {content}
        </button>
      ) : (
        <p key={`${deleted}${inEnglish}`} className="mock-bubble">
          {content}
        </p>
      )}
      {open && (
        <button type="button" className="mock-menu" onClick={onDelete}>
          Delete for everyone <TrashIcon aria-hidden />
        </button>
      )}
      {status && !deleted && (
        <span className="mock-tick" data-status={status}>
          <CheckCircleIcon aria-hidden weight={status === "sent" ? "regular" : "fill"} />
          <span className="sr-only">{status}</span>
        </span>
      )}
    </div>
  );
}

/* ---------------- The rabbit, between them -------------------------------- */

type Side = "yours" | "theirs";
type Trip = { from: Side; arrived: () => void };

const TRAIL_LIFE = 1.8;

/** Refs for the two phones and the canvas over them, and `carry(from)`: the
    rabbit climbs out of that phone, leaps to the other and drops into it, and
    the promise resolves. One trip at a time. */
function useCourier(still: boolean) {
  const stage = useRef<HTMLCanvasElement>(null);
  const yours = useRef<HTMLDivElement>(null);
  const theirs = useRef<HTMLDivElement>(null);
  const trips = useRef<Trip[]>([]);

  useEffect(() => {
    const canvas = stage.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || still) return;
    const rabbit = new Hopper();
    const phones = { yours: yours.current!, theirs: theirs.current! };
    const tops: Record<Side, Point> = { yours: { x: 0, y: 0 }, theirs: { x: 0, y: 0 } };
    let size = { w: 0, h: 0 };
    let high = 80;
    let color = "";
    let time = 0;
    let trip: Trip | null = null;
    let next: "leap" | "drop" | null = null;
    let trail: { x: number; y: number; born: number }[] = [];
    let rings: { x: number; y: number; t: number }[] = [];

    const readColor = () => {
      color = getComputedStyle(canvas).getPropertyValue("--message").trim();
    };
    const measure = () => {
      const frame = canvas.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      size = { w: frame.width, h: frame.height };
      canvas.width = Math.round(frame.width * ratio);
      canvas.height = Math.round(frame.height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      for (const side of ["yours", "theirs"] as const) {
        const box = phones[side].getBoundingClientRect();
        tops[side] = { x: box.left - frame.left + box.width / 2, y: box.top - frame.top };
      }
      high = Math.min(104, phones.yours.offsetWidth * 0.3);
    };
    readColor();
    measure();

    const land = (side: Side) => {
      rings.push({ ...tops[side], t: 0 });
      phones[side].animate([{ translate: "0 0" }, { translate: "0 9px" }, { translate: "0 -2px" }, { translate: "0 0" }], {
        duration: 320,
        easing: "ease-out",
      });
    };

    const act = () => {
      if (!trip) {
        trip = trips.current.shift() ?? null;
        if (!trip) return;
        const { from } = trip;
        rabbit.place(() => ({ x: tops[from].x, y: tops[from].y + high * 1.25 }));
        rabbit.behind = true;
        rabbit.hop(() => tops[from], { height: high * 0.9, time: 0.45, behind: true, onLand: () => land(from) });
        next = "leap";
        return;
      }
      const to: Side = trip.from === "yours" ? "theirs" : "yours";
      if (next === "leap") {
        const height = high * 0.8 + Math.abs(tops.yours.x - tops.theirs.x) * 0.2 + Math.abs(tops.yours.y - tops.theirs.y) * 0.25;
        rabbit.hop(() => tops[to], { height, time: 0.34 + Math.sqrt(height) * 0.03, onLand: () => land(to) });
        next = "drop";
      } else if (next === "drop") {
        const { arrived } = trip;
        rabbit.hop(() => ({ x: tops[to].x, y: tops[to].y + high * 1.3 }), {
          height: high * 0.7,
          time: 0.4,
          behind: true,
          onLand: () => {
            rabbit.visible = false;
            trip = null;
            next = null;
            arrived();
          },
        });
        next = null;
      }
    };

    const tick = (dt: number) => {
      time += dt;
      rabbit.update(dt);
      for (const ring of rings) ring.t += dt / 0.7;
      rings = rings.filter((ring) => ring.t < 1);
      trail = trail.filter((dot) => time - dot.born < TRAIL_LIFE);
      if (rabbit.airborne && !rabbit.behind) {
        const at = { x: rabbit.x, y: rabbit.y - high * 0.3 };
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(last.x - at.x, last.y - at.y) > 17) trail.push({ ...at, born: time });
      }
      if (rabbit.free || !rabbit.visible) {
        if (!trip || next) act();
      }
    };

    const draw = () => {
      // In CSS pixels, like everything drawn here: zoomed out, there are more of
      // those than canvas pixels, and the rest would never be wiped.
      ctx.clearRect(0, 0, size.w, size.h);
      if (!rabbit.visible && !trail.length && !rings.length) return;
      // Climbing out of a phone or dropping into one, it is behind the glass.
      canvas.style.zIndex = rabbit.visible && rabbit.behind ? "0" : "";
      ctx.fillStyle = ctx.strokeStyle = color;
      ctx.lineCap = "round";
      for (const dot of trail) {
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, 3.2 * Math.min(1, (1 - (time - dot.born) / TRAIL_LIFE) * 1.6), 0, Math.PI * 2);
        ctx.fill();
      }
      for (const ring of rings) {
        ctx.lineWidth = 6 * (1 - ring.t) ** 2;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, high * (0.5 + (1 - (1 - ring.t) ** 3) * 0.75), Math.PI * 1.14, Math.PI * 1.86);
        ctx.stroke();
      }
      rabbit.draw(ctx, high, color);
    };

    const resizing = new ResizeObserver(measure);
    resizing.observe(canvas);
    const stops = [() => resizing.disconnect(), onThemeChange(readColor), runWhileVisible(canvas, tick, draw)];
    return () => {
      stops.forEach((stop) => stop());
      // Whatever was still on its way arrives, so nothing waits forever.
      const waiting = trip ? [trip, ...trips.current] : trips.current;
      trips.current = [];
      waiting.forEach(({ arrived }) => arrived());
    };
  }, [still]);

  const carry = useCallback(
    (from: Side) =>
      new Promise<void>((arrived) => {
        if (still) setTimeout(arrived, 450);
        else trips.current.push({ from, arrived });
      }),
    [still],
  );
  return { stage, yours, theirs, carry };
}
