"use client";

import { useCallback, useRef } from "react";

type RevealProps = {
  children: React.ReactNode;
  /** Stagger delay in ms — keep list items 30–50ms apart. */
  delay?: number;
  className?: string;
  as?: "div" | "section" | "li" | "article";
  /** Merged with the animation delay, for per-card custom properties. */
  style?: React.CSSProperties;
};

/**
 * Hops content in once as it enters the viewport (.reveal in globals.css).
 *
 * The hidden state is applied imperatively on mount rather than rendered, so
 * the server HTML is fully visible: if JavaScript never runs, the page still
 * reads normally instead of staying blank.
 */
export default function Reveal({
  children,
  delay = 0,
  className = "",
  as: Tag = "div",
  style,
}: RevealProps) {
  const observerRef = useRef<IntersectionObserver | null>(null);

  const attach = useCallback((node: HTMLElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;

    if (!node || typeof IntersectionObserver === "undefined") return;

    // Arm the animation only once we know scripting works. Ref callbacks run
    // in the commit phase, so nothing is painted visible first.
    node.dataset.visible = "false";

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        entry.target.setAttribute("data-visible", "true");
        observer.disconnect();
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );

    observer.observe(node);
    observerRef.current = observer;
  }, []);

  return (
    <Tag
      ref={attach}
      className={`reveal ${className}`}
      style={{ ...style, animationDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}
