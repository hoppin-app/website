"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { XIcon } from "@phosphor-icons/react";

type Props = { open: boolean; onClose: () => void };
type Status = "idle" | "sending" | "done" | "error";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const noSubscribe = () => () => {};


export default function WaitlistModal({ open, onClose }: Props) {
  const titleId = useId();
  const reduceMotion = useReducedMotion();
  const dialog = useRef<HTMLDivElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [invalid, setInvalid] = useState(false);

  const mounted = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => emailInput.current?.focus());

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
      if (e.shiftKey && document.activeElement === first) {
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

  useEffect(() => {
    if (open || status !== "done") return;
    const reset = setTimeout(() => {
      setEmail("");
      setStatus("idle");
    }, 300);
    return () => clearTimeout(reset);
  }, [open, status]);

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

  if (!mounted) return null;

  const sheet = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 32 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: 32 },
      };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="waitlist"
          className="fixed inset-0 z-70 flex items-end justify-center bg-black/35 backdrop-blur-[2px] sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        >
          <motion.div
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={(e) => e.stopPropagation()}
            {...sheet}
            transition={{
              duration: reduceMotion ? 0.15 : 0.4,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="card relative w-full rounded-t-[28px] px-6 pt-7 pb-[calc(1.75rem+env(safe-area-inset-bottom))] text-foreground sm:max-w-105 sm:rounded-[28px] sm:pb-7"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-sunken hover:text-foreground"
            >
              <XIcon weight="bold" className="h-4 w-4" />
            </button>

            {status === "done" ? (
              <div role="status">
                <h2
                  id={titleId}
                  className="pr-8 text-[1.375rem] font-semibold tracking-[-0.024em]"
                >
                  Check your inbox
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">
                  We sent a link to{" "}
                  <span className="text-foreground">{email.trim()}</span>. Tap
                  it to confirm, and we&apos;ll email you the moment hoppin is
                  on the App Store.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn btn-ink mt-6 w-full"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <h2
                  id={titleId}
                  className="pr-8 text-[1.375rem] font-semibold tracking-[-0.024em]"
                >
                  Be the first to hop in
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">
                  hoppin is almost here. Leave your email and we&apos;ll send
                  one message when it&apos;s on the App Store. Then we delete
                  your address.
                </p>

                <form
                  onSubmit={submit}
                  noValidate
                  className="mt-6 flex flex-col gap-3"
                >
                  <label htmlFor={`${titleId}-email`} className="sr-only">
                    Email address
                  </label>
                  <input
                    ref={emailInput}
                    id={`${titleId}-email`}
                    type="email"
                    name="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="off"
                    spellCheck={false}
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (invalid) setInvalid(false);
                      if (status === "error") setStatus("idle");
                    }}
                    aria-invalid={invalid}
                    aria-describedby={
                      invalid || status === "error"
                        ? `${titleId}-error`
                        : undefined
                    }
                    className="h-12 w-full rounded-full bg-surface-sunken px-5 text-[16px] text-foreground placeholder:text-faint focus-visible:rounded-full! focus-visible:outline-offset-2!"
                  />

                  <input
                    type="text"
                    name="company"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    className="absolute -left-2499.75 h-px w-px opacity-0"
                  />

                  {(invalid || status === "error") && (
                    <p
                      id={`${titleId}-error`}
                      role="alert"
                      className="px-2 text-[13.5px] text-warn"
                    >
                      {invalid
                        ? "That doesn't look like an email address."
                        : "Something went wrong. Try again in a moment."}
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
                  <Link
                    href="/privacy"
                    onClick={onClose}
                    className="underline underline-offset-2 hover:text-foreground"
                  >
                    Privacy policy
                  </Link>
                </p>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
