"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type State = "confirming" | "done" | "expired" | "invalid" | "error";

/**
 * Confirms as soon as the page opens. It's a POST from the page rather than
 * the link itself, so link scanners in mail apps don't confirm on their own.
 */
export default function ConfirmWaitlist({ token }: { token: string }) {
  const [state, setState] = useState<State>(token ? "confirming" : "invalid");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch("/api/waitlist/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        if (response.ok) return "done" as const;
        const { error } = (await response.json().catch(() => ({}))) as { error?: string };
        return error === "expired" ? ("expired" as const) : error === "invalid" ? ("invalid" as const) : ("error" as const);
      })
      .catch(() => "error" as const)
      .then((next) => {
        if (!cancelled) setState(next);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div role="status" aria-live="polite">
      {state === "confirming" && <p>Confirming your address…</p>}

      {state === "done" && (
        <>
          <h2>You&rsquo;re on the list</h2>
          <p>
            We&rsquo;ll send you one email the day hoppin is on the App Store,
            then delete your address. Nothing else, ever.
          </p>
          <p>
            <Link href="/">Back to hoppin</Link>
          </p>
        </>
      )}

      {state === "expired" && (
        <>
          <h2>This link has expired</h2>
          <p>
            Confirmation links work for 48 hours. Join again from{" "}
            <Link href="/">the home page</Link> and we&rsquo;ll send a fresh one.
          </p>
        </>
      )}

      {state === "invalid" && (
        <>
          <h2>This link doesn&rsquo;t work</h2>
          <p>
            It may have been cut short by your mail app. Open it straight from
            the email, or join again from <Link href="/">the home page</Link>.
          </p>
        </>
      )}

      {state === "error" && (
        <>
          <h2>Something went wrong</h2>
          <p>We couldn&rsquo;t confirm your address just now. Reload this page in a moment to try again.</p>
        </>
      )}
    </div>
  );
}
