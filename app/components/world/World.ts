import { Lava, type Tone } from "./lava";
import { Hopper, Spring, onThemeChange, runWhileVisible, type Point } from "./rabbit";

/* ==========================================================================
   The world a message travels through, drawn on one canvas.

   It stands on the app's lava (lava.ts), and so does every phone's screen.
   Over that, three things, always drawn the same way so any scene reads at a
   glance: the road is a tint of its own colour, the phones are ink, and the
   message (the rabbit, its trail, the rings where it lands) is the grey of the
   logo's rabbit: dark on light, light on dark.

   A scene says which phones stand where, which way the message goes and what
   the road looks like. Changing scene moves the same phones to their new
   places on springs, floods the lava with the new colour from wherever the
   rabbit is, and sends the rabbit back to the start, so the whole story is one
   continuous picture.
   ========================================================================== */

export type { Tone };
export type PhoneId = "you" | "alex" | "a" | "b" | "c" | "d" | "e";
/** "den" is the big locker at the relay; "edge" is just off the left of the picture. */
export type Stop = PhoneId | "den" | "edge";

export type View = {
  W: number;
  H: number;
  floor: number;
  wide: boolean;
  /** What phone widths are measured in. */
  unit: number;
  /** The strip the story plays in: all of the width, or the right-hand half
      when the text needs the left one (an iPhone on its side). */
  left: number;
  span: number;
  /** Grows everything that stands on the floor on tall, wide-ish screens. */
  lift: number;
};
export type Spot = { x: number; top: number; w: number };

/** What the scene stands on, which it colours and dents. In the canvas's own
    pixels. */
export type Ground = {
  flood: (tone: Tone, x: number, y: number) => void;
  push: (x: number, y: number, power: number) => void;
};

export type Scene = {
  tone: Tone;
  /** Where the phones stand. Any that isn't listed sinks out of sight. */
  phones: (view: View) => Partial<Record<PhoneId, Spot>>;
  route: Stop[];
  road?: "house" | "globe" | "mesh" | "relay";
  /** What shows up on the last phone, and what it says underneath. */
  message?: string;
  note?: string[];
  /** The phones in between can be switched off with a tap. */
  tappable?: boolean;
  /** The relay passes it straight on: no night, and Alex is there all along. */
  quick?: boolean;
};

type Phone = {
  id: PhoneId;
  x: Spring;
  top: Spring;
  w: Spring;
  dip: Spring;
  /** 1 while switched on. Drives the screen and the Bluetooth range. */
  power: Spring;
  /** The message bubble on its screen. */
  bubble: Spring;
  /** The padlock's bounce when a sealed message lands. */
  lock: Spring;
  off: boolean;
};

const IDS: PhoneId[] = ["a", "b", "c", "d", "e", "you", "alex"];
const WHITE = "#ffffff";
const TRAIL_LIFE = 2.4;

/* The relay's scene runs on a clock, in hours from midnight on Monday: the
   message arrives on Monday afternoon and Alex is back on Tuesday morning. */
const SENT = 14;
const COLLECTED = 32;
/** The wait, in seconds. */
const WAIT = 5;
const SUNSET = 20;
const SUNRISE = 30;

const ease = (u: number) => 1 - Math.pow(1 - Math.min(1, u), 3);

export class World {
  private ctx: CanvasRenderingContext2D;
  /** How far down the canvas the scene starts, when it has more than its own
      height to itself (`stage`). */
  private above = 0;
  private view: View = { W: 1, H: 1, floor: 1, wide: true, unit: 1, left: 0, span: 1, lift: 1 };
  private shades = { pink: "", teal: "", blue: "" };
  private sky = { sun: "#ff9d2e", moon: WHITE, off: "#35313b" };
  private lockers = { wall: WHITE, hole: "#f0cdb4" };
  private message = "#141014";
  private frame = "#141014";
  private island = "#141014";
  private ink = "#141014";
  private lines = WHITE;
  private frost = "transparent";
  private bubbles = { out: "#5a30d6", onOut: WHITE, in: WHITE, onIn: "#141014" };
  private font = "sans-serif";

  private index = 0;
  /** What the phones' screens show: the app's own background. */
  private wallpaper: Lava;
  private phones: Phone[];
  private roads = { house: new Spring(0, 90, 15), globe: new Spring(0, 90, 15), mesh: new Spring(0, 90, 15), relay: new Spring(0, 90, 15) };
  /** The relay is a wall of lockers, as at a station; the message gets the big
      one in the middle. aim() measures it to fit between the phones. */
  private wall = { x: 0, w: 1, top: 0, gap: 5, size: 17, head: 30, rows: 1, side: 1, door: { w: 1, h: 1 }, small: 1 };
  /** That locker's door, 0 open to 1 shut, and the padlock on it. */
  private door = new Spring(1, 240, 21);
  private seal = new Spring(0, 300, 15);
  private leftAt = -9;
  private rabbit = new Hopper();
  private at: Stop | null = null;
  private pause = 0.9;
  /** How much of the wait for Alex has gone by, 0 to 1. */
  private night = 0;
  private hour = SENT;
  private time = 0;
  private trail: { x: number; y: number; born: number }[] = [];
  private rings: { x: number; y: number; t: number }[] = [];
  private cleanup: (() => void)[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private scenes: Scene[],
    private options: { floor?: number; still?: boolean; start?: number; rabbit?: number; beside?: boolean; stage?: (width: number) => number; ground?: Ground } = {},
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.index = options.start ?? 0;
    this.wallpaper = new Lava(document.documentElement, "home", options.still);
    this.wallpaper.resize(180, 390);
    this.phones = IDS.map((id) => ({
      id,
      x: new Spring(0, 110, 17),
      top: new Spring(0, 120, 15),
      w: new Spring(0, 110, 18),
      dip: new Spring(0, 320, 13),
      power: new Spring(1, 140, 16),
      bubble: new Spring(0, 260, 17),
      lock: new Spring(0, 300, 12),
      off: false,
    }));
    this.readColors();
    this.resize();
    // Everything starts below the floor and climbs in, one phone after another.
    this.aim();
    for (const phone of this.phones) {
      phone.x.snap();
      phone.w.snap();
      phone.top.x = this.view.H * (1.1 + (phone.x.x / this.view.W) * 0.5);
    }
    if (options.still) this.freeze();

    const resizing = new ResizeObserver(() => {
      this.resize();
      this.aim();
      for (const phone of this.phones) {
        phone.x.snap();
        phone.w.snap();
        if (this.time > 1) phone.top.snap();
      }
      if (options.still) this.freeze();
      this.draw();
    });
    resizing.observe(canvas);
    this.cleanup.push(
      () => resizing.disconnect(),
      onThemeChange(() => {
        this.wallpaper.readColors();
        this.readColors();
        this.draw();
      }),
    );
    if (!options.still) this.cleanup.push(runWhileVisible(canvas, (dt) => this.tick(dt), () => this.draw()));
    // Text drawn before the web font arrives would keep the fallback's shapes.
    document.fonts?.ready.then(() => this.draw());
  }

  destroy() {
    this.cleanup.forEach((stop) => stop());
  }

  private get scene() {
    return this.scenes[this.index];
  }

  /** The relay's scene goes from dusk to night and back while it waits. */
  private get tone(): Tone {
    const dark = this.scene.tone === "dusk" && !this.scene.quick && this.hour > SUNSET - 0.6 && this.hour < SUNRISE + 0.4;
    return dark ? "night" : this.scene.tone;
  }

  private phone(id: PhoneId) {
    return this.phones.find((p) => p.id === id)!;
  }

  setScene(index: number) {
    if (index === this.index) return;
    this.index = index;
    const { rabbit, view } = this;
    this.options.ground?.flood(this.scene.tone, rabbit.visible ? rabbit.x : view.W / 2, (rabbit.visible ? rabbit.y : view.floor) + this.above);
    this.night = 0;
    this.hour = SENT;
    this.leftAt = -9;
    for (const phone of this.phones) {
      phone.off = false;
      phone.bubble.to = 0;
    }
    this.aim();
    if (this.options.still) {
      this.freeze();
      this.draw();
      return;
    }
    // Mid-story, the rabbit bounds back to the start; inside a phone it stays put.
    const start = this.scene.route[0];
    if (rabbit.visible && start !== "edge") {
      this.at = start;
      this.pause = 0.25;
      rabbit.hop(() => this.point(start), { height: view.H * 0.16, time: 0.75, onLand: () => this.land(start) });
    } else {
      rabbit.visible = false;
      this.at = null;
      this.pause = 0.5;
    }
  }

  /** Is there something to tap at this point of the canvas? */
  hit(x: number, fromTop: number) {
    if (!this.scene.tappable) return null;
    const y = fromTop - this.above;
    const found = this.phones.find(
      (p) => p.id !== "you" && p.id !== "alex" && this.scene.route.includes(p.id) && Math.abs(x - p.x.x) < p.w.x / 2 + 6 && y > p.top.x - 12 && y < this.view.floor,
    );
    return found?.id ?? null;
  }

  /** Switch a phone off (or back on); the message goes round it. */
  toggle(id: PhoneId) {
    const phone = this.phone(id);
    phone.off = !phone.off;
    this.aim();
    if (phone.off && this.rabbit.airborne && this.at === id) {
      const next = this.next(id) ?? "you";
      this.at = next;
      this.rabbit.redirect(() => this.point(next));
    }
  }

  // ------------------------------------------------------------- layout --

  private resize() {
    const { width, height } = this.canvas.getBoundingClientRect();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(1, width);
    const H = Math.max(1, this.options.stage?.(W) ?? height);
    this.above = Math.max(0, height - H);
    this.canvas.width = Math.round(W * ratio);
    this.canvas.height = Math.round(Math.max(1, height) * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const wide = W / H > 1.1;
    const half = !!this.options.beside && wide && H < 500;
    const [left, span] = half ? [W * 0.45, W * 0.55] : [0, W];
    this.view = {
      W,
      H,
      floor: H - (this.options.floor ?? 0),
      wide,
      unit: Math.min(half ? span * 1.25 : W, H * 1.65),
      left,
      span,
      lift: !wide && W >= 640 && !this.scene.quick ? 1.45 : 1,
    };
  }

  /** Send every phone and road to where this scene wants them. */
  private aim() {
    const spots = this.scene.phones(this.view);
    if (this.scene.road === "relay" && spots.you && spots.alex) this.measureWall(spots.you, spots.alex);
    for (const phone of this.phones) {
      const spot = spots[phone.id];
      if (spot) {
        phone.x.to = spot.x;
        phone.w.to = spot.w;
        phone.top.to = phone.off ? this.view.floor - 26 : spot.top;
      } else {
        phone.top.to = this.view.H + 60;
      }
      phone.power.to = phone.off || (phone.id === "alex" && this.scene.road === "relay" && !this.scene.quick && this.night < 0.8) ? 0 : 1;
    }
    for (const name of ["house", "globe", "mesh", "relay"] as const) this.roads[name].to = this.scene.road === name ? 1 : 0;
  }

  private get rabbitHeight() {
    const { W, H, wide } = this.view;
    return (this.options.rabbit ?? 1) * (wide ? Math.min(118, H * 0.125) : Math.min(84, W * 0.165));
  }

  /** Lockers between the two phones: one big enough for the rabbit, and as many
      smaller ones around it as there is room for. */
  private measureWall(you: Spot, alex: Spot) {
    const { H, floor, wide } = this.view;
    const from = you.x + you.w / 2;
    const to = alex.x - alex.w / 2;
    const big = this.rabbitHeight;
    const gap = Math.max(4, big * 0.07);
    const door = { w: big * 1.16, h: big * 1.22 };
    const room = to - from - big * 0.5 - door.w - gap * 2;
    const count = room >= 4 * (door.w * 0.8 + gap) ? 2 : 1;
    const side = Math.max(door.w * 0.3, Math.min(door.w * 0.8, room / 2 / count - gap));
    const small = door.w * 0.46;
    const rows = wide && H >= 500 ? 2 : 1;
    const size = wide ? Math.max(17, H * 0.032) : 16;
    const head = size * (this.roomy ? 2.75 : 1.85);
    const w = door.w + gap * 2 + count * 2 * (side + gap);
    this.wall = { x: (from + to) / 2, w, top: floor - gap - door.h - rows * (small + gap) - head, gap, size, head, rows, side, door, small };
  }

  /** Room for a second line on the lockers. */
  private get roomy() {
    return this.view.wide && this.view.H > 480;
  }

  private globe() {
    const { H, floor, wide, left, span, lift } = this.view;
    const r = span * (wide ? 0.44 : 0.66);
    return { x: left + span * 0.5, y: floor - H * (wide ? 0.31 : 0.2 * lift) + r, r };
  }

  private point(stop: Stop): Point {
    const { floor } = this.view;
    if (stop === "den") return { x: this.wall.x, y: floor - this.wall.gap * 1.3 };
    if (stop === "edge") return { x: -this.rabbitHeight, y: floor };
    const phone = this.phone(stop);
    return { x: phone.x.x, y: phone.top.x + phone.dip.x };
  }

  // -------------------------------------------------------------- story --

  /** The next stop that is still switched on, or null if the way is cut. */
  private next(from: Stop): Stop | null {
    const { route } = this.scene;
    const rest = route.slice(route.indexOf(from) + 1);
    const between = rest.slice(0, -1).filter((s) => s === "den" || s === "edge" || !this.phone(s).off);
    if (between.length) return between[0];
    // Bluetooth has a range: with nobody left to carry it, it waits with you.
    if (this.scene.road === "mesh" && from === "you") return null;
    return rest[rest.length - 1] ?? null;
  }

  private land(stop: Stop) {
    if (stop === "edge") return;
    const p = this.point(stop);
    this.rings.push({ ...p, t: 0 });
    this.options.ground?.push(p.x, p.y + this.above, 0.42);
    if (stop === "den") return;
    const phone = this.phone(stop);
    phone.dip.v += 230;
    phone.lock.v += 9;
    if (stop === "you" && this.scene.route[0] === "you") phone.bubble.to = 1;
  }

  /** Decide what the rabbit does now that it is free. */
  private act() {
    const { rabbit, scene } = this;
    const high = this.rabbitHeight;
    const last = scene.route[scene.route.length - 1] as PhoneId;

    if (this.at === null) {
      const start = scene.route[0];
      this.phone(last).bubble.to = 0;
      this.at = start;
      if (start === "edge") {
        rabbit.place(() => this.point("edge"));
        return;
      }
      // Out of your phone: from inside it, up over its top edge.
      this.phone(start as PhoneId).bubble.to = 0;
      if (scene.road === "relay") {
        this.night = 0;
        this.hour = SENT;
        this.aim();
      }
      rabbit.place(() => {
        const p = this.point(start);
        return { x: p.x, y: p.y + high * 1.25 };
      });
      rabbit.behind = true;
      rabbit.hop(() => this.point(start), { height: high * 0.9, time: 0.5, behind: true, onLand: () => this.land(start) });
      this.pause = 0.35;
      return;
    }

    if (this.at === last) {
      // Delivered: it drops into the phone, and the message opens there.
      const phone = this.phone(last);
      rabbit.hop(
        () => {
          const p = this.point(last);
          return { x: p.x, y: p.y + high * 1.3 };
        },
        {
          height: high * 0.75,
          time: 0.42,
          behind: true,
          onLand: () => {
            rabbit.visible = false;
            phone.bubble.to = 1;
            phone.dip.v += 160;
          },
        },
      );
      this.at = null;
      this.pause = 3;
      return;
    }

    if (this.at === "den" && this.night < 1) return; // still waiting for Alex

    const from = this.at;
    const next = this.next(from);
    if (!next) {
      this.pause = 0.4;
      return;
    }
    if (from === "den") this.leftAt = this.time;
    this.leap(next);
    if (next === last || next === "den") this.pause = 0.12;
  }

  private leap(next: Stop) {
    const { rabbit, scene } = this;
    const a = { x: rabbit.x, y: rabbit.y };
    const b = this.point(next);
    let height = Math.max(this.rabbitHeight * 0.75, Math.abs(b.x - a.x) * 0.3 + Math.abs(b.y - a.y) * 0.25);
    let time = 0.34 + Math.sqrt(height) * 0.03;
    const clear = (top: number, room: number) => (a.y + b.y) / 2 - (top - this.rabbitHeight * room);
    if (scene.road === "globe") {
      const globe = this.globe();
      height = clear(globe.y - globe.r, 0.75);
      time = 1.5;
    } else if (scene.road === "relay" && this.at !== "den" && next !== "den") {
      height = clear(this.wall.top, 0.5); // straight over the relay
      time = 1.15;
    } else if (scene.road === "relay") {
      height = Math.max(height, Math.abs(b.y - a.y) * 0.5 + this.rabbitHeight);
      time = 0.85;
    }
    this.at = next;
    rabbit.hop(() => this.point(next), { height, time, onLand: () => this.land(this.at ?? next) });
  }

  private tick(dt: number) {
    this.time += dt;
    for (const p of this.phones) {
      p.x.step(dt);
      p.top.step(dt);
      p.w.step(dt);
      p.dip.step(dt);
      p.power.step(dt);
      p.bubble.step(dt);
      p.lock.step(dt);
    }
    Object.values(this.roads).forEach((s) => s.step(dt));
    // The door stands open for the message to come and go, and is locked while
    // it is in there.
    const inside = this.at === "den" && this.rabbit.free;
    const passing = (this.at === "den" && (!inside || this.night > 0.95)) || this.time - this.leftAt < 0.7;
    this.door.to = passing ? 0 : 1;
    this.seal.to = inside && !passing && this.door.x > 0.8 ? 1 : 0;
    this.door.step(dt);
    this.seal.step(dt);

    for (const ring of this.rings) ring.t += dt / 0.7;
    this.rings = this.rings.filter((r) => r.t < 1);
    this.trail = this.trail.filter((d) => this.time - d.born < TRAIL_LIFE);

    if (this.at === "den" && this.rabbit.free && this.night < 1) {
      const before = this.night;
      this.night = Math.min(1, this.night + dt / (this.scene.quick ? 0.8 : WAIT));
      if (before < 0.8 && this.night >= 0.8) this.aim(); // Alex is back
    }
    if (this.scene.road === "relay" && !this.scene.quick) {
      const before = this.tone;
      if (this.night > 0 && this.night < 1) this.hour = SENT + (COLLECTED - SENT) * this.night;
      else if (this.night === 1) this.hour = Math.min(SENT + 24, this.hour + dt * 1.6);
      if (this.tone !== before) {
        const low = this.orb(before === "night" ? this.hour : SUNSET);
        this.options.ground?.flood(this.tone, low.x, low.y + this.above);
      }
    }

    this.rabbit.update(dt);
    if (this.rabbit.airborne && !this.rabbit.behind) {
      const x = this.rabbit.x;
      const y = this.rabbit.y - this.rabbitHeight * 0.3;
      const last = this.trail[this.trail.length - 1];
      if (!last || Math.hypot(last.x - x, last.y - y) > 17) this.trail.push({ x, y, born: this.time });
    }
    if (this.pause > 0 && (this.rabbit.free || !this.rabbit.visible)) this.pause -= dt;
    if (this.pause <= 0 && (this.rabbit.free || !this.rabbit.visible)) this.act();
  }

  /** Reduced motion: one still frame, with the whole route drawn in. */
  private freeze() {
    this.night = 1;
    this.hour = COLLECTED + 2;
    this.aim();
    for (const p of this.phones) [p.x, p.top, p.w, p.power].forEach((s) => s.snap());
    Object.values(this.roads).forEach((s) => s.snap());
    this.door.snap(0);
    this.seal.snap(0);
    const { route } = this.scene;
    for (const p of this.phones) p.bubble.snap(p.id === route[0] || p.id === route[route.length - 1] ? 1 : 0);
    this.trail = [];
    route.slice(0, -1).forEach((stop, i) => {
      const from = this.point(stop);
      this.rabbit.place(() => from);
      this.at = stop;
      const to = this.point(route[i + 1]);
      let height = Math.max(this.rabbitHeight * 0.75, Math.abs(to.x - from.x) * 0.3 + Math.abs(to.y - from.y) * 0.25);
      if (this.scene.road === "globe") height = (from.y + to.y) / 2 - (this.globe().y - this.globe().r - this.rabbitHeight * 0.75);
      const dots = Math.max(6, Math.round(Math.hypot(to.x - from.x, height * 2) / 18));
      for (let d = 1; d < dots; d++) {
        const u = d / dots;
        this.trail.push({
          x: from.x + (to.x - from.x) * u,
          y: from.y + (to.y - from.y) * u - 4 * height * u * (1 - u) - this.rabbitHeight * 0.3,
          born: this.time,
        });
      }
      if (i === 0) this.still = { from, to, height };
    });
    if (this.still) this.rabbit.pose(this.still.from, this.still.to, this.still.height, 0.5);
  }
  private still: { from: Point; to: Point; height: number } | null = null;

  // ------------------------------------------------------------ drawing --

  private readColors() {
    const css = getComputedStyle(this.canvas);
    const read = (name: string) => css.getPropertyValue(name).trim();
    this.shades = { pink: read("--road-pink"), teal: read("--road-teal"), blue: read("--road-blue") };
    this.message = read("--message");
    this.sky = { sun: read("--sun"), moon: read("--moon"), off: read("--screen-off") };
    this.lockers = { wall: read("--lockers"), hole: read("--locker-hole") };
    this.frame = read("--phone");
    this.island = read("--island");
    this.ink = read("--on-screen");
    this.lines = read("--road-lines");
    this.frost = read("--frost");
    this.bubbles = { out: read("--bubble-out"), onOut: WHITE, in: read("--bubble-in"), onIn: read("--on-screen") };
    this.font = css.fontFamily;
  }

  private box(x: number, y: number, w: number, h: number, r: number) {
    this.ctx.beginPath();
    this.ctx.roundRect(x, y, w, h, r);
  }

  private draw() {
    const { ctx, view, message } = this;
    const { W, H } = view;
    ctx.clearRect(0, 0, W, H + this.above);
    ctx.save();
    ctx.translate(0, this.above);

    this.drawMesh();
    this.drawGlobe();
    this.drawHouse();
    this.drawRelay();

    for (const dot of this.trail) {
      const left = this.options.still ? 1 : 1 - (this.time - dot.born) / TRAIL_LIFE;
      ctx.fillStyle = message;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 3.4 * Math.min(1, left * 1.6), 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.rabbit.behind) this.rabbit.draw(ctx, this.rabbitHeight, message);
    for (const phone of this.phones) this.drawPhone(phone);

    for (const ring of this.rings) {
      ctx.strokeStyle = message;
      ctx.lineCap = "round";
      for (const lag of [0, 0.22]) {
        const u = ring.t - lag;
        if (u <= 0) continue;
        ctx.lineWidth = 6 * (1 - u) * (1 - u);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, this.rabbitHeight * (0.5 + ease(u) * 0.75), Math.PI * 1.14, Math.PI * 1.86);
        ctx.stroke();
      }
    }
    if (this.at !== "den") this.drawDoor();
    if (!this.rabbit.behind) this.rabbit.draw(ctx, this.rabbitHeight, message);
    if (this.at === "den") this.drawDoor();
    ctx.restore();
  }

  private drawPhone(phone: Phone) {
    const { ctx, view } = this;
    const w = phone.w.x;
    const y = phone.top.x + phone.dip.x;
    if (y > view.H + 20 || w < 4) return;
    const x = phone.x.x - w / 2;
    const h = Math.max(w * 2.1, view.H - y + 40);
    const edge = w * 0.05;
    const main = phone.id === "you" || phone.id === "alex";

    ctx.fillStyle = this.frame;
    this.box(x, y, w, h, w * 0.17);
    ctx.fill();

    ctx.save();
    this.box(x + edge, y + edge, w - edge * 2, h, w * 0.125);
    ctx.clip();
    ctx.fillStyle = this.sky.off;
    ctx.fillRect(x, y, w, h);
    if (main) this.drawName(phone, x + edge, y + edge, w - edge * 2, "#8d8699");
    ctx.globalAlpha = Math.max(0, Math.min(1, phone.power.x));
    this.wallpaper.draw(ctx, x, y, w, h);
    if (!main) {
      // Someone else's phone: the message is in there, but behind frosted glass.
      ctx.fillStyle = this.frost;
      ctx.fillRect(x, y, w, h);
    }
    if (main) this.drawScreen(phone, x + edge, y + edge, w - edge * 2);
    else this.drawLock(phone.x.x, y + w * 0.72, w * 0.36 * (1 + phone.lock.x * 0.5));
    ctx.restore();

    ctx.fillStyle = this.island;
    this.box(phone.x.x - w * 0.14, y + edge * 2, w * 0.28, w * 0.075, w);
    ctx.fill();
  }

  /** Whose phone it is; dimmed, it still shows on a phone that is off. */
  private drawName(phone: Phone, x: number, y: number, w: number, color: string) {
    const { ctx } = this;
    ctx.fillStyle = color;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.font = `850 expanded ${w * 0.2}px ${this.font}`;
    ctx.fillText(phone.id === "you" ? "You" : "Alex", x + w * 0.085, y + w * 0.4);
  }

  /** What a phone that is on shows: its name, and the message once it is there. */
  private drawScreen(phone: Phone, x: number, y: number, w: number) {
    const { ctx, scene } = this;
    const pad = w * 0.085;
    this.drawName(phone, x, y, w, this.ink);

    const grow = Math.max(0, phone.bubble.x);
    if (grow < 0.02) return;
    const arriving = phone.id === scene.route[scene.route.length - 1];
    const text = arriving ? (scene.message ?? "On my way.") : "On my way.";
    let size = Math.max(11, w * 0.082);
    ctx.font = `650 ${size}px ${this.font}`;
    // On a small phone the words shrink until the whole bubble fits the screen.
    const room = (w - pad * 2) / (ctx.measureText(text).width + size * 1.7);
    if (room < 1) {
      size *= room;
      ctx.font = `650 ${size}px ${this.font}`;
    }
    const bw = Math.min(w - pad * 2, ctx.measureText(text).width + size * 1.7);
    const bh = size * 2.3;
    const by = y + w * 0.5;
    const corner = arriving ? x + pad : x + w - pad;
    ctx.save();
    ctx.translate(corner, by);
    ctx.scale(grow, grow);
    ctx.fillStyle = arriving ? this.bubbles.in : this.bubbles.out;
    ctx.beginPath();
    if (arriving) ctx.roundRect(0, 0, bw, bh, [bh * 0.18, bh / 2, bh / 2, bh / 2]);
    else ctx.roundRect(-bw, 0, bw, bh, [bh / 2, bh * 0.18, bh / 2, bh / 2]);
    ctx.fill();
    ctx.fillStyle = arriving ? this.bubbles.onIn : this.bubbles.onOut;
    ctx.fillText(text, (arriving ? 0 : -bw) + size * 0.85, bh / 2 + size * 0.35);
    ctx.restore();

    if (arriving && scene.note && w > 150) {
      const small = Math.max(13, w * 0.066);
      ctx.font = `500 ${small}px ${this.font}`;
      ctx.fillStyle = this.ink;
      ctx.globalAlpha *= Math.min(1, grow) * 0.72;
      scene.note.forEach((line, i) => ctx.fillText(line, x + pad, by + bh + small * (1.7 + i * 1.35)));
    }
  }

  private drawLock(x: number, y: number, w: number) {
    const { ctx } = this;
    ctx.fillStyle = ctx.strokeStyle = this.ink;
    ctx.lineWidth = w * 0.17;
    ctx.beginPath();
    ctx.arc(x, y - w * 0.2, w * 0.27, Math.PI, 0);
    ctx.lineTo(x + w * 0.27, y);
    ctx.moveTo(x - w * 0.27, y - w * 0.2);
    ctx.lineTo(x - w * 0.27, y);
    ctx.stroke();
    this.box(x - w / 2, y - w * 0.06, w, w * 0.78, w * 0.18);
    ctx.fill();
  }

  /** Bluetooth: how far each phone that is switched on can reach. */
  private drawMesh() {
    const p = this.roads.mesh.x;
    if (p < 0.01) return;
    const { ctx, view } = this;
    ctx.fillStyle = this.shades.blue;
    for (const phone of this.phones) {
      const r = view.span * (view.wide ? 0.105 : 0.2) * p * phone.power.x;
      if (r <= 0 || phone.top.x > view.H) continue;
      ctx.beginPath();
      ctx.arc(phone.x.x, phone.top.x + phone.dip.x * 0.4, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** The internet: a turning globe between the two of you. */
  private drawGlobe() {
    const p = this.roads.globe.x;
    if (p < 0.01) return;
    const { ctx, view } = this;
    const { x, y: rest, r } = this.globe();
    const y = rest + (1 - p) * view.H * 0.6;
    ctx.fillStyle = this.shades.teal;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.lines;
    ctx.lineWidth = view.wide ? 4 : 3;
    for (let i = 0; i < 7; i++) {
      const across = Math.cos(((this.time * 0.05 + i / 7) % 1) * Math.PI);
      ctx.beginPath();
      ctx.ellipse(x, y, Math.abs(across) * r, r, 0, across > 0 ? -Math.PI / 2 : Math.PI / 2, across > 0 ? Math.PI / 2 : (Math.PI * 3) / 2);
      ctx.stroke();
    }
    for (const lat of [0.32, 0.72, 1.08]) {
      ctx.beginPath();
      ctx.ellipse(x, y - r * Math.sin(lat), r * Math.cos(lat), r * Math.cos(lat) * 0.16, 0, 0, Math.PI);
      ctx.stroke();
    }
  }

  /** The same Wi-Fi: one roof over both phones, and the signal under it. */
  private drawHouse() {
    const p = this.roads.house.x;
    if (p < 0.01) return;
    const { ctx, view } = this;
    const { W, H, floor, wide, lift } = view;
    const drop = (1 - p) * H;
    const left = wide ? W * 0.475 : W * 0.05;
    const right = wide ? W * 0.975 : W * 0.95;
    const mid = (left + right) / 2;
    const peak = (wide ? H * 0.12 : H * (lift > 1 ? 0.34 : 0.44)) + drop;
    const eaves = (wide ? H * 0.42 : H * (lift > 1 ? 0.49 : 0.57)) + drop;
    const round = wide ? 26 : 15;
    ctx.fillStyle = this.shades.pink;
    ctx.beginPath();
    ctx.moveTo(left, floor + drop + 60);
    ctx.arcTo(left, eaves, mid, peak, round);
    ctx.arcTo(mid, peak, right, eaves, round * 1.6);
    ctx.arcTo(right, eaves, right, floor + drop + 60, round);
    ctx.lineTo(right, floor + drop + 60);
    ctx.fill();

    // The Wi-Fi fan counts up while the message is on its way.
    const size = wide ? Math.min(W * 0.055, H * 0.09) : W * 0.07;
    const base = eaves + (wide ? H * 0.06 : -H * 0.005);
    const lit = this.rabbit.airborne ? Math.floor(this.time * 9) % 4 : 3;
    ctx.lineCap = "round";
    ctx.lineWidth = size * 0.3;
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = ctx.fillStyle = i < lit || i === 0 ? this.lines : this.shades.pink;
      ctx.beginPath();
      if (i === 0) {
        ctx.arc(mid, base, size * 0.24, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.arc(mid, base, size * 0.72 * i, Math.PI * 1.25, Math.PI * 1.75);
        ctx.stroke();
      }
    }
  }

  /** Where the sun is at some hour, or, twelve hours on, the moon. Both come up
      from behind the lockers and go down before Alex's phone. */
  private orb(hour: number) {
    const { H, floor, wide, left, span, lift } = this.view;
    const r = wide ? H * 0.046 : H * 0.03;
    const turn = ((((hour % 24) - 6 + 24) % 24) / 14) * Math.PI;
    const low = floor + r * 1.6;
    const high = H * (wide ? 0.2 : lift > 1 ? 0.42 : 0.47);
    return { x: left + span * ((wide ? 0.665 : 0.6) - Math.cos(turn) * (wide ? 0.115 : 0.12)), y: low - Math.sin(turn) * (low - high), r };
  }

  /** The sun and the moon over the relay, and what time it is by them. */
  private drawSky(drop: number) {
    const { ctx, view, hour } = this;
    const { H, floor, W, wide } = view;
    const dark = Math.max(0, Math.min(1, (hour - SUNSET + 0.4) / 1.6, (SUNRISE + 0.6 - hour) / 1.6));
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, floor);
    ctx.clip();

    if (dark > 0) {
      ctx.fillStyle = this.sky.moon;
      const { x } = this.orb(13);
      const spread = wide ? H * 0.26 : W * 0.3;
      const top = wide ? H * 0.12 : H * 0.42;
      for (const [sx, sy, size] of [[-0.95, 0.3, 2.2], [-0.62, 0.02, 1.6], [-0.4, 0.55, 1.8], [0.02, -0.04, 1.5], [0.46, 0.34, 2.4], [0.7, 0.04, 1.7], [0.98, 0.5, 1.6]]) {
        ctx.globalAlpha = dark * (0.65 + 0.35 * Math.sin(this.time * 2 + sx * 9));
        ctx.beginPath();
        ctx.arc(x + sx * spread, top + sy * H * 0.2 + drop, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    const sun = this.orb(hour);
    if (sun.y < floor + sun.r) {
      const y = sun.y + drop;
      ctx.fillStyle = ctx.strokeStyle = this.sky.sun;
      ctx.beginPath();
      ctx.arc(sun.x, y, sun.r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineCap = "round";
      ctx.lineWidth = sun.r * 0.2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + this.time * 0.25;
        ctx.moveTo(sun.x + Math.cos(a) * sun.r * 1.06, y + Math.sin(a) * sun.r * 1.06);
        ctx.lineTo(sun.x + Math.cos(a) * sun.r * 1.36, y + Math.sin(a) * sun.r * 1.36);
      }
      ctx.stroke();
    }
    // The moon keeps to the hours the sun is down: 19:00 to 07:00.
    const moon = this.orb(6 + ((hour - 19) / 12) * 14);
    const up = hour > 19 && hour < 31;
    if (up) {
      // A crescent: a disc with a bite out of it, the bite's edge going back.
      const { x, r } = moon;
      const y = moon.y + drop;
      ctx.fillStyle = this.sky.moon;
      ctx.beginPath();
      const [lean, bite, gap] = [-0.44, 0.8, 0.465];
      const outer = Math.acos((gap * gap + 1 - bite * bite) / (2 * gap));
      const inner = Math.PI - Math.acos((gap * gap + bite * bite - 1) / (2 * gap * bite));
      ctx.arc(x, y, r, lean + outer, lean - outer);
      ctx.arc(x + Math.cos(lean) * gap * r, y + Math.sin(lean) * gap * r, r * bite, lean - inner, lean + inner, true);
      ctx.fill();
    }

    const by = up && moon.y < sun.y ? moon : sun;
    const size = wide ? Math.max(15, H * 0.021) : 13;
    const minutes = Math.round((hour % 1) * 6) * 10;
    const clock = `${hour < 24 ? "Mon" : "Tue"} ${String((Math.floor(hour) + (minutes === 60 ? 1 : 0)) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    ctx.fillStyle = this.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = `800 expanded ${size}px ${this.font}`;
    const line = by.y + by.r * 1.5 + size * 1.25;
    ctx.globalAlpha = Math.max(0, Math.min(1, (this.wall.top - line) / 14)); // gone before it touches the lockers
    ctx.fillText(clock, by.x, line + drop);
    ctx.restore();
  }

  /** How far the lockers still have to come up out of the floor. */
  private get sunk() {
    return (1 - this.roads.relay.x) * (this.view.floor - this.wall.top + 60);
  }

  /** Later: a wall of lockers that keeps the message, and the day going by
      until Alex is back. Whatever is in the others is locked, too. */
  private drawRelay() {
    if (this.roads.relay.x < 0.01) return;
    const { ctx, view, wall } = this;
    const { x, w, gap, size, head, rows, side, door, small } = wall;
    const drop = this.sunk;
    if (!this.scene.quick && this.scene.road === "relay") this.drawSky(drop);

    const left = x - w / 2;
    const top = wall.top + drop;
    const foot = view.floor + drop;
    ctx.fillStyle = this.lockers.wall;
    this.box(left, top, w, foot - top + 60, gap * 2.2);
    ctx.fill();

    ctx.fillStyle = this.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = `850 expanded ${size}px ${this.font}`;
    ctx.fillText("Relay", x, top + size * 1.38);
    if (this.roomy) {
      ctx.font = `550 ${size * 0.54}px ${this.font}`;
      ctx.fillText(this.seal.x > 0.5 ? "Holding your sealed message" : "Holding nothing of yours", x, top + size * 2.15);
    }

    // The small doors, as one shape: the same frosted glass as a stranger's phone.
    const count = Math.round((w - door.w - gap * 2) / 2 / (side + gap));
    const doors: { x: number; y: number; w: number; h: number; locked: boolean }[] = [];
    for (let row = 0; row <= rows; row++) {
      const h = row === 0 ? door.h : small;
      const y = foot - gap - door.h - row * (small + gap);
      let at = left + gap;
      for (let i = -count; i <= count; i++) {
        const width = i === 0 ? door.w : side;
        if (row > 0 || i !== 0) doors.push({ x: at, y, w: width, h, locked: (i * 7 + row * 5 + 20) % 4 < 2 });
        at += width + gap;
      }
    }
    ctx.save();
    ctx.beginPath();
    for (const d of doors) ctx.roundRect(d.x, d.y, d.w, d.h, gap * 1.1);
    ctx.clip();
    this.wallpaper.draw(ctx, left, top + head, w, foot - top - head);
    ctx.fillStyle = this.frost;
    ctx.fillRect(left, top, w, foot - top);
    ctx.restore();
    for (const d of doors) {
      const lock = Math.min(d.w, d.h, small) * 0.34;
      if (d.locked) this.drawLock(d.x + d.w / 2, d.y + d.h / 2 - lock * 0.085, lock);
      else this.drawHandle(d.x + d.w, d.y + d.h / 2, 0.4);
    }

    ctx.fillStyle = this.lockers.hole;
    this.box(x - door.w / 2, foot - gap - door.h, door.w, door.h, gap * 1.1);
    ctx.fill();
  }

  /** On a door that isn't locked, just inside its right edge. */
  private drawHandle(right: number, y: number, alpha: number) {
    const { ctx, wall } = this;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.ink;
    this.box(right - wall.gap * 2, y - wall.gap * 0.9, wall.gap * 0.6, wall.gap * 1.8, wall.gap);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** The big locker's door, hinged on the left. The rabbit shows through it. */
  private drawDoor() {
    if (this.roads.relay.x < 0.01) return;
    const { ctx, view, wall } = this;
    const { x, gap, door } = wall;
    const left = x - door.w / 2;
    const top = view.floor + this.sunk - gap - door.h;
    const shut = Math.max(0.07, Math.min(1, this.door.x));
    ctx.save();
    this.box(left, top, door.w * shut, door.h, gap * 1.1);
    ctx.clip();
    ctx.globalAlpha = 0.45;
    this.wallpaper.draw(ctx, left, top, door.w, door.h);
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.frost;
    ctx.fillRect(left, top, door.w, door.h);
    ctx.restore();
    const lock = door.w * 0.3 * Math.max(0, this.seal.x);
    if (lock > 1) this.drawLock(x, top + door.h * 0.5, lock);
    else if (shut > 0.5) this.drawHandle(left + door.w * shut, top + door.h * 0.5, 0.4);
  }
}
