"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { HopMark } from "./HopMark";
import { usePrefersReducedMotion } from "./motion";

export type Chapter = { id: string; label: string };

/** Height of one step on the rail, in px (h-11). */
const STEP = 44;

/**
 * The home page's chapter navigation: a tab on the right edge with a step per
 * chapter, and the rabbit on the one you are reading. It hops to the next as
 * you scroll. The names come out when you point at them. Desktop only: phones
 * have their own scrollbar.
 */
export default function Timeline({ chapters }: { chapters: Chapter[] }) {
  const [active, setActive] = useState(0);
  const [back, setBack] = useState(false);
  const reduce = usePrefersReducedMotion();
  const { scrollY } = useScroll();

  // Chapter tops, read only when the layout changes. The scroll handler works
  // from these and scrollY alone: reading layout there forced a reflow per frame.
  const tops = useRef<number[]>([]);

  const measure = useCallback(() => {
    // A chapter counts as reached once its top passes just above the middle.
    const probe = window.scrollY + window.innerHeight * 0.45;
    let index = 0;
    tops.current.forEach((top, i) => {
      if (top <= probe) index = i;
    });
    setActive((before) => {
      if (index !== before) setBack(index < before);
      return index;
    });
  }, []);

  useMotionValueEvent(scrollY, "change", measure);

  // First reading once laid out (a reload can land mid-page), then again
  // whenever the page changes size.
  useEffect(() => {
    const refresh = () => {
      tops.current = chapters.map(({ id }) => {
        const el = document.getElementById(id);
        return el ? el.getBoundingClientRect().top + window.scrollY : Infinity;
      });
      measure();
    };
    const observer = new ResizeObserver(refresh);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, [chapters, measure]);

  const go = (event: React.MouseEvent, index: number) => {
    event.preventDefault();
    const behavior: ScrollBehavior = reduce ? "auto" : "smooth";
    if (index === 0) window.scrollTo({ top: 0, behavior });
    else document.getElementById(chapters[index].id)?.scrollIntoView({ behavior, block: "start" });
  };

  return (
    <nav aria-label="Chapters" className="fixed right-0 top-1/2 z-40 hidden -translate-y-1/2 lg:block">
      <ol className="tab relative rounded-l-xl bg-ink py-1 text-on-ink">
        <motion.li
          aria-hidden
          className="pointer-events-none absolute left-0 top-1 flex h-11 w-10 origin-bottom items-center justify-center"
          initial={false}
          animate={{ y: active * STEP, scaleY: reduce ? 1 : [null, 1.25, 0.75, 1] }}
          transition={
            reduce ? { duration: 0 } : { y: { type: "spring", stiffness: 260, damping: 22 }, scaleY: { duration: 0.45 } }
          }
        >
          <HopMark
            className="h-5.5 w-5.5"
            style={
              {
                "--rabbit-top": "var(--on-ink)",
                "--rabbit-bottom": "var(--on-ink)",
                transform: back ? "scaleX(-1) rotate(-14deg)" : "rotate(14deg)",
              } as React.CSSProperties
            }
          />
        </motion.li>
        {chapters.map((chapter, i) => (
          <li key={chapter.id}>
            <a
              href={`#${chapter.id}`}
              onClick={(e) => go(e, i)}
              aria-current={i === active ? "step" : undefined}
              className="group relative flex h-11 w-10 items-center justify-center"
            >
              <span
                aria-hidden
                className={`h-1.75 w-1.75 rounded-full bg-current transition-[opacity,scale] duration-200 group-hover:scale-150 ${i === active ? "opacity-0" : "opacity-60"}`}
              />
              <span className="pointer-events-none absolute right-full mr-1.5 translate-x-2 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-[15px] font-bold tracking-[-0.01em] text-on-ink opacity-0 transition duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
                {chapter.label}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
