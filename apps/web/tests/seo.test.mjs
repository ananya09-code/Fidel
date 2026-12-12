import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { test } from "node:test";
import { canonicalRedirect, defaultSeoMeta, landingHead, sessionHintScript, SITE_URL } from "../src/lib/seo.ts";

const publicFile = name => new URL(`../public/${name}`, import.meta.url);

test("duplicate hosts redirect to fidelapp.et and keep the path", () => {
  assert.equal(canonicalRedirect("https://fidel.vercel.app/sign-in?redirect=%2FHome"), `${SITE_URL}/sign-in?redirect=%2FHome`);
  assert.equal(canonicalRedirect("https://www.fidelapp.et/"), `${SITE_URL}/`);
  assert.equal(canonicalRedirect("https://fidelapp.et/Home"), null);
  assert.equal(canonicalRedirect("https://fidel-git-feature-ananya.vercel.app/"), null, "preview deployments stay reachable");
  assert.equal(canonicalRedirect("not a url"), null);
});

test("app screens default to noindex and only the landing page opts in", () => {
  const robots = meta => meta.find(m => m.name === "robots")?.content;
  assert.match(robots(defaultSeoMeta), /noindex/);
  const head = landingHead();
  assert.match(robots(head.meta), /^index/);
  assert.deepEqual(head.links.find(l => l.rel === "canonical"), { rel: "canonical", href: `${SITE_URL}/` });
  const ld = head.meta.find(m => "script:ld+json" in m)["script:ld+json"];
  assert.deepEqual(ld["@graph"].map(n => n["@type"]), ["Organization", "WebSite"]);
});

test("crawler files and share image are published", () => {
  const robots = readFileSync(publicFile("robots.txt"), "utf8");
  assert.match(robots, /Sitemap: https:\/\/fidelapp\.et\/sitemap\.xml/);
  assert.doesNotMatch(robots, /Disallow: \/\s*$/m);
  assert.match(readFileSync(publicFile("sitemap.xml"), "utf8"), /<loc>https:\/\/fidelapp\.et\/<\/loc>/);
  for (const file of ["favicon.ico", "og-image.png"]) assert.ok(existsSync(publicFile(file)), file);
});

test("session hint only marks browsers with a signed-in Clerk cookie", () => {
  const run = cookie => {
    const documentElement = { dataset: {} };
    new Function("document", sessionHintScript)({ cookie, documentElement });
    return documentElement.dataset.fidelSession;
  };
  assert.equal(run("__client_uat=0"), undefined);
  assert.equal(run(""), undefined);
  assert.equal(run("theme=dark; __client_uat=1734000000"), "1");
  assert.equal(run("__client_uat_AbCd=1734000000"), "1");
});
