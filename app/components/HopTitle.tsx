"use client";

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "./motion";
import { Hopper, Spring, onThemeChange, runWhileVisible } from "./world/rabbit";

/**
 * A title the rabbit hops along. It comes in from the left, lands on the
 * letters of the first line (each one squashes under it) and sits down on the
 * last. Point at a letter and it goes there; `wander` keeps it going back and
 * forth.
 *
 * The rabbit is drawn on a canvas over the nearest positioned ancestor, so put
 * the title in a `relative` band with room above it.
 */
export default function HopTitle({
  children: text,
  as: Tag = "h1",
  className = "",
  rabbit = 0.62,
  wander = false,
}: {
  children: string;
  as?: "h1" | "h2" | "p";
  className?: string;
  /** The rabbit's height, against the title's font size. */
  rabbit?: number;
  wander?: boolean;
}) {
  const title = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const still = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !title.current) return;

    const boxes = [...title.current.querySelectorAll<HTMLElement>("[data-letter]")];
    type Letter = { el: HTMLElement; x: number; base: number; rise: number; squash: Spring };
    let letters: Letter[] = [];
    let height = 60;
    const hopper = new Hopper();
    let at = -1;
    let goal = 0;
    let pause = 0.5;
    let color = "";
    const readColor = () => {
      color = getComputedStyle(canvas).getPropertyValue("--message").trim();
    };
    readColor();

    const top = (l: Letter) => l.base - l.rise * (1 - l.squash.x * 0.24);
    const point = (i: number) => () => {
      const l = letters[Math.min(i, letters.length - 1)];
      return l ? { x: l.x, y: top(l) } : { x: -height, y: 0 };
    };

    let area = { w: 0, h: 0 };
    const measure = () => {
      const frame = canvas.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      area = { w: frame.width, h: frame.height };
      canvas.width = Math.round(frame.width * ratio);
      canvas.height = Math.round(frame.height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const css = getComputedStyle(boxes[0]);
      const size = parseFloat(css.fontSize);
      height = size * rabbit;
      ctx.font = `850 expanded ${size}px ${css.fontFamily}`;
      const squash = letters.map((l) => l.squash);
      letters = [];
      const firstLine = boxes[0].offsetTop;
      for (const el of boxes) {
        el.style.transform = "";
        // Only the first line: a rabbit on the second would sit on the first.
        if (Math.abs(el.offsetTop - firstLine) > size * 0.3) break;
        const box = el.getBoundingClientRect();
        const m = ctx.measureText(el.textContent ?? "");
        const base = (box.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
        el.style.transformOrigin = `50% ${base}px`;
        letters.push({
          el,
          x: box.left - frame.left + box.width / 2,
          base: box.top - frame.top + base,
          rise: m.actualBoundingBoxAscent,
          squash: squash[letters.length] ?? new Spring(0, 420, 15),
        });
      }
      if (at < 0) goal = letters.length - 1;
    };

    const tick = (dt: number) => {
      for (const l of letters) l.squash.step(dt);
      hopper.update(dt);
      if (!hopper.free && hopper.visible) return;
      if ((pause -= dt) > 0) return;
      if (at === goal) {
        if (!wander) return;
        goal = at === 0 ? letters.length - 1 : 0;
        pause = 2.2;
        return;
      }
      if (at < 0) hopper.place(() => ({ x: -height, y: letters[0].base }));
      // Hop on by about a body's length, or straight to a goal close by.
      const step = Math.sign(goal - at);
      const here = hopper.x;
      let next = at + step;
      while (next !== goal && Math.abs(letters[next].x - here) < height * 0.95) next += step;
      const target = letters[next];
      const rise = height * 0.42 + Math.abs(target.x - here) * 0.22 + Math.abs(top(target) - hopper.y) * 0.4;
      at = next;
      hopper.hop(point(next), {
        height: rise,
        time: 0.3 + Math.sqrt(rise) * 0.026,
        onLand: () => {
          target.squash.v += 13;
        },
      });
      if (next === goal) pause = 0.2;
    };

    const draw = () => {
      for (const l of letters) {
        const s = l.squash.x;
        l.el.style.transform = Math.abs(s) < 0.002 ? "" : `scale(${1 + s * 0.1}, ${1 - s * 0.24})`;
      }
      ctx.clearRect(0, 0, area.w, area.h); // in CSS pixels, as it is drawn
      hopper.draw(ctx, height, color);
    };

    const sit = () => {
      measure();
      at = goal = letters.length - 1;
      hopper.place(point(at));
      draw();
    };

    if (still) sit();
    else measure();

    const resizing = new ResizeObserver(() => {
      if (still) return sit();
      measure();
      if (at >= letters.length) at = goal = letters.length - 1;
      if (goal >= letters.length) goal = letters.length - 1;
      draw();
    });
    resizing.observe(canvas);
    const stops = [() => resizing.disconnect(), onThemeChange(() => {
      readColor();
      draw();
    })];
    document.fonts?.ready.then(() => (still ? sit() : measure()));
    if (!still) stops.push(runWhileVisible(canvas, tick, draw));

    const onPoint = (event: PointerEvent) => {
      const i = letters.findIndex((l) => l.el === event.target);
      if (i < 0 || at < 0) return;
      goal = i;
      pause = 0;
    };
    const el = title.current;
    if (!still) el.addEventListener("pointerover", onPoint);

    return () => {
      stops.forEach((stop) => stop());
      el.removeEventListener("pointerover", onPoint);
    };
  }, [text, rabbit, wander, still]);

  return (
    <>
      <Tag className={className}>
        <span className="sr-only">{text}</span>
        <span ref={title} aria-hidden>
          {text.split(" ").flatMap((word, w) => [
            w > 0 ? " " : "",
            <span key={w} className="inline-block whitespace-nowrap">
              {[...word].map((letter, i) => (
                <span key={i} data-letter className="inline-block">
                  {letter}
                </span>
              ))}
            </span>,
          ])}
        </span>
      </Tag>
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
    </>
  );
}
