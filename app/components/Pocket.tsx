"use client";

import { useEffect, useRef } from "react";
import {
  AddressBookIcon,
  ChatCircleTextIcon,
  ImageSquareIcon,
  KeyIcon,
  UsersThreeIcon,
  type Icon,
} from "@phosphor-icons/react";
import { SectionLava } from "./LavaCanvas";
import { usePrefersReducedMotion } from "./motion";

/* ==========================================================================
   "It all stays on your phone", as a phone nothing can get out of.

   Your messages, photos, contacts and keys are balls that keep hopping, hit
   the lid and fall back. Push them with the cursor, or tap to make them all
   try at once. Plain circles: gravity, walls, and each other.
   ========================================================================== */

const INK = { color: "var(--on-screen)", ink: "var(--bubble-in)" };
const VIOLET = { color: "var(--c-violet)", ink: "#ffffff" };
const WHITE = { color: "#ffffff", ink: "#141014" };

const KINDS: { icon: Icon; color: string; ink: string; size: number }[] = [
  { icon: ChatCircleTextIcon, ...VIOLET, size: 1.15 },
  { icon: ImageSquareIcon, ...WHITE, size: 1 },
  { icon: AddressBookIcon, ...INK, size: 1.05 },
  { icon: KeyIcon, ...WHITE, size: 0.85 },
  { icon: UsersThreeIcon, ...VIOLET, size: 0.95 },
  { icon: ChatCircleTextIcon, ...WHITE, size: 0.9 },
  { icon: ImageSquareIcon, ...VIOLET, size: 0.8 },
  { icon: ChatCircleTextIcon, ...INK, size: 0.75 },
  { icon: KeyIcon, ...VIOLET, size: 0.72 },
];

export default function Pocket() {
  const room = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLButtonElement>(null);
  const still = usePrefersReducedMotion();

  useEffect(() => {
    const box = room.current;
    const shell = phone.current;
    if (!box || !shell) return;
    const nodes = [...box.children] as HTMLElement[];
    let W = 0;
    let H = 0;
    const balls = nodes.map((el, i) => ({ el, x: 0, y: 0, vx: (i % 2 ? 1 : -1) * 40, vy: 0, r: 20, spin: 0 }));
    const resize = () => {
      const first = !W;
      ({ clientWidth: W, clientHeight: H } = box);
      balls.forEach((b, i) => {
        b.r = W * 0.145 * KINDS[i].size;
        b.el.style.width = b.el.style.height = `${b.r * 2}px`;
        if (first) {
          b.x = W * (0.2 + 0.3 * (i % 3));
          b.y = H - b.r - Math.floor(i / 3) * W * 0.3;
        }
      });
    };

    const pointer = { x: -999, y: -999 };
    let lid = 0; // how far the phone is thrown up when they hit the top
    let lidV = 0;
    let next = 0.6;

    const step = (dt: number) => {
      if ((next -= dt) < 0) {
        next = 0.5 + Math.random() * 0.9;
        const b = balls[Math.floor(Math.random() * balls.length)];
        if (b.y > H * 0.45) {
          b.vy = -H * (1.7 + Math.random() * 1.3);
          b.vx += (Math.random() - 0.5) * W * 1.6;
        }
      }
      lidV += (-lid * 300 - lidV * 14) * dt;
      lid += lidV * dt;
      for (const b of balls) {
        b.vy += H * 4.2 * dt;
        const dx = b.x - pointer.x;
        const dy = b.y - pointer.y;
        const near = Math.hypot(dx, dy);
        if (near < b.r + 26 && near > 0) {
          b.vx += (dx / near) * 2600 * dt;
          b.vy += (dy / near) * 2600 * dt;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.spin += (b.vx / b.r) * dt;
        if (b.x < b.r) [b.x, b.vx] = [b.r, Math.abs(b.vx) * 0.6];
        if (b.x > W - b.r) [b.x, b.vx] = [W - b.r, -Math.abs(b.vx) * 0.6];
        if (b.y < b.r) {
          lidV -= Math.min(160, Math.abs(b.vy) * 0.12);
          [b.y, b.vy] = [b.r, Math.abs(b.vy) * 0.5];
        }
        if (b.y > H - b.r) [b.y, b.vy, b.vx] = [H - b.r, -Math.abs(b.vy) * 0.42, b.vx * 0.985];
      }
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i];
          const b = balls[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 1;
          const over = a.r + b.r - d;
          if (over <= 0) continue;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= (nx * over) / 2;
          a.y -= (ny * over) / 2;
          b.x += (nx * over) / 2;
          b.y += (ny * over) / 2;
          const speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (speed > 0) continue;
          a.vx += nx * speed * 0.75;
          a.vy += ny * speed * 0.75;
          b.vx -= nx * speed * 0.75;
          b.vy -= ny * speed * 0.75;
        }
      }
    };
    const paint = () => {
      for (const b of balls) b.el.style.transform = `translate(${b.x - b.r}px, ${b.y - b.r}px) rotate(${b.spin}rad)`;
      shell.style.transform = `translateY(${lid}px)`;
    };

    resize();
    for (let i = 0; i < 200; i++) step(1 / 120); // start with them settled in
    paint();
    const resizing = new ResizeObserver(() => {
      resize();
      if (still) for (let i = 0; i < 120; i++) step(1 / 120);
      paint();
    });
    resizing.observe(box);
    if (still) return () => resizing.disconnect();

    let frame = 0;
    let last = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.04, last ? (now - last) / 1000 : 0);
      last = now;
      for (let i = 0; i < 4; i++) step(dt / 4);
      paint();
      frame = requestAnimationFrame(loop);
    };
    const watching = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting) frame = requestAnimationFrame(loop);
    });
    watching.observe(shell);

    const move = (e: PointerEvent) => {
      const at = box.getBoundingClientRect();
      pointer.x = e.clientX - at.left;
      pointer.y = e.clientY - at.top;
    };
    const leave = () => {
      pointer.x = pointer.y = -999;
    };
    const jump = () => {
      for (const b of balls) {
        b.vy = -H * (2.6 + Math.random() * 1.2);
        b.vx += (Math.random() - 0.5) * W * 3;
      }
    };
    shell.addEventListener("pointermove", move);
    shell.addEventListener("pointerleave", leave);
    shell.addEventListener("click", jump);
    return () => {
      cancelAnimationFrame(frame);
      watching.disconnect();
      resizing.disconnect();
      shell.removeEventListener("pointermove", move);
      shell.removeEventListener("pointerleave", leave);
      shell.removeEventListener("click", jump);
    };
  }, [still]);

  return (
    <button
      ref={phone}
      type="button"
      aria-label="Shake the phone: nothing gets out"
      className="relative block w-[min(250px,64vw)] cursor-pointer rounded-[2.6rem] border-[9px] border-[#6d6682] p-0 lg:w-70"
    >
      <span aria-hidden className="app-screen absolute inset-0 isolate overflow-hidden rounded-[2rem]">
        <SectionLava />
      </span>
      <span aria-hidden className="absolute left-1/2 top-3 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-[#0b0912]" />
      <span ref={room} aria-hidden className="relative block aspect-[1/1.5] overflow-hidden rounded-[2rem]">
        {KINDS.map(({ icon: IconComponent, color, ink }, i) => (
          <span
            key={i}
            className="absolute left-0 top-0 flex items-center justify-center rounded-full"
            style={{ background: color, color: ink }}
          >
            <IconComponent weight="fill" className="h-[52%] w-[52%]" />
          </span>
        ))}
      </span>
    </button>
  );
}
