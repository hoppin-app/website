import Journey from "./components/Journey";
import Nav from "./components/Nav";
import Timeline, { type Chapter } from "./components/Timeline";
import { FeaturesChapter } from "./components/Features";
import { KeysChapter } from "./components/KeysChapter";
import { SecurityChapter } from "./components/SecurityChapter";
import { TransparencyChapter } from "./components/TransparencyChapter";
import SiteFooter from "./components/SiteFooter";

/* The page is one story told in chapters. The journey and transparency are
   pinned while they play; features, keys and security simply scroll, each with
   something to try. The rail on the right is the chapter navigation. */
const CHAPTERS: Chapter[] = [
  { id: "journey", label: "How it travels" },
  { id: "features", label: "Features" },
  { id: "keys", label: "Keys" },
  { id: "transparency", label: "Transparency" },
  { id: "security", label: "Security" },
];

export default function Home() {
  return (
    <>
      <Nav />
      <Timeline chapters={CHAPTERS} />

      {/* Without JavaScript nothing drives the pinned chapters: collapse each
          to its first stage instead of leaving tall empty tracks. */}
      <noscript>
        <style>{`[data-scene-track]{height:auto!important}[data-scene-track]>div{position:relative!important}`}</style>
      </noscript>

      {/* Its own stacking context, so the pinned stages (z-index -1) stay
          above the page's background. */}
      <main id="main" className="relative z-10 flex-1">
        <div id="journey" className="pointer-events-none">
          <Journey />
        </div>
        <FeaturesChapter />
        <KeysChapter />
        <TransparencyChapter />
        <SecurityChapter />
      </main>

      <SiteFooter />
    </>
  );
}
