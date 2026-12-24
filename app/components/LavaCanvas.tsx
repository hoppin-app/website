"use client";

import { useEffect, useRef, type RefObject } from "react";
import { usePrefersReducedMotion } from "./motion";
import { Lava, claimPage, currentPageTone, onPage, type Tone } from "./world/lava";
import { onThemeChange } from "./world/rabbit";

/** Section lavas that reach from the top of the window to the bottom, and how
    much of its width they take: under a full window the page's own can rest. */
const covering = new Map<HTMLCanvasElement, number>();
const covered = () => {
  let width = 0;
  covering.forEach((w) => (width += w));
  return width >= window.innerWidth - 2;
};

/** Lava on a canvas half the size it is shown at, and at half the frames of
    everything else: it is that soft, and moves that slowly. */
function useLava(page: boolean, tone: Tone = "home", lavaRef?: RefObject<Lava | null>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const still = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const lava = new Lava(canvas, page ? currentPageTone() : tone, still, canvas);
    if (lavaRef) lavaRef.current = lava;
    const draw = () => lava.paint();
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      lava.resize(width, height);
      draw();
    };
    resize();

    const resizing = new ResizeObserver(resize);
    resizing.observe(canvas);
    const stops = [
      () => resizing.disconnect(),
      onThemeChange(() => {
        lava.readColors();
        draw();
      }),
    ];
    if (page)
      stops.push(
        onPage({
          lean: ({ tone, x, y }) => lava.flood(tone, x, y),
          push: (x, y, power) => lava.push(x, y, power),
        }),
      );
    if (still) return () => stops.forEach((stop) => stop());

    let frame = 0;
    let last = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < 30) return;
      lava.step(Math.min(0.05, (now - last) / 1000));
      last = now;
      if (page) {
        if (covered()) return;
      } else {
        const { top, bottom, width } = canvas.getBoundingClientRect();
        if (top <= 0 && bottom >= window.innerHeight) covering.set(canvas, width);
        else covering.delete(canvas);
      }
      draw();
    };
    const watching = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      covering.delete(canvas);
      if (entry.isIntersecting) frame = requestAnimationFrame(loop);
    });
    watching.observe(canvas);

    const stir = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = canvas.getBoundingClientRect();
      lava.stir(e.clientX - box.left, e.clientY - box.top, e.movementX, e.movementY);
    };
    window.addEventListener("pointermove", stir, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      watching.disconnect();
      covering.delete(canvas);
      window.removeEventListener("pointermove", stir);
      stops.forEach((stop) => stop());
    };
  }, [page, tone, still, lavaRef]);

  return canvasRef;
}

/**
 * The lava behind every page. Pinned, and behind the page (z-index -1):
 * Safari takes the colour of its bars from pinned boxes unless they are.
 * lvh, so nothing shows under it when Safari's toolbar folds away.
 */
export function PageLava() {
  return <canvas ref={useLava(true)} aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[-1] h-lvh w-full" />;
}

/** Lava that fills one section, in that section's own colours or leaning to a
    `tone`. The section needs `isolate` and a position. Only for a section that
    looks different from the page behind it: this is what costs the most. */
export function SectionLava({ tone, lavaRef }: { tone?: Tone; lavaRef?: RefObject<Lava | null> }) {
  return <canvas ref={useLava(false, tone, lavaRef)} aria-hidden className="pointer-events-none absolute inset-0 z-[-1] h-full w-full" />;
}

/** While this is on the page, the page's lava leans to `tone`. */
export function PageTone({ tone }: { tone: Tone }) {
  useEffect(() => {
    const owner = {};
    claimPage(owner, tone);
    return () => claimPage(owner, null);
  }, [tone]);
  return null;
}
