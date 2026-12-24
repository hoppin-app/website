import { FRAMES, PARTS } from "./rabbitFrames";

/* ==========================================================================
   The rabbit: drawing one pose, and the hop that moves it from place to place.

   The poses are the logo's own rig (scripts/make-rabbit.py). Hopper plays them
   in order (crouch, take off, rise, fall, absorb, sit up) while it carries the
   rabbit along an arc. Where it lands is a function, not a point, because the
   thing it is landing on may still be moving.
   ========================================================================== */

export type Point = { x: number; y: number };
type Part = keyof typeof PARTS;

/** The sitting rabbit's height in the outlines' own units. */
const UNITS = 490;
/** The middle of the body above the ground, which it turns around in the air. */
const MIDDLE = 170;

const SITTING = PARTS.settle[0] + PARTS.settle[1] - 1;

const paths: (Path2D | undefined)[] = [];

/** One outline as a path, rounded off by running the curve through midpoints. */
function outline(frame: number) {
  const cached = paths[frame];
  if (cached) return cached;
  const points = FRAMES[frame].split(" ").map((pair) => pair.split(",").map(Number));
  const path = new Path2D();
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    const mid: [number, number] = [(x + nx) / 2, (y + ny) / 2];
    if (i === 0) path.moveTo((points[points.length - 1][0] + x) / 2, (points[points.length - 1][1] + y) / 2);
    path.quadraticCurveTo(x, y, ...mid);
  });
  path.closePath();
  paths[frame] = path;
  return path;
}

function frameAt(part: Part, u: number) {
  const [start, count] = PARTS[part];
  return start + Math.min(count - 1, Math.max(0, Math.floor(u * count)));
}

const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

type Phase = "idle" | "crouch" | "air" | "absorb" | "ready" | "settle";

export type Jump = {
  /** How far the top of the arc is above the straight line between the ends. */
  height: number;
  /** Seconds in the air. */
  time: number;
  /** Drawn behind the phones: climbing out of one, or dropping into one. */
  behind?: boolean;
  onLand?: () => void;
};

export class Hopper {
  x = 0;
  y = 0;
  visible = false;
  behind = false;
  /** How far through the air it is, 0 to 1; 0 on the ground. */
  progress = 0;

  private phase: Phase = "idle";
  private t = 0;
  private clock = Math.random() * 10;
  private frame = SITTING;
  private facing = 1;
  private turn = 0;
  private from: Point = { x: 0, y: 0 };
  private to: () => Point = () => this.from;
  private standing: () => Point = () => this.from;
  private jump: Jump = { height: 0, time: 1 };

  /** Standing still, or just landed and free to go straight on. */
  get free() {
    return this.phase === "idle" || this.phase === "settle" || this.phase === "ready";
  }

  get airborne() {
    return this.phase === "air";
  }

  /** Put it somewhere, sitting. */
  place(on: () => Point) {
    this.standing = on;
    ({ x: this.x, y: this.y } = on());
    this.phase = "idle";
    this.frame = SITTING;
    this.turn = 0;
    this.behind = false;
    this.visible = true;
  }

  hop(to: () => Point, jump: Jump) {
    this.to = to;
    this.jump = jump;
    this.visible = true;
    const dx = to().x - this.x;
    if (Math.abs(dx) > 4) this.facing = Math.sign(dx);
    if (this.phase === "ready" || this.phase === "air") this.leave();
    else {
      this.phase = "crouch";
      this.t = 0;
    }
  }

  /** A change of mind in the air: same arc, another place to land. */
  redirect(to: () => Point) {
    this.to = to;
  }

  /** Freeze part-way along a hop, for a still picture. */
  pose(from: Point, to: Point, height: number, u: number) {
    this.from = from;
    this.to = () => to;
    this.jump = { height, time: 1 };
    this.facing = Math.sign(to.x - from.x) || 1;
    this.phase = "air";
    this.t = u;
    this.visible = true;
    this.fly();
  }

  private leave() {
    this.phase = "air";
    this.t = 0;
    this.from = { x: this.x, y: this.y };
    this.behind = !!this.jump.behind;
  }

  private fly() {
    const u = Math.min(1, this.t);
    const end = this.to();
    const { height } = this.jump;
    this.x = mix(this.from.x, end.x, u);
    this.y = mix(this.from.y, end.y, u) - 4 * height * u * (1 - u);
    this.progress = u;
    this.frame =
      u < 0.1 ? frameAt("launch", u / 0.1) : u < 0.5 ? frameAt("rise", (u - 0.1) / 0.4) : frameAt("fall", (u - 0.5) / 0.5);
    // The poses already lean 28 degrees up and 24 down; a steeper arc leans more.
    const slope = Math.atan2(end.y - this.from.y - 4 * height * (1 - 2 * u), Math.abs(end.x - this.from.x) + 1);
    const leaning = mix(-0.49, 0.42, u);
    this.turn = clamp((slope - leaning) * 0.55, -0.8, 0.8) * Math.sin(Math.PI * u);
  }

  update(dt: number) {
    this.clock += dt;
    if (!this.visible) return;
    switch (this.phase) {
      case "crouch":
        this.t += dt / 0.15;
        this.frame = frameAt("crouch", this.t);
        this.stand();
        if (this.t >= 1) this.leave();
        break;
      case "air":
        this.t += dt / this.jump.time;
        this.fly();
        if (this.t >= 1) {
          this.phase = "absorb";
          this.t = 0;
          this.turn = 0;
          this.progress = 0;
          this.standing = this.to;
          this.jump.onLand?.();
        }
        break;
      case "absorb":
        this.t += dt / 0.1;
        this.frame = frameAt("absorb", this.t);
        this.stand();
        if (this.t >= 1) this.phase = "ready";
        break;
      case "ready":
        this.phase = "settle";
        this.t = 0;
        break;
      case "settle":
        this.t += dt / 0.22;
        this.frame = frameAt("settle", this.t);
        this.stand();
        if (this.t >= 1) this.phase = "idle";
        break;
      case "idle": {
        // Sitting: every few seconds it turns to look at you, then back.
        const c = this.clock % 5;
        this.frame = c < 0.2 ? frameAt("look", c / 0.2) : c < 1.1 ? frameAt("look", 1) : c < 1.3 ? frameAt("look", 1 - (c - 1.1) / 0.2) : SITTING;
        this.stand();
      }
    }
  }

  private stand() {
    ({ x: this.x, y: this.y } = this.standing());
  }

  draw(ctx: CanvasRenderingContext2D, height: number, color: string) {
    if (!this.visible) return;
    const scale = height / UNITS;
    const breath = this.phase === "idle" ? 1 + Math.sin(this.clock * 5) * 0.012 : 1;
    ctx.save();
    ctx.translate(this.x, this.y - MIDDLE * scale);
    ctx.rotate(this.turn * this.facing);
    ctx.translate(0, MIDDLE * scale);
    ctx.scale(scale * this.facing, scale * breath);
    ctx.fillStyle = color;
    ctx.fill(outline(this.frame));
    ctx.restore();
  }
}

/** A value on a spring. `to` is where it is heading. */
export class Spring {
  v = 0;
  to: number;
  constructor(
    public x: number,
    private stiffness = 130,
    private damping = 15,
  ) {
    this.to = x;
  }
  step(dt: number) {
    this.v += ((this.to - this.x) * this.stiffness - this.v * this.damping) * dt;
    this.x += this.v * dt;
  }
  snap(x = this.to) {
    this.x = this.to = x;
    this.v = 0;
  }
}

/** Runs `tick` every frame while `el` is on screen, in steps springs can take. */
export function runWhileVisible(el: Element, tick: (dt: number) => void, draw: () => void) {
  let frame = 0;
  let last = 0;
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // Fast screens (120 Hz and up) get every other frame: nobody can tell, and
    // it is half the work.
    if (now - last < 10) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    for (let i = 0; i < steps; i++) tick(dt / steps);
    draw();
  };
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !frame) {
      last = 0;
      frame = requestAnimationFrame(loop);
    } else if (!entry.isIntersecting) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  });
  observer.observe(el);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}

/** Calls back when the visitor switches between light and dark. */
export function onThemeChange(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
