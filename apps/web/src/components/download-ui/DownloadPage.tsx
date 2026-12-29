import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight, Download, Moon, ShieldCheck, Sun } from "lucide-react";
import { FidelWordmark } from "@/components/landing-ui/FidelWordmark";
import { NoelGuide } from "@/components/onboarding/NoelGuide";
import { WovenGrid } from "@/components/landing-ui/WovenGrid";
import { useAppearanceChoice } from "@/components/theme/ThemeProvider";
import { androidRelease } from "@/lib/android-release";
import { trackEvent } from "@/lib/analytics";
import { openInChromeUrl, useInAppBrowser, usePlatform } from "@/lib/platform";
import { SITE_URL } from "@/lib/seo";
import { InAppBrowserHelp, InstallGuide } from "./InstallHelp";
import "@/components/landing-ui/landing.css";
import "./download.css";
import { msg, t } from "@/i18n/translate";
import { Rich } from "@/i18n/parts";

const tour = [
  { image: "/download/screen-learn.webp", tag: msg("Learn"), title: msg("A path that knows where you are."), text: msg("Short lessons in order, with the next one always one tap away.") },
  { image: "/download/screen-flashcard.webp", tag: msg("Practise"), title: msg("Flashcards that talk back."), text: msg("Each word with its meaning, Ge’ez spelling and a native speaker’s voice.") },
  { image: "/download/screen-quest.webp", tag: msg("Explore"), title: msg("A village to walk through."), text: msg("Fidel Quest turns your words into small conversations along the trail.") },
];

// Noel, the book from the app, greets visitors. Tap to hear the next hello.
const noelLines = [
  { text: "Selam!", note: msg("Take me with you?"), lang: "en", step: 2 },
  { text: "ሰላም!", note: msg("Hello, in Amharic"), lang: "am", step: 5 },
  { text: "Akkam!", note: msg("Hello, in Afaan Oromoo"), lang: "om", step: 3 },
  { text: "ከመይ?", note: msg("How are you, in Tigrinya"), lang: "ti", step: 0 },
  { text: msg("One word a day"), note: msg("That’s all it takes."), lang: "en", step: 4 },
];

type Placement = "hero" | "bar" | "closing";

function DownloadButton({ compact = false, placement, onDownload }: { compact?: boolean; placement: Placement; onDownload: (placement: Placement) => void }) {
  const inApp = useInAppBrowser();
  const { version, apkUrl, apkSize } = androidRelease;
  const detail = [`v${version}`, apkSize].filter(Boolean).join(" · ");
  if (!apkUrl) return <span className={`editorial-primary dl-primary is-soon ${compact ? "is-compact" : ""}`} aria-disabled="true"><span>{compact ? t("Soon") : t("Download opens soon")}</span>{!compact && <small>{detail}</small>}</span>;
  if (inApp) return <a className={`editorial-primary dl-primary ${compact ? "is-compact" : ""}`} href={openInChromeUrl(`${SITE_URL}/download`)} onClick={() => trackEvent("apk_open_in_chrome_clicked", { placement })}><ArrowUpRight size={compact ? 18 : 22} aria-hidden="true" /><span>{t("Open in Chrome")}</span></a>;
  return <a className={`editorial-primary dl-primary ${compact ? "is-compact" : ""}`} href={apkUrl} download onClick={() => onDownload(placement)}><Download size={compact ? 18 : 22} aria-hidden="true" /><span>{compact ? t("Download") : t("Download for Android")}</span>{!compact && <small>{detail}</small>}</a>;
}

function QrCard() {
  return <div className="dl-qr">
    <img src="/download/qr.svg" alt={t("QR code for fidelapp.et/download")} width="96" height="96" />
    <p><strong>{t("On a computer?")}</strong> {t("Scan this with your Android phone and download Fidel there.")}</p>
  </div>;
}

export function DownloadPage() {
  const { version, versionCode, minAndroid } = androidRelease;
  const chooseTheme = useAppearanceChoice();
  const platform = usePlatform();
  const inApp = useInAppBrowser();
  const [guideOpen, setGuideOpen] = useState(false);
  const heroCta = useRef<HTMLDivElement>(null);
  const closing = useRef<HTMLElement>(null);
  const [showBar, setShowBar] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const [greeting, setGreeting] = useState(0);
  const [hop, setHop] = useState(false);

  // The link itself starts the download; on Android the visitor still has to install the file.
  function downloadStarted(placement: Placement) {
    trackEvent("apk_download_clicked", { version, version_code: versionCode, placement });
    if (platform === "android") setGuideOpen(true);
  }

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
    <a className="editorial-skip" href="#download-main">{t("Skip to content")}</a>
    <header className="editorial-header">
      <Link to="/" aria-label={t("Fidel home")} className="editorial-wordmark"><FidelWordmark /></Link>
      <nav aria-label={t("Download page")}><a href="#inside">{t("Inside the app")}</a><a href="#install">{t("How to install")}</a><a href="#questions">{t("Questions")}</a></nav>
      <div className="editorial-header-actions">
        <button type="button" className="editorial-theme-toggle" onClick={toggleTheme} aria-label={t("Toggle light and dark appearance")} title={t("Switch light or dark appearance")}>
          <Moon className="editorial-light-icon" size={21} aria-hidden="true" /><Sun className="editorial-dark-icon" size={21} aria-hidden="true" />
        </button>
        <Link to="/">{t("Open web app")}</Link>
      </div>
    </header>

    <main id="download-main">
      <section className="dl-hero" aria-labelledby="dl-title" ref={hero} onPointerMove={tilt} onPointerLeave={resetTilt}>
        <div className="dl-hero-copy">
          <div className="dl-appline dl-in" style={{ "--d": 0 } as CSSProperties}>
            <img src="/fidel-icon-192.png" alt="" width="56" height="56" />
            <p><strong>{t("Fidel for Android")}</strong><span>{t("Ethiopian languages, word by word")}</span></p>
          </div>
          <h1 id="dl-title"><span className="dl-in" style={{ "--d": 1 } as CSSProperties}>{t("Your roots,")}</span><span className="dl-in" style={{ "--d": 2 } as CSSProperties}>{t("in your pocket.")}</span></h1>
          <p className="dl-lede dl-in" style={{ "--d": 3 } as CSSProperties}>{t("Amharic, Afaan Oromoo and Tigrinya, a few words a day. Same account, same progress as the web.")}</p>
          <div className="dl-cta dl-in" style={{ "--d": 4 } as CSSProperties} ref={heroCta}><DownloadButton placement="hero" onDownload={downloadStarted} /></div>
          {inApp && <InAppBrowserHelp onDownloadHere={() => downloadStarted("hero")} />}
          <p className="dl-facts dl-in" style={{ "--d": 5 } as CSSProperties}><span>{t("Free")}</span><span>{t("No ads")}</span><span>{minAndroid}+</span></p>
          {platform === "ios" && <p className="dl-platform-note"><Rich text={msg("On an iPhone? This download is for Android. {link} and add it to your Home Screen.")} values={{ link: <Link to="/">{t("Use Fidel on the web")}</Link> }} /></p>}
          {platform !== "android" && <QrCard />}
          <a className="editorial-hero-explore dl-explore" href="#install">{t("How to install")} <ArrowDown size={20} aria-hidden="true" /></a>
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
          <button type="button" className={`dl-noel ${hop ? "is-hopping" : ""}`} onClick={greet} onAnimationEnd={event => { if (event.animationName === "dl-hop") setHop(false); }} aria-label={t("Say hello to Noel")}>
            <span className="dl-noel-bubble" key={greeting} aria-live="polite"><span lang={noelLines[greeting].lang}>{t(noelLines[greeting].text)}</span><small>{t(noelLines[greeting].note)}</small></span>
            <span className="dl-noel-body"><NoelGuide step={noelLines[greeting].step} /></span>
          </button>
        </div>
      </section>

      <ul className="dl-proof" aria-label={t("At a glance")} data-reveal>
        <li><strong>3</strong><span>{t("languages to start with")}</span></li>
        <li><strong>1</strong><span>{t("account on web and phone")}</span></li>
        <li><strong>0</strong><span>{t("ads, and your data is never sold")}</span></li>
        <li><strong>{minAndroid.replace("Android ", "")}+</strong><span>{t("Android version needed")}</span></li>
      </ul>

      <section id="inside" className="editorial-section dl-tour" aria-labelledby="inside-heading">
        <div className="editorial-section-intro" data-reveal>
          <h2 id="inside-heading">{t("Everything you love on the web, made for your thumb.")}</h2>
          <p>{t("Learn on the bus, review before bed. Your streak and words follow you between both.")}</p>
        </div>
        <div className="dl-tour-track" role="list">
          {tour.map((item, index) => <article role="listitem" key={item.title} className={`dl-tour-card tone-${index}`} data-reveal style={{ "--d": index } as CSSProperties} onPointerMove={spotlight}>
            <span className="dl-tour-tag">{t(item.tag)}</span>
            <h3>{t(item.title)}</h3>
            <p>{t(item.text)}</p>
            <div className="dl-tour-shot"><img src={item.image} alt="" width="600" height="1332" loading="lazy" /></div>
          </article>)}
        </div>
      </section>

      <section id="install" className="editorial-section dl-install" aria-labelledby="install-heading">
        <div className="editorial-section-intro" data-reveal>
          <h2 id="install-heading">{t("Installed in about a minute.")}</h2>
          <p>{t("Fidel comes straight from us, not the Play Store, so Android asks a couple of extra questions the first time. That’s normal.")}</p>
        </div>
        <ol className="dl-steps">
          <li className="dl-step" data-reveal style={{ "--d": 0 } as CSSProperties}>
            <span className="dl-step-number">1</span>
            <div className="dl-step-copy"><h3>{t("Download")}</h3><p><Rich text={msg("Tap {download}. If Chrome asks, choose {anyway}.")} values={{ download: <strong>{t("Download for Android")}</strong>, anyway: <strong>{t("Download anyway")}</strong> }} /></p></div>
            <div className="dl-sheet" aria-hidden="true"><span className="dl-file"><Download size={16} />fidel-{version}.apk</span><span className="dl-sheet-row"><b>{t("Cancel")}</b><b className="is-on">{t("Download anyway")}</b></span></div>
          </li>
          <li className="dl-step" data-reveal style={{ "--d": 1 } as CSSProperties}>
            <span className="dl-step-number">2</span>
            <div className="dl-step-copy"><h3>{t("Allow")}</h3><p><Rich text={msg("Open the file. If Android asks, tap {settings} and turn on {allow}.")} values={{ settings: <strong>{t("Settings")}</strong>, allow: <strong>{t("Allow from this source")}</strong> }} /></p></div>
            <div className="dl-sheet" aria-hidden="true"><span className="dl-sheet-title">{t("Install unknown apps")}</span><span className="dl-toggle">{t("Allow from this source")}<i /></span></div>
          </li>
          <li className="dl-step" data-reveal style={{ "--d": 2 } as CSSProperties}>
            <span className="dl-step-number">3</span>
            <div className="dl-step-copy"><h3>{t("Install and sign in")}</h3><p><Rich text={msg("Tap {install}, open Fidel and sign in with the account you already use.")} values={{ install: <strong>{t("Install")}</strong> }} /></p></div>
            <div className="dl-sheet is-app" aria-hidden="true"><img src="/fidel-icon-192.png" alt="" width="36" height="36" /><span className="dl-sheet-title">Fidel</span><span className="dl-install-chip">{t("Install")}</span></div>
          </li>
        </ol>
        <aside className="dl-protect" data-reveal>
          <ShieldCheck size={28} aria-hidden="true" />
          <p><strong>{t("Seeing a Play Protect warning?")}</strong> <Rich text={msg("Google shows it for apps that aren’t on the Play Store yet. Tap {details}, then {anyway}. Only install Fidel from fidelapp.et/download.")} values={{ details: <strong>{t("More details")}</strong>, anyway: <strong>{t("Install anyway")}</strong> }} /></p>
        </aside>
      </section>

      <section id="questions" className="editorial-section dl-questions" aria-labelledby="questions-heading">
        <div className="editorial-section-intro" data-reveal>
          <h2 id="questions-heading">{t("Good to know.")}</h2>
          <p>{t("Short answers before you start.")}</p>
        </div>
        <div className="dl-faq" data-reveal>
          <details open><summary>{t("How does Fidel stay up to date?")}</summary><p>{t("Small fixes arrive on their own when you open the app. When a bigger update needs a new download, Fidel tells you and brings you back here. Your progress stays.")}</p></details>
          <details><summary>{t("Will my progress carry over from the web?")}</summary><p>{t("Yes. Sign in with the same account and your words, lessons and streak are already there.")}</p></details>
          <details><summary>{t("I have an iPhone.")}</summary><p><Rich text={msg("The iPhone app isn’t ready yet. Open {site} in Safari and tap Share, then Add to Home Screen, to keep Fidel one tap away.")} values={{ site: <Link to="/">fidelapp.et</Link> }} /></p></details>
          <details><summary>{t("I’m on Android 7.")}</summary><p>{t("Open Settings, then Security, and turn on Unknown sources before you open the file. You can turn it off again once Fidel is installed.")}</p></details>
          <details><summary>{t("What happens to my data?")}</summary><p><Rich text={msg("No ads, and your data is never sold. Read the {policy}, or see {deletion}.")} values={{ policy: <Link to="/privacy">{t("Privacy Policy")}</Link>, deletion: <Link to="/delete-account">{t("how to delete your account")}</Link> }} /></p></details>
        </div>
      </section>

      <section className="editorial-close dl-close" aria-labelledby="close-heading" ref={closing}>
        <div className="editorial-close-copy">
          <h2 id="close-heading">{t("A little closer")}<br />{t("to your roots.")}</h2>
          <p>{t("Start with a greeting. Keep it with you every day.")}</p>
          <DownloadButton placement="closing" onDownload={downloadStarted} />
        </div>
        <span className="dl-close-noel" aria-hidden="true" data-reveal><NoelGuide step={5} /></span>
      </section>
    </main>

    <div className={`dl-bar ${showBar ? "is-shown" : ""}`}>
      <img src="/fidel-icon-192.png" alt="" width="40" height="40" />
      <p><strong>Fidel</strong><span>{t("Free · No ads")}</span></p>
      <DownloadButton compact placement="bar" onDownload={downloadStarted} />
    </div>
    <InstallGuide open={guideOpen} onClose={() => setGuideOpen(false)} />

    <div className="editorial-weave" aria-hidden="true"><svg width="100%" height="24"><defs><pattern id="fidel-tibeb-dl" width="48" height="24" patternUnits="userSpaceOnUse"><path d="M0 12 12 0 24 12 12 24ZM24 12 36 0 48 12 36 24Z" fill="none" stroke="currentColor" strokeWidth="3" /><path d="m6 12 6-6 6 6-6 6Zm24 0 6-6 6 6-6 6Z" fill="currentColor" /></pattern></defs><rect width="100%" height="24" fill="url(#fidel-tibeb-dl)" /></svg></div>
    <footer className="editorial-footer dl-footer">
      <div className="editorial-footer-main"><Link to="/" aria-label={t("Fidel home")} className="editorial-wordmark"><FidelWordmark /></Link><p>{t("Ethiopian languages. Everyday connections.")}</p><nav className="editorial-footer-links" aria-label={t("Policies")}><Link to="/privacy">{t("Privacy")}</Link><Link to="/terms">{t("Terms")}</Link><Link to="/delete-account">{t("Delete account")}</Link><Link to="/">{t("Open web app")} <ArrowUpRight size={14} aria-hidden="true" /></Link></nav></div>
    </footer>
  </div>;
}
