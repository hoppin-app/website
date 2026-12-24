import type { Metadata, Viewport } from "next";
import { Martian_Mono, Mona_Sans } from "next/font/google";
import "./globals.css";
import { PageLava } from "./components/LavaCanvas";
import { APP_STORE_ID } from "./site";

// One family for everything: titles use its widest, heaviest cut (the wdth
// axis), text its normal width.
const mona = Mona_Sans({
  variable: "--font-mona",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

// Only for what is literally data: key digits and encrypted bytes.
const martian = Martian_Mono({
  variable: "--font-martian",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL("https://hoppin.chat"),
  title: "hoppin · Encrypted messages that find a way",
  description:
    "hoppin is an end-to-end encrypted messenger for iPhone. Messages go straight across your Wi-Fi, directly across the internet, over Bluetooth when there's no signal, or through a relay that only ever holds them sealed.",
  // The tab icon follows the browser's light or dark mode, so the icons are
  // listed here rather than left to file conventions. Once `icons` is set,
  // Next ignores app/icon.* and app/apple-icon.*, so the home-screen icon is
  // listed too (still served from app/apple-icon.png); app/favicon.ico is
  // always added first.
  icons: {
    icon: [
      {
        url: "/icon-96.png",
        type: "image/png",
        sizes: "96x96",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icon-96-dark.png",
        type: "image/png",
        sizes: "96x96",
        media: "(prefers-color-scheme: dark)",
      },
    ],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
  // Safari's Smart App Banner, once the app is live (APP_STORE_URL in site.ts).
  ...(APP_STORE_ID ? { itunes: { appId: APP_STORE_ID } } : {}),
  openGraph: {
    title: "hoppin · Encrypted messages that find a way",
    description:
      "End-to-end encrypted messaging for iPhone. Straight across your Wi-Fi, across the internet, or over Bluetooth with no signal at all.",
    url: "/",
    siteName: "hoppin",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${mona.variable} ${martian.variable} h-full antialiased`}
      // The theme script below sets data-theme before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{document.documentElement.dataset.theme=localStorage.getItem("hoppin-theme")==="dark"?"dark":"light"}catch(e){document.documentElement.dataset.theme="light"}`,
          }}
        />
      </head>
      <body
        className="flex min-h-full flex-col text-foreground"
        // Extensions (ColorZilla's cz-shortcut-listen, Grammarly) add attributes
        // to <body> before React hydrates; this silences only that element.
        suppressHydrationWarning
      >
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-ink focus:px-5 focus:py-2.5 focus:text-sm focus:font-medium focus:text-on-ink"
        >
          Skip to content
        </a>
        <PageLava />
        {children}
      </body>
    </html>
  );
}
