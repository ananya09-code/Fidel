import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BellRing, Globe, RefreshCw, Smartphone, Volume2 } from "lucide-react";
import { NoelGuide } from "@/components/onboarding/NoelGuide";
import { InstallFidel } from "@/components/install/InstallFidel";
import { trackEvent } from "@/lib/analytics";
import type { Platform } from "@/lib/platform";
import "./learn-anywhere.css";

/** Phone and browser side by side, so nobody has to wonder which one to pick. */
export function LearnAnywhere({ start, platform }: { start: string; platform: Platform | null }) {
  const android = platform === "android";
  const ios = platform === "ios";
  return (
    <section id="anywhere" className="editorial-section anywhere" aria-labelledby="anywhere-heading">
      <div className="editorial-section-intro">
        <h2 id="anywhere-heading">Learn anywhere. Pick up where you left off.</h2>
        <p>One Fidel account keeps your words, streak and lessons the same on your Android phone and in your browser. Start on one, finish on the other.</p>
      </div>

      <div className="anywhere-stage" aria-hidden="true">
        <div className="anywhere-browser">
          <div className="anywhere-browser-bar"><i /><i /><i /><span>fidelapp.et/Learn</span></div>
          <div className="anywhere-browser-body">
            <div className="anywhere-lesson-top"><span>Greetings · Lesson 2</span><span>6 / 10</span></div>
            <div className="anywhere-track"><span /></div>
            <div className="anywhere-word">
              <strong lang="om">Akkam</strong>
              <span>Ak-kam</span>
              <em><Volume2 size={16} /> Listen</em>
            </div>
            <div className="anywhere-choices"><span>Thank you</span><span className="is-right">Hello</span><span>Goodbye</span></div>
          </div>
        </div>
        <svg className="anywhere-thread" viewBox="0 0 220 120" preserveAspectRatio="none"><path d="M4 60 C 60 0, 160 120, 216 60" /></svg>
        <span className="anywhere-sync"><RefreshCw size={15} /> Same progress</span>
        <figure className="anywhere-phone"><img src="/download/screen-learn.webp" alt="" width="600" height="1332" loading="lazy" /></figure>
        <div className="anywhere-noel"><NoelGuide step={3} /></div>
      </div>

      <div className="anywhere-options">
        <article className={`anywhere-option ${android ? "is-suggested" : ""}`}>
          <span className="anywhere-option-icon"><Smartphone size={22} aria-hidden="true" /></span>
          <h3>The Android app</h3>
          <ul>
            <li><BellRing size={16} aria-hidden="true" /> Daily reminders, even with the phone locked</li>
            <li><Volume2 size={16} aria-hidden="true" /> Native voices, sized for your thumb</li>
          </ul>
          {ios
            ? <p className="anywhere-note">The app is Android only for now. On iPhone, Fidel works in Safari.</p>
            : <Link className="editorial-primary anywhere-cta" to="/download" onClick={() => trackEvent("app_link_clicked", { placement: "anywhere" })}>Get the Android app <ArrowUpRight size={20} aria-hidden="true" /></Link>}
          {platform === "desktop" && <div className="anywhere-qr">
            <img src="/download/qr.svg" alt="QR code for fidelapp.et/download" width="76" height="76" loading="lazy" />
            <p>Scan with your Android phone to get the app there.</p>
          </div>}
        </article>
        <article className={`anywhere-option ${android ? "" : "is-suggested"}`}>
          <span className="anywhere-option-icon"><Globe size={22} aria-hidden="true" /></span>
          <h3>In your browser</h3>
          <ul>
            <li><Globe size={16} aria-hidden="true" /> Nothing to install, on any computer or iPhone</li>
            <li><RefreshCw size={16} aria-hidden="true" /> Sign in on the app later and carry on</li>
          </ul>
          <Link className={android ? "anywhere-secondary" : "editorial-primary anywhere-cta"} to={start}>Start learning free <ArrowUpRight size={20} aria-hidden="true" /></Link>
          {!android && <InstallFidel className="anywhere-install" buttonClassName="anywhere-install-button" />}
        </article>
      </div>
    </section>
  );
}
