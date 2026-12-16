import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight, Download, Moon, ShieldCheck, Sun } from "lucide-react";
import { FidelWordmark } from "@/components/landing-ui/FidelWordmark";
import { WovenGrid } from "@/components/landing-ui/WovenGrid";
import { useAppearanceChoice } from "@/components/theme/ThemeProvider";
import { androidRelease } from "@/lib/android-release";
import "@/components/landing-ui/landing.css";
import "./download.css";

const inside = [
  { title: "Flashcards that talk.", text: "Every new word with its meaning, its Ge’ez spelling and a native speaker’s voice." },
  { title: "A village to walk.", text: "Fidel Quest turns your words into small conversations along the trail." },
  { title: "Words that come back.", text: "Review brings each word back right before you’d forget it, with a daily reminder if you want one." },
];

function DownloadButton({ className = "" }: { className?: string }) {
  const { version, apkUrl } = androidRelease;
  if (!apkUrl) return <span className={`editorial-primary dl-primary is-soon ${className}`} aria-disabled="true">Download opens soon <span className="dl-version">v{version}</span></span>;
  return <a className={`editorial-primary dl-primary ${className}`} href={apkUrl} download>Download for Android <Download size={22} aria-hidden="true" /></a>;
}

export function DownloadPage() {
  const { version, minAndroid } = androidRelease;
  const chooseTheme = useAppearanceChoice();

  function toggleTheme() {
    chooseTheme(document.documentElement.classList.contains("dark") ? "light" : "dark");
  }

  return <div className="fidel-editorial dl-page">
    <WovenGrid />
    <a className="editorial-skip" href="#download-main">Skip to content</a>
    <header className="editorial-header">
      <Link to="/" aria-label="Fidel home" className="editorial-wordmark"><FidelWordmark /></Link>
      <nav aria-label="Download page"><a href="#inside">What’s inside</a><a href="#install">How to install</a><a href="#questions">Questions</a></nav>
      <div className="editorial-header-actions">
        <button type="button" className="editorial-theme-toggle" onClick={toggleTheme} aria-label="Toggle light and dark appearance" title="Switch light or dark appearance">
          <Moon className="editorial-light-icon" size={21} aria-hidden="true" /><Sun className="editorial-dark-icon" size={21} aria-hidden="true" />
        </button>
        <Link to="/">Learn on the web</Link>
      </div>
    </header>

    <main id="download-main">
      <section className="editorial-hero dl-hero" aria-labelledby="dl-title">
        <div className="editorial-hero-copy">
          <p className="dl-eyebrow"><i aria-hidden="true" />Fidel for Android</p>
          <h1 id="dl-title">Your roots,<br />in your pocket.</h1>
          <p>Amharic, Afaan Oromoo and Tigrinya, a few words a day. Same account and same progress as fidelapp.et.</p>
          <DownloadButton />
          <a className="editorial-hero-explore" href="#install">How to install <ArrowDown size={20} aria-hidden="true" /></a>
          <p className="dl-facts">Free · {minAndroid} or newer · Version {version}</p>
        </div>

        <div className="dl-stage" aria-hidden="true">
          <figure className="dl-phone is-left"><img src="/download/screen-flashcard.webp" alt="" width="600" height="1332" loading="lazy" /></figure>
          <figure className="dl-phone is-center"><img src="/download/screen-learn.webp" alt="" width="600" height="1332" /></figure>
          <figure className="dl-phone is-right"><img src="/download/screen-quest.webp" alt="" width="600" height="1332" loading="lazy" /></figure>
          <div className="editorial-word-float dl-word"><strong lang="om">Akkam</strong><span>Ak-kam</span><span>Hello / How are you?</span><span className="portrait-word-language"><i />Afaan Oromoo</span></div>
        </div>
      </section>

      <section id="inside" className="editorial-section" aria-labelledby="inside-heading">
        <div className="editorial-section-intro">
          <h2 id="inside-heading">The whole course,<br />one tap away.</h2>
          <p>Everything from the web, made for your phone. Your streak and words follow you between both.</p>
        </div>
        <div className="editorial-learning-methods">
          {inside.map(item => <article key={item.title}><h3>{item.title}</h3><p>{item.text}</p></article>)}
        </div>
      </section>

      <section id="install" className="editorial-section dl-install" aria-labelledby="install-heading">
        <div className="editorial-section-intro">
          <h2 id="install-heading">Installed in<br />about a minute.</h2>
          <p>Fidel comes straight from us, not the Play Store, so Android asks a couple of extra questions the first time.</p>
        </div>
        <ol className="dl-steps">
          <li className="dl-step is-paper">
            <span className="dl-step-label">Step 1</span>
            <h3>Download.</h3>
            <div className="dl-sheet" aria-hidden="true"><span className="dl-file"><Download size={16} />fidel-{version}.apk</span><span className="dl-sheet-row"><b>Cancel</b><b className="is-on">Download anyway</b></span></div>
            <p>Tap <strong>Download for Android</strong>. If Chrome warns about the file, choose <strong>Download anyway</strong>.</p>
          </li>
          <li className="dl-step is-field">
            <span className="dl-step-label">Step 2</span>
            <h3>Allow.</h3>
            <div className="dl-sheet" aria-hidden="true"><span className="dl-sheet-title">Install unknown apps</span><span className="dl-toggle">Allow from this source<i /></span></div>
            <p>Open the file. If Android asks, tap <strong>Settings</strong>, turn on <strong>Allow from this source</strong> and go back.</p>
          </li>
          <li className="dl-step is-accent">
            <span className="dl-step-label">Step 3</span>
            <h3>Install and sign in.</h3>
            <div className="dl-sheet is-app" aria-hidden="true"><img src="/fidel-icon-192.png" alt="" width="40" height="40" /><span className="dl-sheet-title">Fidel</span><span className="dl-install-chip">Install</span></div>
            <p>Tap <strong>Install</strong>, open Fidel and sign in with the account you already use, or make a new one.</p>
          </li>
        </ol>
        <aside className="editorial-install dl-protect">
          <div><h2><ShieldCheck size={26} aria-hidden="true" />Seeing a Play Protect warning?</h2><p>Google shows it for apps that aren’t on the Play Store yet. Tap <strong>More details</strong>, then <strong>Install anyway</strong>. Only install Fidel from fidelapp.et/download.</p></div>
        </aside>
      </section>

      <section id="questions" className="editorial-section dl-questions" aria-labelledby="questions-heading">
        <div className="editorial-section-intro">
          <h2 id="questions-heading">Good to know.</h2>
          <p>Small answers before you start.</p>
        </div>
        <div className="dl-faq">
          <details open><summary>How does Fidel stay up to date?</summary><p>Small fixes arrive on their own when you open the app. When a bigger update needs a new download, Fidel tells you and brings you back here. Your progress stays.</p></details>
          <details><summary>I have an iPhone.</summary><p>The iPhone app isn’t ready yet. Open <Link to="/">fidelapp.et</Link> in Safari and tap Share, then Add to Home Screen, to keep Fidel one tap away.</p></details>
          <details><summary>I’m on Android 7.</summary><p>Open Settings, then Security, and turn on Unknown sources before you open the file. You can turn it off again once Fidel is installed.</p></details>
          <details><summary>What happens to my data?</summary><p>No ads, and your data is never sold. Read the <Link to="/privacy">Privacy Policy</Link>, or see <Link to="/delete-account">how to delete your account</Link>.</p></details>
        </div>
      </section>

      <section className="editorial-close" aria-labelledby="close-heading">
        <div className="editorial-close-copy">
          <h2 id="close-heading">A little closer<br />to your roots.</h2>
          <p>Start with a greeting. Keep it with you every day.</p>
          <DownloadButton />
        </div>
      </section>
    </main>

    <div className="editorial-weave" aria-hidden="true"><svg width="100%" height="24"><defs><pattern id="fidel-tibeb-dl" width="48" height="24" patternUnits="userSpaceOnUse"><path d="M0 12 12 0 24 12 12 24ZM24 12 36 0 48 12 36 24Z" fill="none" stroke="currentColor" strokeWidth="3" /><path d="m6 12 6-6 6 6-6 6Zm24 0 6-6 6 6-6 6Z" fill="currentColor" /></pattern></defs><rect width="100%" height="24" fill="url(#fidel-tibeb-dl)" /></svg></div>
    <footer className="editorial-footer">
      <div className="editorial-footer-main"><Link to="/" aria-label="Fidel home" className="editorial-wordmark"><FidelWordmark /></Link><p>Ethiopian languages. Everyday connections.</p><nav className="editorial-footer-links" aria-label="Policies"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/delete-account">Delete account</Link><Link to="/">Learn on the web <ArrowUpRight size={14} aria-hidden="true" /></Link></nav></div>
    </footer>
  </div>;
}
