/**
 * The two waiting-list emails: the confirmation (sent by /api/waitlist) and
 * the launch broadcast (created by scripts/launch-broadcast.ts). One layout,
 * so they look like the same sender.
 *
 * Email HTML is its own world: tables for layout, inline styles only, no SVG
 * (Gmail drops it) and images by absolute URL. The logo is the app icon the
 * site already serves; it sits on its own light tile, so it reads on light
 * and dark mail backgrounds alike.
 */

/** Always production: mail apps fetch images from the internet, not localhost. */
const LOGO_URL = "https://hoppin.chat/icon.png";

type Email = { subject: string; previewText: string; html: string; text: string };

type Layout = {
  previewText: string;
  heading: string;
  paragraphs: string[];
  button: { label: string; href: string };
  /** Small print under the button; may contain links. */
  footer: string;
};

function layout({ previewText, heading, paragraphs, button, footer }: Layout): string {
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#5a5a66;">${p}</p>`)
    .join("\n            ");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <title>${heading}</title>
  </head>
  <body style="margin:0;padding:32px 16px;background:#f6f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#121216;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${previewText}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:20px;">
      <tr>
        <td style="padding:28px 28px 32px;">
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
            <tr>
              <td style="vertical-align:middle;padding-right:10px;">
                <img src="${LOGO_URL}" width="40" height="40" alt="" style="display:block;width:40px;height:40px;border:0;">
              </td>
              <td style="vertical-align:middle;font-size:17px;font-weight:600;letter-spacing:-0.02em;color:#121216;">hoppin</td>
            </tr>
          </table>
          <h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;font-weight:600;letter-spacing:-0.02em;color:#121216;">${heading}</h1>
            ${body}
          <a href="${button.href}" style="display:inline-block;margin-top:8px;padding:13px 24px;border-radius:999px;background:#121216;color:#ffffff;font-size:15px;font-weight:500;text-decoration:none;">${button.label}</a>
          <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#8b8b97;">${footer}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/** Sent when someone joins: the link that puts them on the list. */
export function confirmEmail(link: string): Email {
  const previewText = "One tap to hear when hoppin is on the App Store.";
  return {
    subject: "Confirm your spot on the hoppin waiting list",
    previewText,
    html: layout({
      previewText,
      heading: "Confirm your spot",
      paragraphs: [
        "Someone (hopefully you) asked to hear when hoppin is on the App Store. Confirm, and we&rsquo;ll send you one email on launch day. Then we delete your address.",
      ],
      button: { label: "Confirm", href: link },
      footer: "The link works for 48 hours. If this wasn&rsquo;t you, ignore this email and we won&rsquo;t write again.",
    }),
    text: [
      "Someone (hopefully you) asked to hear when hoppin is on the App Store.",
      "Confirm here, and we'll send you one email on launch day. Then we delete your address:",
      "",
      link,
      "",
      "The link works for 48 hours. If this wasn't you, ignore this email and we won't write again.",
      "",
      "hoppin",
    ].join("\n"),
  };
}

/**
 * Resend fills this in per recipient when a broadcast goes out. The
 * privacy policy promises it, so the launch email must keep it.
 */
const UNSUBSCRIBE = "{{{RESEND_UNSUBSCRIBE_URL}}}";

/** The one email the waiting list was for. */
export function launchEmail(appStoreURL: string): Email {
  const previewText = "Encrypted messages that find a way. Free, for iPhone.";
  return {
    subject: "hoppin is on the App Store",
    previewText,
    html: layout({
      previewText,
      heading: "hoppin is here",
      paragraphs: [
        "You asked us to tell you when hoppin was on the App Store. It is, as of today.",
        "Messages are encrypted on your iPhone, then sent by whichever road is open: your Wi&#8209;Fi, the internet, or Bluetooth between nearby phones when there&rsquo;s no signal at all.",
        "Free, for iPhone on iOS 18 or later.",
      ],
      button: { label: "Get hoppin", href: appStoreURL },
      footer: `This was the one email we promised. We&rsquo;re deleting the waiting list now, so you won&rsquo;t hear from us again. <a href="${UNSUBSCRIBE}" style="color:#8b8b97;text-decoration:underline;">Unsubscribe</a>`,
    }),
    text: [
      "hoppin is here.",
      "",
      "You asked us to tell you when hoppin was on the App Store. It is, as of today.",
      "",
      "Messages are encrypted on your iPhone, then sent by whichever road is open: your Wi-Fi, the internet, or Bluetooth between nearby phones when there's no signal at all.",
      "",
      "Free, for iPhone on iOS 18 or later:",
      appStoreURL,
      "",
      "This was the one email we promised. We're deleting the waiting list now, so you won't hear from us again.",
      `Unsubscribe: ${UNSUBSCRIBE}`,
      "",
      "hoppin",
    ].join("\n"),
  };
}
