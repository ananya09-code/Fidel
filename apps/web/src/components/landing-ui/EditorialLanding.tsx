import { Link } from "@tanstack/react-router";
import { useAuth } from "@clerk/tanstack-react-start";
import { ArrowDown, ArrowUpRight, Download, Moon, Sun } from "lucide-react";
import { useAppearanceChoice } from "@/components/theme/ThemeProvider";
import { PortraitStage } from "./PortraitStage";
import { WovenGrid } from "./WovenGrid";
import { FidelWordmark } from "./FidelWordmark";
import { LanguageAtlas } from "./LanguageAtlas";
import { LanguageDeck } from "./LanguageDeck";
import { LessonPreview } from "./LessonPreview";
import { photoCredits } from "./content";
import { trackEvent } from "@/lib/analytics";
import { usePlatform } from "@/lib/platform";
import "./landing.css";
import { msg, t } from "@/i18n/translate";
import { Rich } from "@/i18n/parts";
import { LanguageSwitch } from "@/components/language/LanguageSwitch";

export function EditorialLanding() {
  const { isSignedIn } = useAuth();
  const chooseTheme = useAppearanceChoice();
  const platform = usePlatform();
  const start = isSignedIn ? "/Home" : "/sign-up";
  const appClick = (placement: string) => () => trackEvent("app_link_clicked", { placement, platform: platform ?? "unknown" });

  function toggleTheme() {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
    chooseTheme(next);
  }

  return (
    <div className="fidel-editorial editorial-landing">
      <WovenGrid />
      <a className="editorial-skip" href="#landing-main">{t("Skip to content")}</a>
      <header className="editorial-header">
        <Link to="/" aria-label={t("Fidel home")} className="editorial-wordmark"><FidelWordmark /></Link>
        <nav aria-label={t("Landing page")}><a href="#practice">{t("How it works")}</a><a href="#languages">{t("Languages")}</a><a href="#atlas">{t("Explore Ethiopia")}</a><Link to="/download" onClick={appClick("header")}>{t("Get the app")}</Link></nav>
        <div className="editorial-header-actions">
          <LanguageSwitch />
          <button type="button" className="editorial-theme-toggle" onClick={toggleTheme} aria-label={t("Toggle light and dark appearance")} title={t("Switch light or dark appearance")}>
            <Moon className="editorial-light-icon" size={21} aria-hidden="true" /><Sun className="editorial-dark-icon" size={21} aria-hidden="true" />
          </button>
          <Link to={isSignedIn ? "/Home" : "/sign-in"} className="editorial-login">{isSignedIn ? t("Go to dashboard") : t("Log in")}</Link>
        </div>
      </header>

      <main id="landing-main">
        <section className="editorial-hero" aria-labelledby="hero-title">
          <div className="editorial-hero-copy">
            <h1 id="hero-title">{t("Ethiopia,")}<br />{t("word by word.")}</h1>
            <p>{t("Learn Ethiopia’s languages through short daily lessons, native recordings and words worth coming back to.")}</p>
            <div className="editorial-hero-actions">
              {platform === "android"
                ? <>
                    <Link className="editorial-primary" to="/download" onClick={appClick("hero")}>{t("Get the Android app")} <Download size={22} aria-hidden="true" /></Link>
                    <Link className="editorial-secondary" to={start}>{t("Learn in your browser")} <ArrowUpRight size={20} aria-hidden="true" /></Link>
                  </>
                : <>
                    <Link className="editorial-primary" to={start}>{t("Start your first lesson")} <ArrowUpRight size={23} aria-hidden="true" /></Link>
                    {platform !== "ios" && <Link className="editorial-secondary" to="/download" onClick={appClick("hero")}>{t("Get the Android app")} <Download size={20} aria-hidden="true" /></Link>}
                  </>}
            </div>
            <a className="editorial-hero-explore" href="#atlas">{t("Explore Ethiopia")} <ArrowDown size={20} aria-hidden="true" /></a>
          </div>
          <PortraitStage />
        </section>

        <LanguageAtlas />

        <LessonPreview />

        <LanguageDeck start={start} />

        <section className="editorial-close" aria-labelledby="close-heading">
          <div className="editorial-close-copy">
            <h2 id="close-heading">{t("A little closer")}<br />{t("to your roots.")}</h2>
            <p>{t("Start with a greeting. Make room for a daily connection.")}</p>
            <Link className="editorial-primary" to={start}>{t("Start learning free")} <ArrowUpRight size={23} aria-hidden="true" /></Link>
          </div>
        </section>
      </main>

      <div className="editorial-weave" aria-hidden="true"><svg width="100%" height="24"><defs><pattern id="fidel-tibeb" width="48" height="24" patternUnits="userSpaceOnUse"><path d="M0 12 12 0 24 12 12 24ZM24 12 36 0 48 12 36 24Z" fill="none" stroke="currentColor" strokeWidth="3"/><path d="m6 12 6-6 6 6-6 6Zm24 0 6-6 6 6-6 6Z" fill="currentColor"/></pattern></defs><rect width="100%" height="24" fill="url(#fidel-tibeb)"/></svg></div>
      <footer className="editorial-footer">
        <div className="editorial-footer-main"><Link to="/" aria-label={t("Fidel home")} className="editorial-wordmark"><FidelWordmark /></Link><p>{t("Ethiopian languages. Everyday connections.")}</p><nav className="editorial-footer-links" aria-label={t("Policies")}><Link to="/privacy">{t("Privacy")}</Link><Link to="/terms">{t("Terms")}</Link><Link to="/delete-account">{t("Delete account")}</Link><a href="#hero-title">{t("Back to the beginning")}</a></nav></div>
        <details className="editorial-credits">
          <summary>{t("Photography & map credits")}</summary>
          <ul>{photoCredits.map(credit => <li key={credit.url}><Rich text={msg("{title} by {author}. {license}. Cropped and adapted into stroke engravings with textile colour. Each adaptation retains its source licence.")} values={{ title: <a href={credit.url} target="_blank" rel="noreferrer">{credit.title}</a>, author: credit.author, license: <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a> }} /></li>)}</ul>
          <p><Rich text={msg("Administrative boundaries: OCHA/HDX, CC BY-IGO; simplified for display. {mirror}. Merriweather and Noto Serif Ethiopic: SIL Open Font License.")} values={{ mirror: <a href="https://github.com/HabtamuTesafaye/ethiopia-geo-boundaries" target="_blank" rel="noreferrer">{t("GeoJSON mirror")}</a> }} /></p>
          <p>{t("Regional language descriptions are illustrative. Courses and recorded word previews currently use Afaan Oromoo and Amharic.")}</p>
        </details>
      </footer>
    </div>
  );
}
