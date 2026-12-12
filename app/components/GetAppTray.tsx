"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useDragControls,
  type PanInfo,
  type Transition,
} from "motion/react";
import { AppleLogoIcon, ArrowUpRightIcon, CheckIcon, XIcon } from "@phosphor-icons/react";
import { AppIcon } from "./AppIcon";
import { APP_STORE_QR } from "./appStoreQr";
import { usePrefersReducedMotion } from "./StoryParts";
import { APP_STORE_URL } from "../site";

/* ==========================================================================
   "Get the app": one floating tray for every way in.

   A card in the middle of the screen on desktop; on phones a sheet lifted off
   the bottom edge, with a margin all round, that you can swipe down to close.
   The tray keeps its place while its content changes, and its height follows
   the content on a spring, so going from the waitlist to "Check your inbox"
   reads as the same object changing, not a new one appearing.

   What it holds:
   - before launch (no APP_STORE_URL): the waitlist, then "Check your inbox";
   - once live: the App Store, with a QR code on screens that aren't the phone
     itself. iPhones never see the tray: AppStoreLink sends them straight on.
   ========================================================================== */

type Props = { open: boolean; onClose: () => void };
type Status = "idle" | "sending" | "done" | "error";
type View = "store" | "waitlist" | "done";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const noSubscribe = () => () => {};

/** Phones get the sheet; Tailwind's sm is where the centred card takes over. */
const SHEET = "(max-width: 639.98px)";

function useIsSheet() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(SHEET);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(SHEET).matches,
    () => false,
  );
}

const SPRING: Transition = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 };
const FADE: Transition = { duration: 0.18, ease: [0.16, 1, 0.3, 1] };

export default function GetAppTray({ open, onClose }: Props) {
  const titleId = useId();
  const reduce = usePrefersReducedMotion();
  const sheet = useIsSheet();
  const dragControls = useDragControls();

  const dialog = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [invalid, setInvalid] = useState(false);
  const [height, setHeight] = useState<number | "auto">("auto");

  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);

  const view: View = APP_STORE_URL ? "store" : status === "done" ? "done" : "waitlist";

  // Focus, Escape, a focus trap and the page held still while open.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    // A keyboard on a phone would cover half the sheet before it's read, so
    // only a desktop gets the email field focused for it.
    requestAnimationFrame(() => {
      const first = window.matchMedia(SHEET).matches
        ? dialog.current
        : (emailInput.current ?? dialog.current?.querySelector<HTMLElement>("[data-autofocus]") ?? dialog.current);
      first?.focus({ preventScroll: true });
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !dialog.current) return;
      const focusable = dialog.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      opener?.focus({ preventScroll: true });
    };
  }, [open]);

  // Back to a fresh waitlist once a finished tray has closed.
  useEffect(() => {
    if (open || status !== "done") return;
    const reset = setTimeout(() => {
      setEmail("");
      setStatus("idle");
    }, 300);
    return () => clearTimeout(reset);
  }, [open, status]);

  // The tray's height follows its content, so a change of view grows or
  // shrinks the card on a spring instead of snapping.
  useLayoutEffect(() => {
    const el = body.current;
    if (!open || !el) return;
    const observer = new ResizeObserver(([entry]) => {
      setHeight(entry.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      setHeight("auto");
    };
  }, [open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    if (!EMAIL.test(address)) {
      setInvalid(true);
      emailInput.current?.focus();
      return;
    }
    setInvalid(false);
    setStatus("sending");
    const company = new FormData(event.currentTarget).get("company");
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: address, company }),
      });
      setStatus(response.ok ? "done" : "error");
    } catch {
      setStatus("error");
    }
  }

  // Swipe down to close, from anywhere on the sheet except its controls, so
  // typing, selecting and tapping buttons still behave normally.
  const startDrag = (event: ReactPointerEvent) => {
    if (!sheet || reduce) return;
    if ((event.target as HTMLElement).closest("input, button, a, label")) return;
    dragControls.start(event);
  };

  const endDrag = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 600) onClose();
  };

  if (!mounted) return null;

  const card = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : sheet
      ? { initial: { y: "110%" }, animate: { y: 0 }, exit: { y: "110%" } }
      : {
          initial: { opacity: 0, scale: 0.96, y: 10 },
          animate: { opacity: 1, scale: 1, y: 0 },
          exit: { opacity: 0, scale: 0.97, y: 6 },
        };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div key="get-app" className="fixed inset-0 z-70">
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
          />

          <div className="pointer-events-none absolute inset-0 flex items-end justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:items-center sm:p-6">
            <motion.div
              ref={dialog}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              tabIndex={-1}
              {...card}
              transition={reduce ? { duration: 0.15 } : sheet ? SPRING : { ...SPRING, stiffness: 520 }}
              drag={sheet && !reduce ? "y" : false}
              dragListener={false}
              dragControls={dragControls}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.04, bottom: 0.7 }}
              onDragEnd={endDrag}
              onPointerDown={startDrag}
              className="card pointer-events-auto relative w-full max-w-[420px] touch-pan-x overflow-hidden rounded-[28px] text-foreground outline-none sm:max-w-100"
            >
              {/* The grab handle: phones only, where the sheet can be swiped away. */}
              <div aria-hidden className="flex justify-center pt-2.5 sm:hidden">
                <span className="h-1.25 w-9 rounded-full bg-hairline-strong" />
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="absolute right-3.5 top-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-surface-sunken text-muted transition-colors hover:text-foreground sm:right-4 sm:top-4"
              >
                <XIcon weight="bold" className="h-3.5 w-3.5" />
              </button>

              <motion.div
                initial={false}
                animate={{ height }}
                transition={reduce ? { duration: 0 } : SPRING}
                className="overflow-hidden"
              >
                <div ref={body} className="relative">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.div
                      key={view}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1, transition: { ...FADE, delay: 0.08 } }}
                      exit={{ opacity: 0, transition: FADE }}
                      className="px-5 pb-6 pt-4 sm:px-6 sm:pb-6 sm:pt-6"
                    >
                      {view === "store" && <StoreView titleId={titleId} />}
                      {view === "done" && <DoneView titleId={titleId} email={email} onClose={onClose} />}
                      {view === "waitlist" && (
                        <WaitlistView
                          titleId={titleId}
                          email={email}
                          status={status}
                          invalid={invalid}
                          inputRef={emailInput}
                          onSubmit={submit}
                          onClose={onClose}
                          onEmail={(value) => {
                            setEmail(value);
                            if (invalid) setInvalid(false);
                            if (status === "error") setStatus("idle");
                          }}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ---------------- Views ------------------------------------------------ */

function Heading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="mt-4 pr-10 text-[1.375rem] font-semibold leading-tight tracking-[-0.024em]">
      {children}
    </h2>
  );
}

function Icon() {
  return <AppIcon file={96} size={52} alt="" className="h-13 w-13 rounded-[14px] shadow-[0_4px_14px_-4px_rgba(0,0,0,0.25)]" />;
}

/** Live on the App Store: scan the code from a computer, or tap through. */
function StoreView({ titleId }: { titleId: string }) {
  return (
    <>
      <Icon />
      <Heading id={titleId}>Get hoppin on your iPhone</Heading>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        <span className="max-sm:hidden">Point your iPhone’s camera at the code to open hoppin in the App Store.</span>
        <span className="sm:hidden">hoppin is for iPhone. Open it in the App Store, or come back here on your iPhone.</span>
      </p>

      {APP_STORE_QR && (
        <div className="mt-5 flex justify-center max-sm:hidden">
          <QrCode />
        </div>
      )}

      <a
        href={APP_STORE_URL}
        target="_blank"
        rel="noreferrer noopener"
        data-autofocus
        className="btn btn-ink mt-5 h-12 w-full"
      >
        <AppleLogoIcon weight="fill" className="h-4.5 w-4.5" />
        Open in the App Store
        <ArrowUpRightIcon className="h-3.5 w-3.5 opacity-70" />
      </a>
      <p className="mt-3 text-center text-[12.5px] text-faint">Free, for iPhone on iOS 18 or later</p>
    </>
  );
}

function WaitlistView({
  titleId,
  email,
  status,
  invalid,
  inputRef,
  onSubmit,
  onEmail,
  onClose,
}: {
  titleId: string;
  email: string;
  status: Status;
  invalid: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onEmail: (value: string) => void;
  onClose: () => void;
}) {
  const showError = invalid || status === "error";
  return (
    <>
      <Icon />
      <Heading id={titleId}>Be the first to hop in</Heading>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        hoppin is almost here. Leave your email and we&apos;ll send one message when it&apos;s on
        the App Store. Then we delete your address.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-3">
        <label htmlFor={`${titleId}-email`} className="sr-only">
          Email address
        </label>
        <input
          ref={inputRef}
          id={`${titleId}-email`}
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => onEmail(e.target.value)}
          aria-invalid={invalid}
          aria-describedby={showError ? `${titleId}-error` : undefined}
          className="h-12 w-full rounded-full bg-surface-sunken px-5 text-[16px] text-foreground placeholder:text-faint focus-visible:rounded-full! focus-visible:outline-offset-2!"
        />

        {/* A field people never see: bots fill it in, and the server drops those. */}
        <input
          type="text"
          name="company"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute -left-2499.75 h-px w-px opacity-0"
        />

        {showError && (
          <p id={`${titleId}-error`} role="alert" className="px-2 text-[13.5px] text-warn">
            {invalid ? "That doesn't look like an email address." : "Something went wrong. Try again in a moment."}
          </p>
        )}

        <button
          type="submit"
          disabled={status === "sending"}
          className="btn btn-ink h-12 w-full disabled:opacity-60"
        >
          {status === "sending" ? "Joining…" : "Notify me"}
        </button>
      </form>

      <p className="mt-4 text-center text-[12.5px] leading-relaxed text-faint">
        Only used for the launch email.{" "}
        <Link href="/privacy" onClick={onClose} className="underline underline-offset-2 hover:text-foreground">
          Privacy policy
        </Link>
      </p>
    </>
  );
}

function DoneView({ titleId, email, onClose }: { titleId: string; email: string; onClose: () => void }) {
  return (
    <div role="status">
      <span className="flex h-13 w-13 items-center justify-center rounded-[14px] bg-accent-soft text-accent">
        <CheckIcon weight="bold" className="h-6 w-6" />
      </span>
      <Heading id={titleId}>Check your inbox</Heading>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        We sent a link to <span className="text-foreground">{email.trim()}</span>. Tap it to confirm,
        and we&apos;ll email you the moment hoppin is on the App Store.
      </p>
      <button type="button" onClick={onClose} className="btn btn-ink mt-6 h-12 w-full">
        Done
      </button>
    </div>
  );
}

/**
 * The App Store link as a QR code, drawn at build time (appStoreQr.ts): round
 * dots, soft finder squares and the app icon in the middle. Always dark on
 * white, in both themes, because that is what phone cameras read best.
 */
function QrCode() {
  if (!APP_STORE_QR) return null;
  const { size, dots, hole } = APP_STORE_QR;
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={2} fill="none" stroke="currentColor" strokeWidth={1} />
      <rect x={x + 2} y={y + 2} width={3} height={3} rx={1} fill="currentColor" />
    </g>
  );
  const pad = 2;
  const box = size + pad * 2;
  const iconShare = ((hole - 1) / box) * 100;

  return (
    <div className="relative w-48 rounded-[22px] bg-white p-2.5 text-[#121216] ring-1 ring-black/5">
      <svg viewBox={`${-pad} ${-pad} ${box} ${box}`} role="img" aria-label="QR code for hoppin on the App Store" className="block h-auto w-full">
        <path d={dots} fill="currentColor" />
        {finder(0, 0)}
        {finder(size - 7, 0)}
        {finder(0, size - 7)}
      </svg>
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[22%]"
        style={{ width: `${iconShare}%` }}
      >
        <AppIcon file={96} size={48} alt="" className="h-auto w-full" />
      </div>
    </div>
  );
}
