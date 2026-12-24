/* ==========================================================================
   The app's lava, for the website.

   The same five blobs as the app's LavaBackground.swift: same colours, same
   sizes, same slow looping paths, so a page and a screenshot of the app are
   made of the same stuff. Two things are new. It can lean towards a colour
   (each road a message takes has one), which floods out from a point; and it
   can be pushed, so it gives way where the rabbit lands or the cursor stirs.

   It is painted at half size and scaled up: it is all soft edges, so nothing
   is lost. (Much smaller and the browser's own dithering shows as a grid.)
   Colours are the --lava-* tokens in globals.css, read from the element it
   belongs to.
   ========================================================================== */

export type Tone = "home" | "pink" | "teal" | "blue" | "lilac" | "warm" | "dusk" | "night";

type RGB = [number, number, number];
type Palette = { base: RGB; blobs: RGB[]; alpha: number; veil: string };

/** Radius is a fraction of the short side, the swing a fraction of the view. */
const BLOBS = [
  { radius: 0.55, period: 34, ratio: 0.63, phase: 0, dx: 0.35, dy: 0.38 },
  { radius: 0.45, period: 27, ratio: 0.81, phase: 2.1, dx: 0.4, dy: 0.33 },
  { radius: 0.38, period: 41, ratio: 1.27, phase: 4, dx: 0.3, dy: 0.42 },
  { radius: 0.5, period: 30, ratio: 0.52, phase: 5.3, dx: 0.38, dy: 0.3 },
  { radius: 0.32, period: 23, ratio: 1.12, phase: 1.2, dx: 0.33, dy: 0.4 },
];
/** How far the soft edge reaches either side of a blob's outline. */
const FEATHER = 0.3;
/** CSS pixels per painted pixel. */
const COARSE = 2;
/** Seconds. Floods run on the clock, not on frames: the text over them changes
    colour at once, so on a slow device the lava must not fall behind. */
const FLOOD_TIME = 1.15;

const mix = (a: RGB, b: RGB, u: number): RGB => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const css = ([r, g, b]: RGB, alpha = 1) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;
const hex = (value: string): RGB => {
  const n = parseInt(value.trim().slice(1), 16);
  if (Number.isNaN(n)) return [245, 242, 252]; // no stylesheet, no colours
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

type Layer = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };
const layer = (): Layer => {
  const canvas = document.createElement("canvas");
  return { canvas, ctx: canvas.getContext("2d")! };
};

export class Lava {
  private W = 1;
  private H = 1;
  private under = layer();
  private over = layer();
  private palettes = {} as Record<Tone, Palette>;
  private floods: { tone: Tone; x: number; y: number; start: number }[] = [];
  private born = performance.now();
  private painted = -Infinity;
  private give = BLOBS.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, swell: 0, vs: 0 }));

  constructor(
    private el: Element,
    private tone: Tone = "home",
    /** Held at one moment, for people who asked for less motion. */
    private still = false,
    /** Where it is shown, to paint straight onto; without one, `draw` copies
        it to wherever it is wanted. */
    target?: HTMLCanvasElement,
  ) {
    if (target) this.under = { canvas: target, ctx: target.getContext("2d", { alpha: false })! };
    this.readColors();
  }

  readColors() {
    const style = getComputedStyle(this.el);
    const read = (name: string) => style.getPropertyValue(name).trim();
    const home: Palette = {
      base: hex(read("--lava-base")),
      blobs: [1, 2, 3, 4, 5].map((i) => hex(read(`--lava-${i}`))),
      alpha: parseFloat(read("--lava-alpha")) || 0,
      veil: read("--lava-veil") || "transparent",
    };
    const lean = (tone: string): Palette => {
      const color = hex(read(`--lean-${tone}`));
      const pull = parseFloat(read("--lean-pull")) || 0;
      return { ...home, base: mix(home.base, color, pull * 0.55), blobs: home.blobs.map((c) => mix(c, color, pull)) };
    };
    this.palettes = {
      home,
      pink: lean("pink"),
      teal: lean("teal"),
      blue: lean("blue"),
      lilac: lean("lilac"),
      warm: lean("warm"),
      dusk: lean("dusk"),
      night: lean("night"),
    };
    this.painted = -Infinity;
  }

  resize(W: number, H: number) {
    this.W = Math.max(1, W);
    this.H = Math.max(1, H);
    for (const { canvas } of [this.under, this.over]) {
      canvas.width = Math.max(24, Math.ceil(this.W / COARSE));
      canvas.height = Math.max(24, Math.ceil(this.H / COARSE));
    }
    this.painted = -Infinity;
  }

  /** Lean towards a colour, spreading from a point (the middle if none). */
  flood(tone: Tone, x = this.W / 2, y = this.H / 2) {
    const now = this.floods[this.floods.length - 1]?.tone ?? this.tone;
    if (tone === now) return;
    // Asked for before anyone has seen it: that is simply the colour it has.
    if (this.still || performance.now() - this.born < 400) {
      this.tone = tone;
      if (this.still) this.paint(); // nothing else would
      return;
    }
    this.floods.push({ tone, x, y, start: performance.now() });
    this.push(x, y, 0.5);
  }

  /** Something lands here: the blobs around give way, then ooze back. */
  push(x: number, y: number, power: number) {
    const unit = Math.min(this.W, this.H);
    BLOBS.forEach((_, i) => {
      const at = this.center(i);
      const dx = at.x - x;
      const dy = at.y - y;
      const d = Math.hypot(dx, dy) || 1;
      const near = Math.exp(-((d / (unit * 0.8)) ** 2));
      this.give[i].vx += (dx / d) * near * power * unit * 0.5;
      this.give[i].vy += (dy / d) * near * power * unit * 0.5;
      this.give[i].vs -= near * power * 0.6;
    });
  }

  /** The cursor drags the blobs it passes over along with it. */
  stir(x: number, y: number, dx: number, dy: number) {
    const unit = Math.min(this.W, this.H);
    BLOBS.forEach((_, i) => {
      const at = this.center(i);
      const near = Math.exp(-((Math.hypot(at.x - x, at.y - y) / (unit * 0.5)) ** 2));
      this.give[i].vx += dx * near * 1.1;
      this.give[i].vy += dy * near * 1.1;
    });
  }

  step(dt: number) {
    for (const g of this.give) {
      g.vx += (-g.x * 3.2 - g.vx * 2.4) * dt;
      g.vy += (-g.y * 3.2 - g.vy * 2.4) * dt;
      g.vs += (-g.swell * 14 - g.vs * 4) * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.swell += g.vs * dt;
    }
    while (this.floods.length && this.spread(this.floods[0].start) >= 1) this.tone = this.floods.shift()!.tone;
  }

  /** How far along a flood is, 0 to 1. */
  private spread(start: number) {
    return Math.min(1, (performance.now() - start) / 1000 / FLOOD_TIME);
  }

  /** Paint how it looks now. */
  paint() {
    const { under, over } = this;
    this.painted = performance.now();
    this.fill(under.ctx, this.palettes[this.tone]);
    for (const flood of this.floods) {
      const c = over.ctx;
      const scale = over.canvas.width / this.W;
      const u = 1 - Math.pow(1 - this.spread(flood.start), 2.4);
      const soft = Math.max(this.W, this.H) * 0.28;
      const radius = u * (Math.hypot(this.W, this.H) + soft);
      this.fill(c, this.palettes[flood.tone]);
      c.save();
      c.globalCompositeOperation = "destination-in";
      const edge = c.createRadialGradient(
        flood.x * scale,
        flood.y * scale,
        Math.max(0, radius - soft) * scale,
        flood.x * scale,
        flood.y * scale,
        Math.max(1, radius) * scale,
      );
      edge.addColorStop(0, "#000");
      edge.addColorStop(1, "rgba(0, 0, 0, 0)");
      c.fillStyle = edge;
      c.fillRect(0, 0, over.canvas.width, over.canvas.height);
      c.restore();
      under.ctx.drawImage(over.canvas, 0, 0);
    }
  }

  /** Copy it into a drawing. It moves slowly enough to be painted afresh only
      twenty times a second, however often it is copied. */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
    if (performance.now() - this.painted > 50) this.paint();
    ctx.drawImage(this.under.canvas, x, y, w, h);
  }

  private get time() {
    return this.still ? 11 : performance.now() / 1000 + 8;
  }

  private center(i: number) {
    const { period, ratio, phase, dx, dy } = BLOBS[i];
    const turn = (this.time / period) * Math.PI * 2;
    return {
      x: this.W * (0.5 + dx * Math.sin(turn + phase)) + this.give[i].x,
      y: this.H * (0.5 + dy * Math.sin(turn * ratio + phase * 1.7)) + this.give[i].y,
    };
  }

  private fill(ctx: CanvasRenderingContext2D, { base, blobs, alpha, veil }: Palette) {
    const { width, height } = ctx.canvas;
    const scale = width / this.W;
    const unit = Math.min(this.W, this.H) * scale;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = css(base);
    ctx.fillRect(0, 0, width, height);
    BLOBS.forEach((blob, i) => {
      const at = this.center(i);
      const breath = 1 + 0.12 * Math.sin((this.time / blob.period) * 1.9 * Math.PI * 2 + blob.phase) + this.give[i].swell;
      const inner = Math.max(0, blob.radius - FEATHER) * unit * breath;
      const outer = (blob.radius + FEATHER) * unit * breath;
      const x = at.x * scale;
      const y = at.y * scale;
      const fill = ctx.createRadialGradient(x, y, inner, x, y, Math.max(inner + 1, outer));
      for (let s = 0; s <= 8; s++) {
        const u = s / 8;
        fill.addColorStop(u, css(blobs[i], alpha * (1 - u * u * (3 - 2 * u))));
      }
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, width, height);
    });
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, width, height);
  }
}

/* ---------------- The page's own lava, and who sets its colour ------------

   There is one lava behind the whole page, and most sections simply stand on
   it. A section that wants a colour claims it while it is on screen; the last
   to claim gets it, and with no claims left it goes back to its own colours. */

type Lean = { tone: Tone; x?: number; y?: number };
type PageLava = { lean: (lean: Lean) => void; push: (x: number, y: number, power: number) => void };
const claims = new Map<object, Tone>();
const lavas = new Set<PageLava>();
let pageTone: Tone = "home";
export const currentPageTone = () => pageTone;

/** Ask for a colour behind the page (or, with null, let go of it), spreading
    from a point in the window. */
export function claimPage(owner: object, tone: Tone | null, x?: number, y?: number) {
  claims.delete(owner);
  if (tone) claims.set(owner, tone);
  const next = [...claims.values()].at(-1) ?? "home";
  if (next === pageTone) return;
  pageTone = next;
  lavas.forEach((lava) => lava.lean({ tone: next, x, y }));
}

/** Something lands on the page's lava, at a point in the window. */
export function pushPage(x: number, y: number, power: number) {
  lavas.forEach((lava) => lava.push(x, y, power));
}

export function onPage(lava: PageLava) {
  lavas.add(lava);
  return () => {
    lavas.delete(lava);
  };
}
