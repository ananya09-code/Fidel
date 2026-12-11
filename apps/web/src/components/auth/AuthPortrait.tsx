import { useState } from "react";
import { ParticlePortrait } from "@/components/landing-ui/ParticlePortrait";
import { photoCredits, portraits } from "@/components/landing-ui/content";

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
        <div className="auth-gallery-dots" role="group" aria-label="Choose a portrait">
          {portraits.map((item, i) => (
            <button
              key={item.src}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show portrait ${i + 1}: ${item.word}, ${item.language}`}
              aria-pressed={i === index}
            />
          ))}
        </div>
      </div>
      <details className="auth-art-credit">
        <summary>About the portrait</summary>
        <p><a href={credit.url} target="_blank" rel="noreferrer">{credit.title}</a> by {credit.author} · <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a>. Engraved interpretation for Fidel.</p>
      </details>
      <div className="auth-mobile-credit"><a href={credit.url} target="_blank" rel="noreferrer" aria-label={`${credit.title} by ${credit.author}`}>{credit.author}</a> · <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a></div>
    </div>
  );
}
