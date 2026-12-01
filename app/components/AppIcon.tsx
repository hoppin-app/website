import Image from "next/image";

/**
 * The hoppin app icon, light or dark to match the site's theme. Both copies
 * are in the page; CSS (.theme-light-only / .theme-dark-only in globals.css)
 * hides the one that doesn't match, so there is no flash and nothing differs
 * between the server and the client. A hidden copy is also hidden from
 * screen readers, so each keeps the same alt text.
 */
export function AppIcon({
  size,
  file,
  alt,
  className = "",
  priority = false,
}: {
  /** Rendered size in CSS pixels. */
  size: number;
  /** Which source: 96 for small uses, 384 for large ones. */
  file: 96 | 384;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <>
      <Image
        src={`/app-icon-${file}.webp`}
        alt={alt}
        width={size}
        height={size}
        priority={priority}
        className={`theme-light-only ${className}`}
      />
      <Image
        src={`/app-icon-${file}-dark.webp`}
        alt={alt}
        width={size}
        height={size}
        priority={priority}
        className={`theme-dark-only ${className}`}
      />
    </>
  );
}
