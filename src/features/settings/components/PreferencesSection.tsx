"use client";

import { useEffect, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Globe, SlidersHorizontal } from "lucide-react";
import { trpc } from "@/infrastructure/trpc/client";
import { Switch } from "@/shared/components/ui/Switch";
import { Button } from "@/shared/components/ui/Button";
import { StateView } from "@/shared/components/feedback";
import { cn } from "@/shared/lib/utils";
import { SettingCard, SettingRow, SettingSelect } from "./primitives";

type PrefsPatch = Parameters<
  ReturnType<typeof trpc.user.updatePreferences.useMutation>["mutate"]
>[0];

/**
 * Language / region + general preferences (Wave 6.1).
 *
 * Owns the `user.getPreferences` query (loading / error / retry) and persists
 * every change through `user.updatePreferences` (optimistic + rollback). The
 * daily priority cap uses its dedicated `user.*DailyPriorityCap` endpoints.
 * Language also flips the `NEXT_LOCALE` cookie and reloads (existing i18n flow).
 */
export function PreferencesSection() {
  const t = useTranslations("settings");
  const tCap = useTranslations("priorityCap");
  const locale = useLocale();
  const utils = trpc.useUtils();
  const [isReloading, startReload] = useTransition();

  const {
    data: prefs,
    isLoading,
    isError,
    refetch,
  } = trpc.user.getPreferences.useQuery();

  const updatePrefs = trpc.user.updatePreferences.useMutation({
    onMutate: async (patch) => {
      await utils.user.getPreferences.cancel();
      const prev = utils.user.getPreferences.getData();
      utils.user.getPreferences.setData(undefined, (old) =>
        old ? { ...old, ...patch } : old
      );
      return { prev };
    },
    onError: (err, _patch, ctx) => {
      if (ctx?.prev) utils.user.getPreferences.setData(undefined, ctx.prev);
      toast.error(t("saveError"), { description: err.message });
    },
    onSettled: () => utils.user.getPreferences.invalidate(),
  });

  const save = (patch: PrefsPatch) => updatePrefs.mutate(patch);

  // Priority cap (dedicated endpoints).
  const capQuery = trpc.user.getDailyPriorityCap.useQuery();
  const updateCap = trpc.user.updateDailyPriorityCap.useMutation({
    onSuccess: () => {
      capQuery.refetch();
      toast.success(t("saved"));
    },
    onError: (err) =>
      toast.error(t("saveError"), { description: err.message }),
  });

  // Live date-format previews (dynamic — never a frozen sample date). Mounted
  // client-side to avoid a hydration mismatch on the current date.
  const [sampleDate, setSampleDate] = useState<Date | null>(null);
  useEffect(() => setSampleDate(new Date()), []);

  const changeLanguage = (next: string) => {
    if (next === locale) return;
    save({ language: next });
    startReload(() => {
      document.cookie = `NEXT_LOCALE=${next};path=/;max-age=31536000`;
      window.location.reload();
    });
  };

  if (isLoading) {
    return <StateView kind="loading" rows={4} />;
  }
  if (isError) {
    return (
      <StateView
        kind="error"
        error={{
          title: t("loadError"),
          description: t("loadErrorDescription"),
        }}
        onRetry={() => refetch()}
      />
    );
  }

  const pad = (n: number) => String(n).padStart(2, "0");
  const d = sampleDate;
  const sample = {
    slash: d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : "dd/MM/yyyy",
    iso: d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : "yyyy-MM-dd",
    long: d
      ? d.toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })
      : "MMM d yyyy",
  };

  const dateFormat = prefs?.dateFormat ?? "dd/MM/yyyy";
  const timeFormat = prefs?.timeFormat ?? "24h";
  const firstDay = String(prefs?.firstDayOfWeek ?? 1);
  const planningTime = prefs?.planningTime ?? "morning";
  const cap = capQuery.data?.dailyPriorityCap ?? 3;

  return (
    <>
      {/* Language & region */}
      <SettingCard title={t("region.title")} icon={Globe}>
        <div className="divide-y">
          <SettingRow
            label={t("region.languageLabel")}
            description={t("region.languageDescription")}
            htmlFor="pref-language"
          >
            <SettingSelect
              id="pref-language"
              value={locale}
              onChange={changeLanguage}
              disabled={isReloading}
            >
              <option value="fr">Français</option>
              <option value="en">English</option>
            </SettingSelect>
          </SettingRow>

          <SettingRow
            label={t("region.dateFormatLabel")}
            description={t("region.dateFormatDescription")}
            htmlFor="pref-dateformat"
          >
            <SettingSelect
              id="pref-dateformat"
              value={dateFormat}
              onChange={(v) => save({ dateFormat: v })}
              disabled={updatePrefs.isPending}
            >
              <option value="dd/MM/yyyy">{sample.slash}</option>
              <option value="yyyy-MM-dd">{sample.iso}</option>
              <option value="MMM d yyyy">{sample.long}</option>
            </SettingSelect>
          </SettingRow>

          <SettingRow
            label={t("region.timeFormatLabel")}
            description={t("region.timeFormatDescription")}
            htmlFor="pref-timeformat"
          >
            <SettingSelect
              id="pref-timeformat"
              value={timeFormat}
              onChange={(v) => save({ timeFormat: v })}
              disabled={updatePrefs.isPending}
            >
              <option value="24h">{t("region.time24")}</option>
              <option value="12h">{t("region.time12")}</option>
            </SettingSelect>
          </SettingRow>

          <SettingRow
            label={t("region.firstDayLabel")}
            htmlFor="pref-firstday"
          >
            <SettingSelect
              id="pref-firstday"
              value={firstDay}
              onChange={(v) => save({ firstDayOfWeek: Number(v) })}
              disabled={updatePrefs.isPending}
            >
              <option value="1">{t("region.monday")}</option>
              <option value="0">{t("region.sunday")}</option>
              <option value="6">{t("region.saturday")}</option>
            </SettingSelect>
          </SettingRow>
        </div>
      </SettingCard>

      {/* General preferences */}
      <SettingCard title={t("preferences.title")} icon={SlidersHorizontal}>
        <div className="divide-y">
          <SettingRow
            label={t("preferences.compactLabel")}
            description={t("preferences.compactDescription")}
          >
            <Switch
              checked={prefs?.compactMode ?? false}
              onCheckedChange={(v) => save({ compactMode: v })}
            />
          </SettingRow>

          <SettingRow
            label={t("preferences.weekNumbersLabel")}
            description={t("preferences.weekNumbersDescription")}
          >
            <Switch
              checked={prefs?.showWeekNumbers ?? false}
              onCheckedChange={(v) => save({ showWeekNumbers: v })}
            />
          </SettingRow>

          <SettingRow
            label={t("preferences.planningTimeLabel")}
            description={t("preferences.planningTimeDescription")}
          >
            <div className="flex items-center gap-1 rounded-lg border bg-background p-1">
              {(["morning", "evening"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => save({ planningTime: v })}
                  aria-pressed={planningTime === v}
                  className={cn(
                    "h-8 rounded-md px-3 text-xs font-medium transition-colors",
                    planningTime === v
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  {t(`preferences.${v}`)}
                </button>
              ))}
            </div>
          </SettingRow>

          <SettingRow
            label={t("preferences.workingHoursLabel")}
            description={t("preferences.workingHoursDescription")}
          >
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={prefs?.workingHoursStart ?? "09:00"}
                onChange={(e) => save({ workingHoursStart: e.target.value })}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                aria-label={t("preferences.workingHoursLabel")}
              />
              <span className="text-xs text-muted-foreground">
                {t("preferences.to")}
              </span>
              <input
                type="time"
                value={prefs?.workingHoursEnd ?? "17:00"}
                onChange={(e) => save({ workingHoursEnd: e.target.value })}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                aria-label={t("preferences.workingHoursLabel")}
              />
            </div>
          </SettingRow>

          <SettingRow
            label={tCap("settingsTitle")}
            description={tCap("settingsDescription")}
          >
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <Button
                  key={n}
                  size="sm"
                  variant={cap === n ? "default" : "outline"}
                  onClick={() => updateCap.mutate({ dailyPriorityCap: n })}
                  disabled={updateCap.isPending}
                >
                  {n}
                </Button>
              ))}
            </div>
          </SettingRow>
        </div>
      </SettingCard>
    </>
  );
}
