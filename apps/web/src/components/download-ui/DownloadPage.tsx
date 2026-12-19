import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight, Download, Moon, ShieldCheck, Sun } from "lucide-react";
import { FidelWordmark } from "@/components/landing-ui/FidelWordmark";
import { NoelGuide } from "@/components/onboarding/NoelGuide";
import { WovenGrid } from "@/components/landing-ui/WovenGrid";
import { useAppearanceChoice } from "@/components/theme/ThemeProvider";
import { androidRelease } from "@/lib/android-release";
import { trackEvent } from "@/lib/analytics";
import "@/components/landing-ui/landing.css";
import "./download.css";

const tour = [
  { image: "/download/screen-learn.webp", tag: "Learn", title: "A path that knows where you are.", text: "Short lessons in order, with the next one always one tap away." },
  { image: "/download/screen-flashcard.webp", tag: "Practise", title: "Flashcards that talk back.", text: "Each word with its meaning, Ge’ez spelling and a native speaker’s voice." },
  { image: "/download/screen-quest.webp", tag: "Explore", title: "A village to walk through.", text: "Fidel Quest turns your words into small conversations along the trail." },
];

// Noel, the book from the app, greets visitors. Tap to hear the next hello.
const noelLines = [
  { text: "Selam!", note: "Take me with you?", lang: "en", step: 2 },
  { text: "ሰላም!", note: "Hello, in Amharic", lang: "am", step: 5 },
  { text: "Akkam!", note: "Hello, in Afaan Oromoo", lang: "om", step: 3 },
  { text: "ከመይ?", note: "How are you, in Tigrinya", lang: "ti", step: 0 },
  { text: "One word a day", note: "That’s all it takes.", lang: "en", step: 4 },
];

type Platform = "android" | "ios" | "desktop" | null;

function detectPlatform(): Platform {
  const agent = navigator.userAgent;
  if (/android/i.test(agent)) return "android";
  if (/iphone|ipad|ipod/i.test(agent) || (/macintosh/i.test(agent) && navigator.maxTouchPoints > 1)) return "ios";
  return "desktop";
}
const noSubscription = () => () => {};

/** Which device is reading; null on the server so hydration matches. */
function usePlatform(): Platform {
  return useSyncExternalStore(noSubscription, detectPlatform, () => null);
}

function DownloadButton({ compact = false, placement }: { compact?: boolean; placement: "hero" | "bar" | "closing" }) {
  const { version, versionCode, apkUrl, apkSize } = androidRelease;
  const detail = [`v${version}`, apkSize].filter(Boolean).join(" · ");
  if (!apkUrl) return <span className={`editorial-primary dl-primary is-soon ${compact ? "is-compact" : ""}`} aria-disabled="true"><span>{compact ? "Soon" : "Download opens soon"}</span>{!compact && <small>{detail}</small>}</span>;
  return <a className={`editorial-primary dl-primary ${compact ? "is-compact" : ""}`} href={apkUrl} download onClick={() => trackEvent("apk_download_clicked", { version, version_code: versionCode, placement })}><Download size={compact ? 18 : 22} aria-hidden="true" /><span>{compact ? "Download" : "Download for Android"}</span>{!compact && <small>{detail}</small>}</a>;
}

function QrCard() {
  return <div className="dl-qr">
    <img src="/download/qr.svg" alt="QR code for fidelapp.et/download" width="96" height="96" />
    <p><strong>On a computer?</strong> Scan this with your Android phone and download Fidel there.</p>
  </div>;
}

export function DownloadPage() {
  const { version, minAndroid } = androidRelease;
  const chooseTheme = useAppearanceChoice();
  const platform = usePlatform();
  const heroCta = useRef<HTMLDivElement>(null);
  const closing = useRef<HTMLElement>(null);
  const [showBar, setShowBar] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const [greeting, setGreeting] = useState(0);
  const [hop, setHop] = useState(false);

  function greet() {
    setGreeting(current => (current + 1) % noelLines.length);
    setHop(true);
  }

  // Sections rise into view as they arrive. Without JavaScript everything is simply shown.
  useEffect(() => {
    const root = page.current;
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.classList.add("dl-motion");
    const reveal = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      reveal.unobserve(entry.target);
    }), { rootMargin: "0px 0px -12% 0px" });
    root.querySelectorAll("[data-reveal]").forEach(item => reveal.observe(item));
    return () => reveal.disconnect();
  }, []);

  // The phones lean toward the pointer on computers.
  function tilt(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse" || !hero.current) return;
    const box = hero.current.getBoundingClientRect();
    hero.current.style.setProperty("--tx", ((event.clientX - box.left) / box.width - .5).toFixed(3));
    hero.current.style.setProperty("--ty", ((event.clientY - box.top) / box.height - .5).toFixed(3));
  }
  function resetTilt() {
    hero.current?.style.setProperty("--tx", "0");
    hero.current?.style.setProperty("--ty", "0");
  }
  function spotlight(event: PointerEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--x", `${event.clientX - box.left}px`);
    event.currentTarget.style.setProperty("--y", `${event.clientY - box.top}px`);
  }

  // The phone bar appears once the hero button scrolls away, and steps aside for the closing band.
  useEffect(() => {
    const seen = new Map<Element, boolean>();
    const watch = new IntersectionObserver(entries => {
      entries.forEach(entry => seen.set(entry.target, entry.isIntersecting));
      const heroVisible = heroCta.current ? seen.get(heroCta.current) ?? true : true;
      const closeVisible = closing.current ? seen.get(closing.current) ?? false : false;
      setShowBar(!heroVisible && !closeVisible);
    });
    if (heroCta.current) watch.observe(heroCta.current);
    if (closing.current) watch.observe(closing.current);
    return () => watch.disconnect();
  }, []);

  function toggleTheme() {
    chooseTheme(document.documentElement.classList.contains("dark") ? "light" : "dark");
  }

  return <div className="fidel-editorial dl-page" ref={page}>
    <WovenGrid />
    <a className="editorial-skip" href="#download-main">Skip to content</a>
    <header className="editorial-header">
      <Link to="/" aria-label="Fidel home" className="editorial-wordmark"><FidelWordmark /></Link>
      <nav aria-label="Download page"><a href="#inside">Inside the app</a><a href="#install">How to install</a><a href="#questions">Questions</a></nav>
      <div className="editorial-header-actions">
        <button type="button" className="editorial-theme-toggle" onClick={toggleTheme} aria-label="Toggle light and dark appearance" title="Switch light or dark appearance">
          <Moon className="editorial-light-icon" size={21} aria-hidden="true" /><Sun className="editorial-dark-icon" size={21} aria-hidden="true" />
        </button>
        <Link to="/">Open web app</Link>
      </div>
    </header>

    <main id="download-main">
      <section className="dl-hero" aria-labelledby="dl-title" ref={hero} onPointerMove={tilt} onPointerLeave={resetTilt}>
        <div className="dl-hero-copy">
          <div className="dl-appline dl-in" style={{ "--d": 0 } as CSSProperties}>
            <img src="/fidel-icon-192.png" alt="" width="56" height="56" />
            <p><strong>Fidel for Android</strong><span>Ethiopian languages, word by word</span></p>
          </div>
          <h1 id="dl-title"><span className="dl-in" style={{ "--d": 1 } as CSSProperties}>Your roots,</span><span className="dl-in" style={{ "--d": 2 } as CSSProperties}>in your pocket.</span></h1>
          <p className="dl-lede dl-in" style={{ "--d": 3 } as CSSProperties}>Amharic, Afaan Oromoo and Tigrinya, a few words a day. Same account, same progress as the web.</p>
          <div className="dl-cta dl-in" style={{ "--d": 4 } as CSSProperties} ref={heroCta}><DownloadButton placement="hero" /></div>
          <p className="dl-facts dl-in" style={{ "--d": 5 } as CSSProperties}><span>Free</span><span>No ads</span><span>{minAndroid}+</span></p>
          {platform === "ios" && <p className="dl-platform-note">On an iPhone? This download is for Android. <Link to="/">Use Fidel on the web</Link> and add it to your Home Screen.</p>}
          {platform !== "android" && <QrCard />}
          <a className="editorial-hero-explore dl-explore" href="#install">How to install <ArrowDown size={20} aria-hidden="true" /></a>
        </div>

        <div className="dl-stage">
          <div className="dl-arch" aria-hidden="true" />
          <div className="dl-phones" aria-hidden="true">
            <figure className="dl-phone is-left"><img src="/download/screen-flashcard.webp" alt="" width="600" height="1332" loading="lazy" /></figure>
            <figure className="dl-phone is-center">
              <div className="dl-screens">
                <img src="/download/screen-learn.webp" alt="" width="600" height="1332" />
                <img src="/download/screen-flashcard.webp" alt="" width="600" height="1332" loading="lazy" />
                <img src="/download/screen-quest.webp" alt="" width="600" height="1332" loading="lazy" />
              </div>
            </figure>
            <figure className="dl-phone is-right"><img src="/download/screen-quest.webp" alt="" width="600" height="1332" loading="lazy" /></figure>
          </div>
          <div className="dl-chip is-om" lang="om" aria-hidden="true">Akkam!</div>
          <div className="dl-chip is-ti" lang="ti" aria-hidden="true">ከመይ?</div>
          <button type="button" className={`dl-noel ${hop ? "is-hopping" : ""}`} onClick={greet} onAnimationEnd={event => { if (event.animationName === "dl-hop") setHop(false); }} aria-label="Say hello to Noel">
            <span className="dl-noel-bubble" key={greeting} aria-live="polite"><span lang={noelLines[greeting].lang}>{noelLines[greeting].text}</span><small>{noelLines[greeting].note}</small></span>
            <span className="dl-noel-body"><NoelGuide step={noelLines[greeting].step} /></span>
          </button>
        </div>
      </section>

      <ul className="dl-proof" aria-label="At a glance" data-reveal>
        <li><strong>3</strong><span>languages to start with</span></li>
        <li><strong>1</strong><span>account on web and phone</span></li>
        <li><strong>0</strong><span>ads, and your data is never sold</span></li>
        <li><strong>{minAndroid.replace("Android ", "")}+</strong><span>Android version needed</span></li>
      </ul>

      <section id="inside" className="editorial-section dl-tour" aria-labelledby="inside-heading">
        <div className="editorial-section-intro" data-reveal>
          <h2 id="inside-heading">Everything you love on the web, made for your thumb.</h2>
          <p>Learn on the bus, review before bed. Your streak and words follow you between both.</p>
        </div>
        <div className="dl-tour-track" role="list">
          {tour.map((item, index) => <article role="listitem" key={item.title} className={`dl-tour-card tone-${index}`} data-reveal style={{ "--d": index } as CSSProperties} onPointerMove={spotlight}>
            <span className="dl-tour-tag">{item.tag}</span>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
            <div className="dl-tour-shot"><img src={item.image} alt="" width="600" height="1332" loading="lazy" /></div>
          </article>)}
        </div>
      </section>

      <section id="install" className="editorial-section dl-install" aria-labelledby="install-heading">
        <div className="editorial-section-intro" data-reveal>
          <h2 id="install-heading">Installed in about a minute.</h2>
          <p>Fidel comes straight from us, not the Play Store, so Android asks a couple of extra questions the first time. That’s normal.</p>
        </div>
        <ol className="dl-steps">
          <li className="dl-step" data-reveal style={{ "--d": 0 } as CSSProperties}>
            <span className="dl-step-number">1</span>
            <div className="dl-step-copy"><h3>Download</h3><p>Tap <strong>Download for Android</strong>. If Chrome asks, choose <strong>Download anyway</strong>.</p></div>
            <div className="dl-sheet" aria-hidden="true"><span className="dl-file"><Download size={16} />fidel-{version}.apk</span><span className="dl-sheet-row"><b>Cancel</b><b className="is-on">Download anyway</b></span></div>
          </li>
          <li className="dl-step" data-reveal style={{ "--d": 1 } as CSSProperties}>
            <span className="dl-step-number">2</span>
            <div className="dl-step-copy"><h3>Allow</h3><p>Open the file. If Android asks, tap <strong>Settings</strong> and turn on <strong>Allow from this source</strong>.</p></div>
            <div className="dl-sheet" aria-hidden="true"><span className="dl-sheet-title">Install unknown apps</span><span className="dl-toggle">Allow from this source<i /></span></div>
          </li>
          <li className="dl-step" data-reveal style={{ "--d": 2 } as CSSProperties}>
            <span className="dl-step-number">3</span>
            <div className="dl-step-copy"><h3>Install and sign in</h3><p>Tap <strong>Install</strong>, open Fidel and sign in with the account you already use.</p></div>
            <div className="dl-sheet is-app" aria-hidden="true"><img src="/fidel-icon-192.png" alt="" width="36" height="36" /><span className="dl-sheet-title">Fidel</span><span className="dl-install-chip">Install</span></div>
          </li>
        </ol>
        <aside className="dl-protect" data-reveal>
          <ShieldCheck size={28} aria-hidden="true" />
          <p><strong>Seeing a Play Protect warning?</strong> Google shows it for apps that aren’t on the Play Store yet. Tap <strong>More details</strong>, then <strong>Install anyway</strong>. Only install Fidel from fidelapp.et/download.</p>
        </aside>
      </section>

      <section id="questions" className="editorial-section dl-questions" aria-labelledby="questions-heading">
        <div className="editorial-section-intro" data-reveal>
          <h2 id="questions-heading">Good to know.</h2>
          <p>Short answers before you start.</p>
        </div>
        <div className="dl-faq" data-reveal>
          <details open><summary>How does Fidel stay up to date?</summary><p>Small fixes arrive on their own when you open the app. When a bigger update needs a new download, Fidel tells you and brings you back here. Your progress stays.</p></details>
          <details><summary>Will my progress carry over from the web?</summary><p>Yes. Sign in with the same account and your words, lessons and streak are already there.</p></details>
          <details><summary>I have an iPhone.</summary><p>The iPhone app isn’t ready yet. Open <Link to="/">fidelapp.et</Link> in Safari and tap Share, then Add to Home Screen, to keep Fidel one tap away.</p></details>
          <details><summary>I’m on Android 7.</summary><p>Open Settings, then Security, and turn on Unknown sources before you open the file. You can turn it off again once Fidel is installed.</p></details>
          <details><summary>What happens to my data?</summary><p>No ads, and your data is never sold. Read the <Link to="/privacy">Privacy Policy</Link>, or see <Link to="/delete-account">how to delete your account</Link>.</p></details>
        </div>
      </section>

      <section className="editorial-close dl-close" aria-labelledby="close-heading" ref={closing}>
        <div className="editorial-close-copy">
          <h2 id="close-heading">A little closer<br />to your roots.</h2>
          <p>Start with a greeting. Keep it with you every day.</p>
          <DownloadButton placement="closing" />
        </div>
        <span className="dl-close-noel" aria-hidden="true" data-reveal><NoelGuide step={5} /></span>
      </section>
    </main>

    <div className={`dl-bar ${showBar ? "is-shown" : ""}`}>
      <img src="/fidel-icon-192.png" alt="" width="40" height="40" />
      <p><strong>Fidel</strong><span>Free · No ads</span></p>
      <DownloadButton compact placement="bar" />
    </div>

    <div className="editorial-weave" aria-hidden="true"><svg width="100%" height="24"><defs><pattern id="fidel-tibeb-dl" width="48" height="24" patternUnits="userSpaceOnUse"><path d="M0 12 12 0 24 12 12 24ZM24 12 36 0 48 12 36 24Z" fill="none" stroke="currentColor" strokeWidth="3" /><path d="m6 12 6-6 6 6-6 6Zm24 0 6-6 6 6-6 6Z" fill="currentColor" /></pattern></defs><rect width="100%" height="24" fill="url(#fidel-tibeb-dl)" /></svg></div>
    <footer className="editorial-footer dl-footer">
      <div className="editorial-footer-main"><Link to="/" aria-label="Fidel home" className="editorial-wordmark"><FidelWordmark /></Link><p>Ethiopian languages. Everyday connections.</p><nav className="editorial-footer-links" aria-label="Policies"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/delete-account">Delete account</Link><Link to="/">Open web app <ArrowUpRight size={14} aria-hidden="true" /></Link></nav></div>
    </footer>
  </div>;
}
