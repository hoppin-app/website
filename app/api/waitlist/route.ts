import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { CONTACT_EMAIL } from "../../site";
import { confirmEmail } from "./emails";
import { FROM, SITE_URL, clientIP, isRateLimited, normaliseEmail, resend, sealToken } from "./waitlist";

/**
 * Join the waiting list: sends a confirmation email and stores nothing.
 * Answers the same whether the address is new, already on the list or a
 * bot's, so nobody can use it to check who signed up.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const ok = NextResponse.json({ ok: true });

  if (isRateLimited(clientIP(request.headers))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { email: rawEmail, company } = body as { email?: unknown; company?: unknown };

  // Honeypot: people never see this field, bots fill it. Pretend it worked.
  if (typeof company === "string" && company.trim() !== "") return ok;

  const email = normaliseEmail(rawEmail);
  if (!email) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  const link = `${SITE_URL}/waitlist/confirm?token=${encodeURIComponent(sealToken(email))}`;
  // One confirmation per address per UTC day, even if the form is sent again
  // (Resend remembers an idempotency key for 24 hours).
  const day = new Date().toISOString().slice(0, 10);
  const idempotencyKey = `waitlist-confirm/${createHash("sha256").update(email).digest("hex")}/${day}`;

  const message = confirmEmail(link);

  try {
    const { error } = await resend().emails.send(
      {
        from: FROM,
        to: email,
        replyTo: CONTACT_EMAIL,
        subject: message.subject,
        text: message.text,
        html: message.html,
      },
      { idempotencyKey },
    );
    // Already sent today: the key is taken, which is what we want.
    if (error && error.name !== "invalid_idempotent_request" && error.name !== "concurrent_idempotent_requests") {
      console.error("waitlist: confirmation email failed", error.name, error.message);
      return NextResponse.json({ error: "Could not send" }, { status: 502 });
    }
  } catch (error) {
    console.error("waitlist: confirmation email failed", error);
    return NextResponse.json({ error: "Could not send" }, { status: 500 });
  }

  return ok;
}
