"use client";

import type { AnchorHTMLAttributes, MouseEvent } from "react";

/* hoppin on the App Store. Empty until the listing is live: every "Get the
   app" button goes through AppStoreLink, so filling this in turns them all on
   at once. */
export const APP_STORE_URL = "";

const COMING_SOON = "Coming soon. Finishing a few last tweaks.";
const TOAST_MS = 3000;

let hideTimer: ReturnType<typeof setTimeout> | undefined;

/* One toast for the whole page (`.toast` in globals.css), made on the first
   click. Another click restarts it instead of stacking a second one. The
   live region is in the page before its text changes, so screen readers
   announce it. */
function showComingSoon() {
  let toast = document.getElementById("coming-soon-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "coming-soon-toast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  const el = toast;
  clearTimeout(hideTimer);
  el.textContent = "";
  el.removeAttribute("data-show");
  void el.offsetWidth; // restart the transition from hidden
  requestAnimationFrame(() => {
    el.textContent = COMING_SOON;
    el.setAttribute("data-show", "true");
  });
  hideTimer = setTimeout(() => el.removeAttribute("data-show"), TOAST_MS);
}

/**
 * A link to hoppin's App Store listing. While `APP_STORE_URL` is empty it
 * stays a working link, but instead of going anywhere it shows a small
 * "coming soon" toast.
 */
export default function AppStoreLink({ children, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  if (!APP_STORE_URL) {
    const comingSoon = (event: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);
      event.preventDefault();
      showComingSoon();
    };
    return (
      <a href="#" {...props} onClick={comingSoon}>
        {children}
      </a>
    );
  }
  return (
    <a href={APP_STORE_URL} onClick={onClick} {...props}>
      {children}
    </a>
  );
}
