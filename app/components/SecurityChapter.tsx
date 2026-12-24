"use client";

import { SectionLava } from "./LavaCanvas";
import { useEffect, useRef, useState } from "react";
import { REPO_URL } from "../site";

/* ==========================================================================
   Security: the claims, and a way to check the main one yourself.

   The page seals whatever you type with real AES-256-GCM, in your browser,
   through the Web Crypto API: the key comes from a random secret run through
   HKDF-SHA256, the way the app derives its message keys (the secret stands in
   for the X25519 agreement between two phones). Press any byte to change it,
   and opening it fails, because the 16-byte tag no longer matches: that is the
   whole "anything altered on the way is caught and thrown away" claim, live.
   ========================================================================== */

const SPECS = [
  { label: "Key agreement", value: "X25519" },
  { label: "Key derivation", value: "HKDF-SHA256" },
  { label: "Encryption", value: "AES-256-GCM" },
  { label: "Signatures", value: "Ed25519" },
  { label: "Private keys", value: "iOS Keychain" },
  { label: "Server connection", value: "TLS, pinned" },
];

const TAG_BYTES = 16;
const MAX_CHARS = 80;

type Result = "sealed" | "opened" | "dropped";

async function makeKey(): Promise<CryptoKey> {
  const secret = crypto.getRandomValues(new Uint8Array(32));
  const base = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(32),
      info: new TextEncoder().encode("hoppin website demo"),
    },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function SecurityChapter() {
  const [text, setText] = useState("On my way.");
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [sealed, setSealed] = useState<{ iv: Uint8Array<ArrayBuffer>; bytes: Uint8Array<ArrayBuffer> } | null>(null);
  const [changed, setChanged] = useState<number | null>(null);
  const [result, setResult] = useState<Result>("sealed");
  const [opened, setOpened] = useState("");
  const latest = useRef(0);

  // Web Crypto only exists in a secure context; without it, makeKey rejects
  // and the page says so instead.
  useEffect(() => {
    Promise.resolve().then(makeKey).then(setKey, () => setUnsupported(true));
  }, []);

  // Seal again on every keystroke, with a fresh nonce each time.
  useEffect(() => {
    if (!key) return;
    const run = ++latest.current;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    crypto.subtle
      .encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text))
      .then((buffer) => {
        if (run !== latest.current) return;
        setSealed({ iv, bytes: new Uint8Array(buffer) });
        setChanged(null);
        setResult("sealed");
      });
  }, [key, text]);

  const shown = (() => {
    if (!sealed) return null;
    if (changed === null) return sealed.bytes;
    const copy = sealed.bytes.slice();
    copy[changed] ^= 0x5a;
    return copy;
  })();

  const change = (index: number | null) => {
    setChanged(index);
    setResult("sealed");
  };

  // For the button: somewhere in the message itself, not only the tag.
  const changeAny = () => {
    if (!sealed) return;
    const body = sealed.bytes.length - TAG_BYTES;
    change(Math.floor(Math.random() * (body > 0 ? body : sealed.bytes.length)));
  };

  const open = async () => {
    if (!key || !sealed || !shown) return;
    try {
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: sealed.iv }, key, shown);
      setOpened(new TextDecoder().decode(plain));
      setResult("opened");
    } catch {
      setResult("dropped");
    }
  };

  return (
    <section id="security" aria-labelledby="security-title" className="ground ground-ink gutter relative isolate overflow-hidden py-24 sm:py-32 lg:py-40">
      <SectionLava />
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[1.5fr_1fr] lg:items-end">
        <h2 id="security-title" className="t-display max-w-[11ch]">
          Encrypted all the way, and open.
        </h2>
        <p className="t-lead max-w-[42ch] text-muted lg:pb-2">
          No invented ciphers: hoppin uses Apple’s CryptoKit and algorithms anyone can look up. Every message is sealed
          and signed, and one that fails a check is dropped, never shown. Nothing is ever sent unencrypted, not even as
          a fallback.
        </p>
      </div>

      {unsupported ? (
        <p className="t-lead mt-16 max-w-[50ch] text-muted">
          This browser won’t run Web Crypto here, so the demo can’t seal anything. The app doesn’t depend on it: it uses
          Apple’s CryptoKit.
        </p>
      ) : (
        <div className="mt-16 [overflow-anchor:none] lg:mt-24">
          <label htmlFor="seal-input" className="text-[1.0625rem] font-bold tracking-[-0.01em]">
            Write something. It’s sealed right here with real AES-256-GCM.
          </label>
          <div className="mt-2 flex items-baseline gap-4 border-b-4 border-foreground">
            <input
              id="seal-input"
              value={text}
              maxLength={MAX_CHARS}
              onChange={(e) => setText(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="Type a message"
              className="min-w-0 flex-1 rounded-none! bg-transparent py-2 text-[clamp(1.75rem,1rem+3.4vw,4.25rem)] font-extrabold leading-tight tracking-[-0.04em] outline-none! [font-stretch:120%] placeholder:text-faint"
            />
            <span className="shrink-0 font-mono text-[13px] text-faint">
              {text.length}/{MAX_CHARS}
            </span>
          </div>

          <p className="mt-10 text-[1.0625rem] font-bold tracking-[-0.01em]">
            What the relay would hold. Press any byte to change it.
          </p>
          <Bytes bytes={shown} changed={changed} dropped={result === "dropped"} onPress={(i) => change(i === changed ? null : i)} />

          <div className="mt-7 grid gap-x-12 gap-y-7 lg:min-h-42 lg:grid-cols-[auto_1fr]">
            {/* aria-disabled, not disabled: Firefox restores a button's disabled
                state on reload, which then no longer matches the server HTML
                and breaks hydration. Both handlers already do nothing until
                the message is sealed. */}
            <div className="flex flex-wrap content-start gap-2.5">
              <button type="button" onClick={open} aria-disabled={!sealed} className="btn btn-ink">
                Open it on Alex’s phone
              </button>
              <button type="button" onClick={changed === null ? changeAny : () => change(null)} aria-disabled={!sealed} className="btn btn-quiet">
                {changed === null ? "Change one byte" : "Undo the change"}
              </button>
            </div>
            <Outcome result={result} opened={opened} />
          </div>
        </div>
      )}

      <div className="mt-20 lg:mt-32">
        <dl className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {SPECS.map((spec) => (
            <div key={spec.label} className="border-t-2 border-hairline-strong py-5 lg:py-7">
              <dt className="text-[1.0625rem] text-muted">{spec.label}</dt>
              <dd className="t-head mt-1">{spec.value}</dd>
            </div>
          ))}
        </dl>
        <a href={REPO_URL} target="_blank" rel="noreferrer noopener" className="btn btn-quiet mt-8">
          Read the source
        </a>
      </div>
    </section>
  );
}

/* ---------------- Pieces ------------------------------------------------- */

/** The sealed bytes in hex: the message, then (in teal) the tag that guards it.
    They are pressed with a pointer; the button below does it for everyone else. */
function Bytes({
  bytes,
  changed,
  dropped,
  onPress,
}: {
  bytes: Uint8Array | null;
  changed: number | null;
  dropped: boolean;
  onPress: (index: number) => void;
}) {
  const tagFrom = bytes ? bytes.length - TAG_BYTES : 0;
  return (
    <>
      <p className="sr-only">
        {bytes ? `${bytes.length} bytes: ${tagFrom} of sealed message and a ${TAG_BYTES}-byte tag.` : "Sealing…"}
      </p>
      <div
        aria-hidden
        data-dropped={dropped}
        className="bytes mt-3 grid min-h-[3.8em] grid-cols-[repeat(auto-fill,minmax(2.3em,1fr))] font-mono text-[clamp(1.15rem,0.75rem+1.8vw,2.75rem)] font-semibold tracking-[-0.05em]"
      >
        {bytes &&
          Array.from(bytes, (byte, i) => (
            <span
              key={i}
              onClick={() => onPress(i)}
              className={`byte ${i === changed ? "bg-pink! text-[#141014]" : i >= tagFrom ? "text-teal" : ""}`}
              style={
                {
                  "--r": `${((i * 47) % 120) - 60}deg`,
                  "--dx": `${((i * 31) % 90) - 45}px`,
                  "--d": `${changed === null ? 0 : Math.min(0.5, Math.abs(i - changed) * 0.014)}s`,
                } as React.CSSProperties
              }
            >
              {byte.toString(16).padStart(2, "0")}
            </span>
          ))}
      </div>
      <p aria-hidden className="mt-3 text-[1rem] text-muted">
        White is your message, sealed. <span className="font-bold text-teal">Teal</span> is the tag that catches any change.
      </p>
    </>
  );
}

function Outcome({ result, opened }: { result: Result; opened: string }) {
  return (
    <div aria-live="polite" className="min-h-37 lg:min-h-0">
      {result === "sealed" && (
        <p className="t-lead max-w-[44ch] text-muted">
          Without the key, that’s all anyone on the way ever sees. Try opening it, then change a byte and try again.
        </p>
      )}
      {result === "opened" && (
        <div key="opened" className="reveal" data-visible="true">
          <p className="w-fit max-w-full break-words rounded-[1.6rem] rounded-tl-md bg-teal px-6 py-3.5 text-[clamp(1.25rem,1rem+1vw,1.9rem)] font-extrabold leading-tight tracking-[-0.03em] text-[#141014]">
            {opened || "(an empty message)"}
          </p>
          <p className="t-lead mt-3 text-muted">Opened on Alex’s phone, exactly as you wrote it.</p>
        </div>
      )}
      {result === "dropped" && (
        <div key="dropped" className="reveal" data-visible="true">
          <p className="t-head text-pink">Dropped, never shown.</p>
          <p className="t-lead mt-2 max-w-[48ch] text-muted">
            One byte changed on the way, so the tag no longer matches. hoppin throws it away rather than show something
            that was tampered with.
          </p>
        </div>
      )}
    </div>
  );
}
