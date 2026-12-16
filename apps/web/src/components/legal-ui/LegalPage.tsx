import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { FidelWordmark } from "@/components/landing-ui/FidelWordmark";
import { LEGAL_CONTACT_EMAIL } from "@/lib/legal";
import "@/components/landing-ui/landing.css";
import "./legal.css";

const pages = [
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
  { to: "/delete-account", label: "Delete account" },
] as const;

/** Shared frame for Fidel's public policy pages. Plain, readable, light and dark. */
export function LegalPage({ title, updated, current, label = "Last updated ", children }: {
  title: string;
  updated: string;
  current?: (typeof pages)[number]["to"];
  /** Words before `updated`, such as "Last updated ". */
  label?: string;
  children: ReactNode;
}) {
  return <div className="fidel-editorial legal-page">
    <header className="legal-header">
      <Link to="/" aria-label="Fidel home" className="editorial-wordmark"><FidelWordmark /></Link>
      <nav aria-label="Policies">
        {pages.map((page) => <Link key={page.to} to={page.to} aria-current={page.to === current ? "page" : undefined}>{page.label}</Link>)}
      </nav>
    </header>
    <main className="legal-main">
      <h1>{title}</h1>
      <p className="legal-updated">{label}{updated}</p>
      {children}
    </main>
    <footer className="legal-footer">
      <Link to="/">Fidel home</Link>
      <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>
    </footer>
  </div>;
}

export function Mail() {
  return <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>;
}
