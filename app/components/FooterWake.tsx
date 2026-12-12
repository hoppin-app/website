"use client";

import { useEffect, useRef } from "react";

/**
 * Puts the footer's lava and glass to sleep while the footer is out of sight.
 *
 * On the home page the footer is sticky underneath the whole story, so it is
 * "on screen" the entire time, just covered. Left running, its five drifting
 * blobs make the browser redo the glass's 36px backdrop blur on every frame of
 * every scroll. This flips data-awake on the <footer>; globals.css pauses the
 * blobs and drops the blur while it is "false".
 *
 * What to watch: #footer-sentinel (the bottom of <main> on the home page) when
 * there is one, else the footer itself. The margin wakes it a little early, so
 * it is already moving when the page's faded edge starts to uncover it.
 */
export default function FooterWake() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const footer = ref.current?.closest("footer");
    if (!footer || typeof IntersectionObserver === "undefined") return;
    const target = document.getElementById("footer-sentinel") ?? footer;
    const observer = new IntersectionObserver(
      ([entry]) => {
        footer.dataset.awake = entry.isIntersecting ? "true" : "false";
      },
      { rootMargin: "0px 0px 240px 0px" },
    );
    observer.observe(target);
    return () => {
      observer.disconnect();
      delete footer.dataset.awake;
    };
  }, []);

  return <span ref={ref} hidden />;
}
