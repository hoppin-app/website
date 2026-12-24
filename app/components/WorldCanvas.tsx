"use client";

import { useEffect, useRef } from "react";
import { SectionLava } from "./LavaCanvas";
import { usePrefersReducedMotion } from "./motion";
import { World, type Ground, type Scene } from "./world/World";
import { claimPage, pushPage, type Lava } from "./world/lava";

/**
 * World.ts on a canvas that fills its parent. `scenes` must keep its identity
 * between renders (define it outside the component); `scene` picks which one
 * is playing. It stands on the page's lava and sets its colour, or with `lava`
 * on its own, for a scene next to others. The picture is decoration: whatever it shows is also said in
 * text next to it.
 */
export default function WorldCanvas({
  scenes,
  scene = 0,
  floor = 0,
  rabbit = 1,
  beside = false,
  lava = false,
  stage,
  className = "",
}: {
  scenes: Scene[];
  scene?: number;
  /** Height covered at the bottom, which the phones stand on. */
  floor?: number;
  /** The rabbit's size, against the usual one. */
  rabbit?: number;
  /** The text sits on the left: on short screens, play in the right half. */
  beside?: boolean;
  /** Bring its own lava. The parent needs `isolate`. */
  lava?: boolean;
  /** The scene's height, when the canvas (and its lava) is taller than that.
      Must keep its identity between renders. */
  stage?: (width: number) => number;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const current = useRef(scene);
  const own = useRef<Lava | null>(null);
  const still = usePrefersReducedMotion();

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    // The page's lava, for as long as this scene fills most of the window.
    let here = false;
    let tone = scenes[current.current].tone;
    const page: Ground = {
      flood: (next, x, y) => {
        tone = next;
        const box = el.getBoundingClientRect();
        if (here) claimPage(el, next, x + box.left, y + box.top);
      },
      push: (x, y, power) => {
        const box = el.getBoundingClientRect();
        if (here) pushPage(x + box.left, y + box.top, power);
      },
    };
    const section: Ground = {
      flood: (next, x, y) => own.current?.flood(next, x, y),
      push: (x, y, power) => own.current?.push(x, y, power),
    };
    const look = () => {
      const { top, bottom, height } = el.getBoundingClientRect();
      const shown = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
      here = shown > Math.min(height, window.innerHeight) / 2;
      claimPage(el, here ? tone : null);
    };
    const made = new World(el, scenes, { floor, still, rabbit, beside, stage, start: current.current, ground: lava ? section : page });
    world.current = made;
    let watching: IntersectionObserver | undefined;
    if (!lava) {
      look();
      watching = new IntersectionObserver(look, { threshold: [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1] });
      watching.observe(el);
    }
    return () => {
      watching?.disconnect();
      claimPage(el, null);
      made.destroy();
    };
  }, [scenes, floor, still, rabbit, beside, stage, lava]);

  useEffect(() => {
    current.current = scene;
    world.current?.setScene(scene);
  }, [scene]);

  const under = (event: React.PointerEvent | React.MouseEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    return world.current?.hit(event.clientX - box.left, event.clientY - box.top) ?? null;
  };

  return (
    <>
      {lava && <SectionLava tone={scenes[0].tone} lavaRef={own} />}
      <canvas
        ref={canvas}
        aria-hidden
        className={`absolute inset-0 h-full w-full ${className}`}
        onPointerMove={(e) => {
          e.currentTarget.style.cursor = under(e) ? "pointer" : "";
        }}
        onClick={(e) => {
          const phone = under(e);
          if (phone) world.current?.toggle(phone);
        }}
      />
    </>
  );
}
