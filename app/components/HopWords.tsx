/**
 * A title whose words hop in one after another. The animation is CSS and runs
 * when `data-on` is "true" on this element or on one around it. The words are
 * separate boxes, so the space between them stays a real space.
 */
export default function HopWords({ children, on }: { children: string; on?: boolean }) {
  return (
    <span className="hop-words" data-on={on}>
      {children.split(" ").flatMap((word, i) => [
        i > 0 ? " " : "",
        <span key={i} style={{ "--i": i } as React.CSSProperties}>
          {word}
        </span>,
      ])}
    </span>
  );
}
