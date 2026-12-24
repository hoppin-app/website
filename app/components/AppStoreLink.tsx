"use client";

import { useState, type AnchorHTMLAttributes, type MouseEvent } from "react";
import dynamic from "next/dynamic";
import { AppleLogoIcon } from "@phosphor-icons/react";
import { APP_STORE_URL } from "../site";

/* The tray brings an animation library, which nothing else needs: it is fetched
   when someone reaches for the button, not with the page. */
const loadTray = () => import("./GetAppTray");
const GetAppTray = dynamic(loadTray, { ssr: false });

/** An iPhone or iPad, which can open the App Store itself (iPadOS reports a Mac). */
function canOpenAppStore() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * Every "Get the app" button. Before launch it opens the waitlist tray. Once
 * APP_STORE_URL is set (app/site.ts), iPhones and iPads follow the link
 * straight to the App Store, and everything else opens the tray with a QR
 * code to scan. Decided at click time, so the server HTML never differs.
 */
export default function AppStoreLink({
  children,
  onClick,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState(false);

  const content = children ?? (
    <>
      <AppleLogoIcon weight="fill" className="h-4 w-4" />
      Get the app
    </>
  );

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (APP_STORE_URL && canOpenAppStore()) return;
    event.preventDefault();
    setWanted(true);
    setOpen(true);
  };

  return (
    <>
      <a href={APP_STORE_URL || "#"} {...props} onClick={handleClick} onPointerEnter={loadTray} onFocus={loadTray}>
        {content}
      </a>
      {wanted && <GetAppTray open={open} onClose={() => setOpen(false)} />}
    </>
  );
}
