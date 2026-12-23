import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Download } from "lucide-react";
import { NoelGuide } from "@/components/onboarding/NoelGuide";
import { trackEvent } from "@/lib/analytics";
import type { Platform } from "@/lib/platform";
import "./app-pocket.css";

// Noel sits on the phone and says hello in each course language. Tap for the next one.
const hellos = [
  { text: "Selam!", lang: "am", step: 2 },
  { text: "Akkam!", lang: "om", step: 3 },
  { text: "ከመይ?", lang: "ti", step: 5 },
  { text: "Your streak comes too!", lang: "en", step: 4 },
];
/** One idea: the words you learn here fit in your pocket. */
export function AppPocket({ start, platform }: { start: string; platform: Platform | null }) {
  const section = useRef<HTMLElement>(null);
  const [hello, setHello] = useState(0);
  const [hop, setHop] = useState(false);

  // The phone rises when the band comes into view. Without JavaScript it is simply there.
  useEffect(() => {
    const node = section.current;
    if (!node || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    node.classList.add("pocket-motion");
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { node.classList.add("is-in"); observer.disconnect(); }
    }, { threshold: 0.35 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function tilt(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--tx", ((event.clientX - box.left) / box.width - .5).toFixed(3));
    event.currentTarget.style.setProperty("--ty", ((event.clientY - box.top) / box.height - .5).toFixed(3));
  }

  const android = platform === "android";
  const ios = platform === "ios";
  const line = hellos[hello];

  return (
    <section ref={section} id="app" className="pocket" aria-labelledby="pocket-heading">
      <div className="pocket-copy">
        <p className="pocket-kicker">Fidel for Android</p>
        <h2 id="pocket-heading">Your words,<br />in your pocket.</h2>
        <p>One account, one streak. Start a lesson here and finish it on the bus.</p>
        <div className="pocket-actions">
          {ios
            ? <><Link className="editorial-primary" to={start}>Start learning free <ArrowUpRight size={21} aria-hidden="true" /></Link><span className="pocket-note">The app is Android only for now.</span></>
            : <Link className="editorial-primary" to="/download" onClick={() => trackEvent("app_link_clicked", { placement: "pocket", platform: platform ?? "unknown" })}>Get the Android app <Download size={21} aria-hidden="true" /></Link>}
          {platform === "desktop" && <span className="pocket-qr"><img src="/download/qr.svg" alt="" width="64" height="64" loading="lazy" />Or scan it<br />with your phone</span>}
          {android && <Link className="pocket-alt" to={start}>or stay in the browser</Link>}
        </div>
      </div>

      <div className="pocket-stage" onPointerMove={tilt} onPointerLeave={event => { event.currentTarget.style.setProperty("--tx", "0"); event.currentTarget.style.setProperty("--ty", "0"); }}>
        <div className="pocket-phone" aria-hidden="true">
          <div className="pocket-screens">
            <img src="/download/screen-learn.webp" alt="" width="600" height="1332" loading="lazy" />
            <img src="/download/screen-quest.webp" alt="" width="600" height="1332" loading="lazy" />
          </div>
        </div>
        <button type="button" className={`pocket-noel ${hop ? "is-hopping" : ""}`} aria-label="Say hello to Noel"
          onClick={() => { setHello(current => (current + 1) % hellos.length); setHop(true); }}
          onAnimationEnd={event => { if (event.animationName === "pocket-hop") setHop(false); }}>
          <span className="pocket-bubble" key={hello} lang={line.lang} aria-live="polite">{line.text}</span>
          <span className="pocket-noel-body"><NoelGuide step={line.step} /></span>
        </button>
      </div>
    </section>
  );
}
