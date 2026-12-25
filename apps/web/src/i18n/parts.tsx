import { Children, Fragment, type ReactNode } from "react";
import { amharicLeads } from "./labels";
import { t } from "./translate";

/** Translated text with links or styled text in place of its `{name}` placeholders. */
export function Rich({ text, values }: { text: string; values: Record<string, ReactNode> }) {
  return <>{t(text).split(/(\{\w+\})/).map((part, index) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];
    return <Fragment key={index}>{name && name in values ? values[name] : part}</Fragment>;
  })}</>;
}

/** A word's English and Amharic meanings, given in that order. Amharic moves first on the Amharic website when it exists. */
export function MeaningOrder({ amharic, children }: { amharic: string | null | undefined; children: [ReactNode, ReactNode] }) {
  const items = Children.toArray(children);
  return <>{amharicLeads(amharic) ? items.reverse() : items}</>;
}
