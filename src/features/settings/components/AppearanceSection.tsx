"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { Palette, Sun, Moon, Laptop } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { trpc } from "@/infrastructure/trpc/client";
import { SettingCard, SettingRow } from "./primitives";
import { AccentPicker } from "./AccentPicker";

const THEME_OPTIONS = [
  { value: "light", icon: Sun, key: "light" as const },
  { value: "dark", icon: Moon, key: "dark" as const },
  { value: "system", icon: Laptop, key: "system" as const },
];

/**
 * Appearance settings (Wave 6.1): theme + accent.
 *
 * Theme is applied instantly via next-themes AND persisted to
 * `UserPreferences.theme` (real, best-effort). Accent is handled by the Wave 0
 * accent system (`AccentPicker` → `useAccent` → `user.updatePreferences`).
 */
export function AppearanceSection() {
  const t = useTranslations("settings.appearance");
  const tTheme = useTranslations("theme");
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const updatePrefs = trpc.user.updatePreferences.useMutation();

  useEffect(() => setMounted(true), []);

  const handleTheme = (value: string) => {
    setTheme(value);
    updatePrefs.mutate({ theme: value });
  };

  const current = mounted ? theme ?? "system" : undefined;

  return (
    <SettingCard title={t("title")} icon={Palette}>
      <div className="divide-y">
        <SettingRow label={t("themeLabel")} description={t("themeDescription")}>
          <div
            role="group"
            aria-label={t("themeLabel")}
            className="flex items-center gap-1 rounded-lg border bg-background p-1"
          >
            {THEME_OPTIONS.map((o) => {
              const Icon = o.icon;
              const on = current === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => handleTheme(o.value)}
                  aria-pressed={on}
                  className={cn(
                    "flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors",
                    on
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tTheme(o.key)}
                </button>
              );
            })}
          </div>
        </SettingRow>

        <SettingRow
          label={t("accentLabel")}
          description={t("accentDescription")}
          className="flex-col items-start gap-3 sm:flex-row sm:items-center"
        >
          <AccentPicker customLabel={t("custom")} />
        </SettingRow>
      </div>
    </SettingCard>
  );
}
