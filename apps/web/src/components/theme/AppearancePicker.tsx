import { Laptop, Moon, Sun } from "lucide-react";
import type { Appearance } from "@/lib/theme";
import { msg, t } from "@/i18n/translate";

export function AppearancePicker({ value, onChange }: { value: Appearance; onChange: (value: Appearance) => void }) {
  return <fieldset className="app-appearance"><legend className="sr-only">{t("Appearance")}</legend><div>
    {([{ value: "light", label: msg("Light"), icon: Sun }, { value: "dark", label: msg("Dark"), icon: Moon }, { value: "system", label: msg("System"), icon: Laptop }] as const).map(({ value: option, label, icon: Icon }) => <label key={option}><input type="radio" name="appearance" value={option} checked={value === option} onChange={() => onChange(option)} /><span><Icon size={17} aria-hidden="true" />{t(label)}</span></label>)}
  </div></fieldset>;
}
