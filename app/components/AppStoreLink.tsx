"use client";

import { useState, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { AppleLogoIcon } from "@phosphor-icons/react";
import WaitlistModal from "./WaitlistModal";


export const APP_STORE_URL = "";


export default function AppStoreLink({
  children,
  onClick,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const [open, setOpen] = useState(false);

  const content = children ?? (
    <>
      <AppleLogoIcon weight="fill" className="h-4 w-4" />
      Get the app
    </>
  );

  if (APP_STORE_URL) {
    return (
      <a href={APP_STORE_URL} onClick={onClick} {...props}>
        {content}
      </a>
    );
  }

  const openWaitlist = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    event.preventDefault();
    setOpen(true);
  };

  return (
    <>
      <a href="#" {...props} onClick={openWaitlist}>
        {content}
      </a>
      <WaitlistModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
