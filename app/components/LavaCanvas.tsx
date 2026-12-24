"use client";

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "./motion";
import { Lava, currentPageTone, leanPage, onLeanPage, type Tone } from "./world/lava";
import { onThemeChange } from "./world/rabbit";

/** Lava on a canvas half the size it is shown at, and at half the frames of
    everything else: it is that soft, and moves that slowly. */
function useLava(page: boolean, tone: Tone = "home") {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const still = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const lava = new Lava(canvas, page ? currentPageTone() : tone, still);
    const draw = () => lava.draw(ctx, 0, 0, canvas.width, canvas.height);
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width / 2));
      canvas.height = Math.max(1, Math.round(height / 2));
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
        onLeanPage(({ tone, x, y }) => {
          lava.flood(tone, x, y);
          if (still) draw();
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
      draw();
    };
    const watching = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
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
      window.removeEventListener("pointermove", stir);
      stops.forEach((stop) => stop());
    };
  }, [page, tone, still]);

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
    `tone`. The section needs `isolate` and a position. */
export function SectionLava({ tone }: { tone?: Tone }) {
  return <canvas ref={useLava(false, tone)} aria-hidden className="pointer-events-none absolute inset-0 z-[-1] h-full w-full" />;
}

/** While this is on the page, the page's lava leans to `tone`. */
export function PageTone({ tone }: { tone: Tone }) {
  useEffect(() => {
    leanPage(tone);
    return () => leanPage("home");
  }, [tone]);
  return null;
}
