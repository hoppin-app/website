/**
 * Who runs hoppin and how to reach them. The privacy policy, terms and support
 * page all read from here, so the three can't drift apart.
 */

/** The legal person responsible for hoppin: an individual developer. */
export const OPERATOR = "Rodrigo Loução";

export const OPERATOR_COUNTRY = "Portugal";

/**
 * Where people write for support, privacy requests and abuse. Leave empty
 * until the mailbox exists: the pages then show a visible placeholder instead
 * of a link that bounces. Cloudflare Email Routing forwards this address to
 * Rodrigo's inbox.
 */
export const CONTACT_EMAIL = "support@hoppin.chat";

/** The public source. */
export const REPO_URL = "https://github.com/hoppin-app/hoppin";

/** Shown on the legal pages; bump it whenever their substance changes. */
export const LAST_UPDATED = "8 December 2026";

/**
 * hoppin's App Store page. Empty until the app is live: every "Get the app"
 * button then opens the waitlist. Once set, iPhones go straight to the store,
 * other screens get a tray with a QR code (scripts/make-app-store-qr.mjs draws
 * it before each dev and build run), and Safari shows Apple's Smart App Banner.
 */
export const APP_STORE_URL = "";

/** The numeric id in APP_STORE_URL (…/id1234567890), for the Smart App Banner. */
export const APP_STORE_ID = APP_STORE_URL.match(/id(\d+)/)?.[1] ?? "";
