import { Lava, type Tone } from "./lava";
import { Hopper, Spring, onThemeChange, runWhileVisible, type Point } from "./rabbit";

/* ==========================================================================
   The world a message travels through, drawn on one canvas.

   It stands on the app's lava (lava.ts), and so does every phone's screen.
   Over that, three things, always drawn the same way so any scene reads at a
   glance: the road is a tint of its own colour, the phones are ink, and the
   message (the rabbit, its trail, the rings where it lands) is the violet of a
   message you send in the app, or white where it is dark.

   A scene says which phones stand where, which way the message goes and what
   the road looks like. Changing scene moves the same phones to their new
   places on springs, floods the lava with the new colour from wherever the
   rabbit is, and sends the rabbit back to the start, so the whole story is one
   continuous picture.
   ========================================================================== */

export type { Tone };
export type PhoneId = "you" | "alex" | "a" | "b" | "c" | "d" | "e";
/** "den" is the relay's burrow; "edge" is just off the left of the picture. */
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

type Colors = { shade: string; on: string; message: string };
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
const TONES: Tone[] = ["home", "pink", "teal", "blue", "lilac", "warm", "violet"];
const WHITE = "#ffffff";
const TRAIL_LIFE = 2.4;

const ease = (u: number) => 1 - Math.pow(1 - Math.min(1, u), 3);

export class World {
  private ctx: CanvasRenderingContext2D;
  /** How far down the canvas the scene starts, when it has more than its own
      height to itself (`stage`). */
  private above = 0;
  private view: View = { W: 1, H: 1, floor: 1, wide: true, unit: 1, left: 0, span: 1, lift: 1 };
  private colors = {} as Record<Tone, Colors>;
  private frame = "#141014";
  private ink = "#141014";
  private lines = WHITE;
  private frost = "transparent";
  private bubbles = { out: "#5a30d6", onOut: WHITE, in: WHITE, onIn: "#141014" };
  private font = "sans-serif";

  private index = 0;
  private lava: Lava;
  /** What the phones' screens show: the app's own background. */
  private wallpaper: Lava;
  private phones: Phone[];
  private roads = { house: new Spring(0, 90, 15), globe: new Spring(0, 90, 15), mesh: new Spring(0, 90, 15), relay: new Spring(0, 90, 15) };
  private den = new Spring(1, 160, 16);
  private rabbit = new Hopper();
  private at: Stop | null = null;
  private pause = 0.9;
  private night = 0;
  private time = 0;
  private trail: { x: number; y: number; born: number }[] = [];
  private rings: { x: number; y: number; t: number }[] = [];
  private cleanup: (() => void)[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private scenes: Scene[],
    private options: { floor?: number; still?: boolean; start?: number; rabbit?: number; beside?: boolean; stage?: (width: number) => number } = {},
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.index = options.start ?? 0;
    this.lava = new Lava(document.documentElement, this.scene.tone, options.still);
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
        this.lava.readColors();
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

  private phone(id: PhoneId) {
    return this.phones.find((p) => p.id === id)!;
  }

  setScene(index: number) {
    if (index === this.index) return;
    this.index = index;
    const { rabbit, view } = this;
    this.lava.flood(this.scene.tone, rabbit.visible ? rabbit.x : view.W / 2, (rabbit.visible ? rabbit.y : view.floor) + this.above);
    this.night = 0;
    this.den.to = 1;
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

  /** The cursor moving over it drags the lava along. */
  stir(x: number, y: number, dx: number, dy: number) {
    this.lava.stir(x, y, dx, dy);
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
    this.lava.resize(W, height);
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

  /** The relay's hill: middle, half its width, its top, and its door. */
  private hill() {
    const { H, floor, wide, left, span, lift } = this.view;
    const door = this.rabbitHeight * 1.32;
    return {
      x: left + span * (wide ? 0.5 : 0.47),
      half: span * (wide ? 0.21 : 0.29),
      top: floor - H * (this.scene.quick ? 0.52 : wide ? 0.34 : 0.25 * lift),
      door,
    };
  }

  private globe() {
    const { H, floor, wide, left, span, lift } = this.view;
    const r = span * (wide ? 0.44 : 0.66);
    return { x: left + span * 0.5, y: floor - H * (wide ? 0.31 : 0.2 * lift) + r, r };
  }

  private point(stop: Stop): Point {
    const { floor } = this.view;
    if (stop === "den") return { x: this.hill().x, y: floor - 6 };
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
    this.lava.push(p.x, p.y + this.above, 0.42);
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
      this.den.to = 1;
      if (scene.road === "relay") {
        this.night = 0;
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
    if (from === "den") this.den.to = 0; // collected, so the relay forgets it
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
      height = clear(this.hill().top, 0.6); // straight over the relay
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
    this.den.step(dt);

    this.lava.step(dt);
    for (const ring of this.rings) ring.t += dt / 0.7;
    this.rings = this.rings.filter((r) => r.t < 1);
    this.trail = this.trail.filter((d) => this.time - d.born < TRAIL_LIFE);

    if (this.at === "den" && this.rabbit.free && this.night < 1) {
      const before = this.night;
      this.night = Math.min(1, this.night + dt / (this.scene.quick ? 0.8 : 3.4));
      if (before < 0.8 && this.night >= 0.8) this.aim(); // Alex is back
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
    this.aim();
    for (const p of this.phones) [p.x, p.top, p.w, p.power].forEach((s) => s.snap());
    Object.values(this.roads).forEach((s) => s.snap());
    this.den.snap(1);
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
    for (const tone of TONES) {
      const dark = tone === "violet";
      this.colors[tone] = {
        shade: read(`--road-${tone}`),
        on: dark ? WHITE : read("--on-screen"),
        message: dark ? WHITE : read("--message"),
      };
    }
    this.frame = read("--phone");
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
    const { ctx, view, colors } = this;
    const { W, H } = view;
    this.lava.draw(ctx, 0, 0, W, H + this.above);
    ctx.save();
    ctx.translate(0, this.above);

    const tone = colors[this.scene.tone];
    this.drawMesh();
    this.drawGlobe();
    this.drawHouse();
    this.drawRelay();

    for (const dot of this.trail) {
      const left = this.options.still ? 1 : 1 - (this.time - dot.born) / TRAIL_LIFE;
      ctx.fillStyle = tone.message;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 3.4 * Math.min(1, left * 1.6), 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.rabbit.behind) this.rabbit.draw(ctx, this.rabbitHeight, tone.message);
    for (const phone of this.phones) this.drawPhone(phone);

    for (const ring of this.rings) {
      ctx.strokeStyle = tone.message;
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
    if (!this.rabbit.behind) this.rabbit.draw(ctx, this.rabbitHeight, tone.message);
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
    ctx.fillStyle = "#0c0a0e";
    ctx.fillRect(x, y, w, h);
    if (main) this.drawName(phone, x + edge, y + edge, w - edge * 2, "#625b66");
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

    ctx.fillStyle = this.frame;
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
    ctx.fillStyle = this.colors.blue.shade;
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
    const { ctx, view, colors } = this;
    const { x, y: rest, r } = this.globe();
    const y = rest + (1 - p) * view.H * 0.6;
    ctx.fillStyle = colors.teal.shade;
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
    const { ctx, view, colors } = this;
    const { W, H, floor, wide, lift } = view;
    const drop = (1 - p) * H;
    const left = wide ? W * 0.475 : W * 0.05;
    const right = wide ? W * 0.975 : W * 0.95;
    const mid = (left + right) / 2;
    const peak = (wide ? H * 0.12 : H * (lift > 1 ? 0.34 : 0.44)) + drop;
    const eaves = (wide ? H * 0.42 : H * (lift > 1 ? 0.49 : 0.57)) + drop;
    const round = wide ? 26 : 15;
    ctx.fillStyle = colors.pink.shade;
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
      ctx.strokeStyle = ctx.fillStyle = i < lit || i === 0 ? this.lines : colors.pink.shade;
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

  /** Later: a hill with a burrow, and the moon crossing until Alex is back. */
  private drawRelay() {
    const p = this.roads.relay.x;
    if (p < 0.01) return;
    const { ctx, view, colors } = this;
    const { H, floor, wide, left, span, lift } = view;
    const { x, half, top, door } = this.hill();
    const drop = (1 - p) * H * 0.8;

    const across = this.night;
    const moonX = left + span * (wide ? 0.52 + across * 0.44 : 0.3 + across * 0.62);
    const moonY = (wide ? H * 0.36 : H * (lift > 1 ? 0.5 : 0.62)) - Math.sin(across * Math.PI * 0.62) * H * (wide ? 0.2 : 0.13) + drop;
    if (!this.scene.quick) {
      ctx.fillStyle = "#cdbcff";
      ctx.beginPath();
      ctx.arc(moonX, moonY, wide ? H * 0.052 : H * 0.034, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = colors[this.scene.road === "relay" ? this.scene.tone : "violet"].shade;
    ctx.beginPath();
    ctx.moveTo(x - half * 1.35, floor + 60);
    ctx.bezierCurveTo(x - half * 0.85, floor + drop, x - half * 0.75, top + drop, x, top + drop);
    ctx.bezierCurveTo(x + half * 0.75, top + drop, x + half * 0.85, floor + drop, x + half * 1.35, floor + 60);
    ctx.fill();

    const open = Math.max(0, this.den.x);
    ctx.fillStyle = "#0d0818";
    ctx.beginPath();
    ctx.ellipse(x, floor + drop, door * 0.72 * Math.min(1, open * 1.2), door * open, 0, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = colors[this.scene.tone].on;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const size = wide ? Math.max(18, H * 0.034) : 17;
    const label = floor - door - size * (wide ? 1.55 : 0.75) + drop;
    ctx.font = `850 expanded ${size}px ${this.font}`;
    ctx.fillText("Relay", x, label);
    if (wide && H > 480) {
      ctx.font = `500 ${size * 0.52}px ${this.font}`;
      ctx.fillText(open > 0.5 && this.at === "den" ? "Holding 1 sealed message" : "Holding nothing", x, label + size * 0.85);
    }
  }
}
