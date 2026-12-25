import { useState } from "react";
import { ParticlePortrait } from "@/components/landing-ui/ParticlePortrait";
import { photoCredits, portraits } from "@/components/landing-ui/content";
import { msg, t } from "@/i18n/translate";
import { Rich } from "@/i18n/parts";

export function AuthPortrait({ initialIndex }: { initialIndex: number }) {
  const [index, setIndex] = useState(initialIndex);
  const portrait = portraits[index];
  const credit = photoCredits[index];
  return (
    <div className="auth-gallery">
      <div className="auth-portrait-image"><ParticlePortrait index={index} /></div>
      <div className="auth-gallery-bottom">
        <div className="auth-greeting" aria-live="polite" aria-atomic="true">
          <p lang={portrait.lang}>{portrait.word}</p>
          <span>{portrait.pronunciation} · {portrait.meaning}</span>
          <span>{portrait.language}</span>
        </div>
        <div className="auth-gallery-dots" role="group" aria-label={t("Choose a portrait")}>
          {portraits.map((item, i) => (
            <button
              key={item.src}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t("Show portrait {value}: {word}, {language}", { value: i + 1, word: item.word, language: t(item.language) })}
              aria-pressed={i === index}
            />
          ))}
        </div>
      </div>
      <details className="auth-art-credit">
        <summary>{t("About the portrait")}</summary>
        <p><Rich text={msg("{title} by {author} · {license}. Engraved interpretation for Fidel.")} values={{ title: <a href={credit.url} target="_blank" rel="noreferrer">{credit.title}</a>, author: credit.author, license: <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a> }} /></p>
      </details>
      <div className="auth-mobile-credit"><a href={credit.url} target="_blank" rel="noreferrer" aria-label={t("{title} by {author}", { title: credit.title, author: credit.author })}>{credit.author}</a> · <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a></div>
    </div>
  );
}
