import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import * as labels from "../src/i18n/labels.ts";
import * as translate from "../src/i18n/translate.ts";

/** The real translation modules by import name, for tests that compile one component at a time. */
export const i18nModules = {
  "@/i18n/translate": translate,
  "@/i18n/labels": labels,
  "@/i18n/parts": {},
  "@/i18n/app-language": { chooseAppLanguage() {}, adoptAccountLanguage() {} },
  "@/components/language/LanguageSwitch": { LanguageSwitch: () => null },
};

const code = ts.transpileModule(readFileSync(new URL("../src/i18n/parts.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const nativeRequire = createRequire(import.meta.url);
new Function("require", "exports", code)(
  (name) => name === "./labels" ? labels : name === "./translate" ? translate : nativeRequire(name), i18nModules["@/i18n/parts"],
);
