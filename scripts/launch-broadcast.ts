/**
 * Launch day: creates the "hoppin is on the App Store" broadcast to the
 * waiting-list segment as a DRAFT. It never sends. Open it in the Resend
 * dashboard (Broadcasts), send yourself a test, then press Send there.
 *
 *   npx tsx --env-file=.env scripts/launch-broadcast.ts https://apps.apple.com/app/id1234567890
 *
 * Needs RESEND_KEY (Full access) and RESEND_SEGMENT_ID; WAITLIST_FROM is
 * optional. The email itself is in app/api/waitlist/emails.ts.
 */

import { Resend } from "resend";
import { launchEmail } from "../app/api/waitlist/emails";
import { CONTACT_EMAIL } from "../app/site";

async function main() {
  const appStoreURL = process.argv[2];
  if (!appStoreURL?.startsWith("https://apps.apple.com/")) {
    throw new Error("Pass the App Store URL, e.g. https://apps.apple.com/app/id1234567890");
  }
  const apiKey = process.env.RESEND_KEY;
  const segmentId = process.env.RESEND_SEGMENT_ID;
  if (!apiKey || !segmentId) throw new Error("Set RESEND_KEY and RESEND_SEGMENT_ID (use --env-file=.env)");

  const email = launchEmail(appStoreURL);
  const { data, error } = await new Resend(apiKey).broadcasts.create({
    name: "hoppin launch",
    segmentId,
    from: process.env.WAITLIST_FROM ?? "hoppin <hello@hoppin.chat>",
    replyTo: CONTACT_EMAIL,
    subject: email.subject,
    previewText: email.previewText,
    html: email.html,
    text: email.text,
  });
  if (error) throw new Error(`${error.name}: ${error.message}`);
  console.log(`Draft broadcast created: ${data.id}`);
  console.log("Review it at https://resend.com/broadcasts, send yourself a test, then press Send.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
