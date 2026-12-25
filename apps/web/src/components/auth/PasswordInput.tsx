
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n/translate";

interface PasswordInputProps {
  id: string;
  label?: string;
  placeholder?: string;
  autoComplete?: string;
}

export function PasswordInput({
  id,
  label = t("Password"),
  placeholder = t("Enter your password"),
  autoComplete = "current-password",
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm font-medium text-[var(--sea-ink)]/85">
        {label}
      </Label>

      <div className="relative">
        <Input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required
          className="h-12 rounded-xl border-[var(--line)]/90 bg-[var(--panel)]/70 pr-12 placeholder:text-[var(--sea-ink)]/55 focus-visible:border-teal-600 focus-visible:ring-teal-600/20"
        />

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={visible ? t("Hide password") : t("Show password")}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="absolute right-1 top-1/2 size-10 -translate-y-1/2 text-[var(--sea-ink)]/55 hover:text-[var(--sea-ink)]/85"
        >
          {visible ? (
            <EyeOff className="size-4" />
          ) : (
            <Eye className="size-4" />
          )}
        </Button>
      </div>
    </div>
  );
}
