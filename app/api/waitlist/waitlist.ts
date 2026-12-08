
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { Resend } from "resend";

/** A confirmation link works for two days. */
const TOKEN_TTL_MS = 48 * 60 * 60 * 1000;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trimmed and lowercased, or null when it isn't a plausible address. */
export function normaliseEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

function key(): Buffer {
  const secret = process.env.WAITLIST_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("WAITLIST_SECRET must be set to at least 32 random characters");
  }
  return createHash("sha256").update(secret).digest();
}

/** An opaque, tamper-proof token for the confirmation link. */
export function sealToken(email: string, now = Date.now()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.from(JSON.stringify({ e: email, x: now + TOKEN_TTL_MS }));
  const sealed = Buffer.concat([cipher.update(body), cipher.final()]);
  return Buffer.concat([iv, sealed, cipher.getAuthTag()]).toString("base64url");
}

/** The address inside a token, or why there isn't one. */
export function openToken(token: unknown): { email: string } | { error: "invalid" | "expired" } {
  if (typeof token !== "string" || token.length > 1024) return { error: "invalid" };
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 12 + 16 + 1) return { error: "invalid" };
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(raw.length - 16));
    const body = Buffer.concat([decipher.update(raw.subarray(12, raw.length - 16)), decipher.final()]);
    const { e, x } = JSON.parse(body.toString("utf8")) as { e: unknown; x: unknown };
    const email = normaliseEmail(e);
    if (!email || typeof x !== "number") return { error: "invalid" };
    if (x < Date.now()) return { error: "expired" };
    return { email };
  } catch {
    // Wrong key, edited token or bad JSON: GCM's tag check throws.
    return { error: "invalid" };
  }
}

export function resend(): Resend {
  const apiKey = process.env.RESEND_KEY;
  if (!apiKey) throw new Error("RESEND_KEY is not set");
  return new Resend(apiKey);
}

export const FROM = process.env.WAITLIST_FROM ?? "hoppin <hello@hoppin.chat>";


export const SEGMENT_ID = process.env.RESEND_SEGMENT_ID || undefined;

export const SITE_URL = process.env.PUBLIC_WEBSITE_URL || "https://hoppin.chat";

// Rate limiter
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

export function isRateLimited(ip: string, now = Date.now()): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [k, times] of hits) {
      if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    }
  }
  return recent.length > MAX_PER_WINDOW;
}

export function clientIP(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}
