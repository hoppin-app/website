"use client";

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "./motion";
import { World, type Scene } from "./world/World";

/**
 * World.ts on a canvas that fills its parent. `scenes` must keep its identity
 * between renders (define it outside the component); `scene` picks which one
 * is playing. The picture is decoration: whatever it shows is also said in
 * text next to it.
 */
export default function WorldCanvas({
  scenes,
  scene = 0,
  floor = 0,
  rabbit = 1,
  beside = false,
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
  /** The scene's height, when the canvas (and its lava) is taller than that.
      Must keep its identity between renders. */
  stage?: (width: number) => number;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const current = useRef(scene);
  const still = usePrefersReducedMotion();

  useEffect(() => {
    if (!canvas.current) return;
    const made = new World(canvas.current, scenes, { floor, still, rabbit, beside, stage, start: current.current });
    world.current = made;
    return () => made.destroy();
  }, [scenes, floor, still, rabbit, beside, stage]);

  useEffect(() => {
    current.current = scene;
    world.current?.setScene(scene);
  }, [scene]);

  const under = (event: React.PointerEvent | React.MouseEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    return world.current?.hit(event.clientX - box.left, event.clientY - box.top) ?? null;
  };

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={`absolute inset-0 h-full w-full ${className}`}
      onPointerMove={(e) => {
        e.currentTarget.style.cursor = under(e) ? "pointer" : "";
        if (e.pointerType !== "mouse") return;
        const box = e.currentTarget.getBoundingClientRect();
        world.current?.stir(e.clientX - box.left, e.clientY - box.top, e.movementX, e.movementY);
      }}
      onClick={(e) => {
        const phone = under(e);
        if (phone) world.current?.toggle(phone);
      }}
    />
  );
}
