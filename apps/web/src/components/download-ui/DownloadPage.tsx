import { Link } from "@tanstack/react-router";
import { AlarmClock, ArrowDown, BookOpen, Check, Download, Map, Repeat2, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { FidelWordmark } from "@/components/landing-ui/FidelWordmark";
import { androidRelease } from "@/lib/android-release";
import "@/components/landing-ui/landing.css";
import "./download.css";

// Fidel letters drifting behind the hero: the first sounds a learner meets.
const glyphs: [string, number, number, number, number][] = [
  // letter, left %, top %, size px, rotation deg
  ["ፊ", 4, 8, 150, -12], ["ደ", 30, 62, 120, 8], ["ል", 44, 4, 96, 14], ["ሀ", 60, 70, 140, -6],
  ["ሰ", 88, 6, 130, 10], ["መ", 18, 84, 90, -18], ["አ", 92, 58, 110, -10], ["ቀ", 74, 30, 80, 20],
];

const features = [
  { icon: BookOpen, title: "Flashcards that talk", text: "Every new word with its meaning, Ge’ez spelling and a native speaker’s voice." },
  { icon: Map, title: "Fidel Quest", text: "Walk the village trail and use your words in real little conversations." },
  { icon: Repeat2, title: "Review that remembers", text: "Words come back right before you’d forget them, so they stick." },
  { icon: AlarmClock, title: "A daily nudge", text: "Set a reminder that rings like an alarm, even on a locked phone." },
];

export function DownloadPage() {
  const { version, apkUrl, minAndroid } = androidRelease;
  const ready = Boolean(apkUrl);
  return <div className="fidel-editorial dl-page">
    <section className="dl-hero" aria-labelledby="dl-title">
      <div className="dl-glyphs" aria-hidden="true">{glyphs.map(([g, left, top, size, turn]) => <span key={g} style={{ left: `${left}%`, top: `${top}%`, fontSize: size, transform: `rotate(${turn}deg)` }}>{g}</span>)}</div>
      <header className="dl-top">
        <Link to="/" aria-label="Fidel home" className="dl-wordmark"><FidelWordmark /></Link>
        <Link to="/" className="dl-top-link">Learn on the web</Link>
      </header>

      <div className="dl-hero-grid">
        <div className="dl-hero-copy">
          <p className="dl-eyebrow"><Smartphone size={16} aria-hidden="true" />Fidel for Android · Free</p>
          <h1 id="dl-title">Your roots,<br /><em>in your pocket.</em></h1>
          <p className="dl-lede">Learn Amharic, Afaan Oromoo and Tigrinya a few words a day. Same account, same progress as fidelapp.et.</p>
          <div className="dl-cta">
            {ready
              ? <a className="dl-button" href={apkUrl} download><Download size={22} aria-hidden="true" /><span>Download for Android<small>Version {version}</small></span></a>
              : <span className="dl-button is-soon" aria-disabled="true"><Sparkles size={22} aria-hidden="true" /><span>Download opens soon<small>Version {version}</small></span></span>}
            <a className="dl-how" href="#install">How to install<ArrowDown size={16} aria-hidden="true" /></a>
          </div>
          <ul className="dl-facts">
            <li><Check size={15} aria-hidden="true" />{minAndroid} or newer</li>
            <li><Check size={15} aria-hidden="true" />No Play Store needed</li>
            <li><Check size={15} aria-hidden="true" />Updates itself</li>
          </ul>
        </div>

        <div className="dl-stage" aria-hidden="true">
          <figure className="dl-phone is-left"><img src="/download/screen-flashcard.webp" alt="" width="600" height="1332" loading="lazy" /></figure>
          <figure className="dl-phone is-center"><img src="/download/screen-learn.webp" alt="" width="600" height="1332" /></figure>
          <figure className="dl-phone is-right"><img src="/download/screen-quest.webp" alt="" width="600" height="1332" loading="lazy" /></figure>
          <div className="dl-bubble is-om"><img src="/characters/om/hawwii.svg" alt="" /><span lang="om">Akkam!</span></div>
          <div className="dl-bubble is-am"><img src="/characters/am/almaz.svg" alt="" /><span lang="am">ሰላም!</span></div>
          <div className="dl-bubble is-ti"><img src="/characters/ti/kidan.svg" alt="" /><span lang="ti">ከመይ?</span></div>
        </div>
      </div>
      <div className="dl-weave" aria-hidden="true" />
    </section>

    <main>
      <section className="dl-features" aria-label="What’s inside">
        {features.map(({ icon: Icon, title, text }) => <article key={title} className="dl-feature">
          <span className="dl-feature-icon"><Icon size={22} aria-hidden="true" /></span>
          <h2>{title}</h2>
          <p>{text}</p>
        </article>)}
      </section>

      <section id="install" className="dl-install" aria-labelledby="install-title">
        <p className="dl-kicker">Three taps, about a minute</p>
        <h2 id="install-title">How to install</h2>
        <ol className="dl-steps">
          <li className="dl-step">
            <div className="dl-art" aria-hidden="true">
              <div className="dl-mini-sheet"><span className="dl-mini-file"><Download size={16} />fidel-{version}.apk</span><span className="dl-mini-row"><b>Cancel</b><b className="is-accent">Download anyway</b></span></div>
            </div>
            <span className="dl-step-number">1</span>
            <h3>Download</h3>
            <p>Tap <strong>Download for Android</strong>. If Chrome warns about the file, tap <strong>Download anyway</strong>.</p>
          </li>
          <li className="dl-step">
            <div className="dl-art" aria-hidden="true">
              <div className="dl-mini-sheet"><span className="dl-mini-title">Install unknown apps</span><span className="dl-mini-toggle">Allow from this source<i /></span></div>
            </div>
            <span className="dl-step-number">2</span>
            <h3>Allow</h3>
            <p>Open the file. If Android asks, tap <strong>Settings</strong>, turn on <strong>Allow from this source</strong>, then go back.</p>
          </li>
          <li className="dl-step">
            <div className="dl-art" aria-hidden="true">
              <div className="dl-mini-sheet is-install"><img src="/fidel-icon-192.png" alt="" width="44" height="44" /><span className="dl-mini-title">Fidel</span><span className="dl-mini-install">Install</span></div>
            </div>
            <span className="dl-step-number">3</span>
            <h3>Install &amp; sign in</h3>
            <p>Tap <strong>Install</strong>, open Fidel, and sign in with your account, or make a new one.</p>
          </li>
        </ol>

        <aside className="dl-protect">
          <ShieldCheck size={30} aria-hidden="true" />
          <div>
            <h3>Seeing a Play Protect warning?</h3>
            <p>Google shows it for apps that aren’t on the Play Store yet. Tap <strong>More details</strong>, then <strong>Install anyway</strong>, or let it scan Fidel first. Only install Fidel from <strong>fidelapp.et/download</strong>.</p>
          </div>
        </aside>

        <details className="dl-older">
          <summary>Using Android 7?</summary>
          <p>Open <strong>Settings → Security</strong> and turn on <strong>Unknown sources</strong> before you open the file. You can turn it off again once Fidel is installed.</p>
        </details>
      </section>

      <section className="dl-notes" aria-label="Good to know">
        <article><h2>Always up to date</h2><p>Small fixes arrive on their own when you open Fidel. When a bigger update needs a new download, the app tells you and brings you back here. Your progress stays.</p></article>
        <article><h2>On an iPhone?</h2><p>The iPhone app isn’t ready yet. Open <Link to="/">fidelapp.et</Link> in Safari and tap Share → Add to Home Screen to keep Fidel one tap away.</p></article>
        <article><h2>Your data</h2><p>No ads, and your data is never sold. Read the <Link to="/privacy">Privacy Policy</Link>, or see <Link to="/delete-account">how to delete your account</Link>.</p></article>
      </section>
    </main>

    <footer className="dl-footer">
      <Link to="/" aria-label="Fidel home" className="dl-wordmark"><FidelWordmark /></Link>
      <nav aria-label="Policies"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/delete-account">Delete account</Link></nav>
    </footer>
  </div>;
}
