"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Sun,
  Moon,
  Plus,
  Calendar as CalendarIcon,
  AlertTriangle,
  Loader2,
  Globe,
  Briefcase,
  Target,
  Clock,
  Bell,
  Megaphone,
} from "lucide-react";
import { Button } from "@/shared/components/ui/Button";
import { Switch } from "@/shared/components/ui/Switch";
import { cn } from "@/shared/lib/utils";
import { trpc } from "@/infrastructure/trpc/client";
import { StateView } from "@/shared/components/feedback";

const STEP_IDS = [
  "language",
  "role",
  "goals",
  "planning",
  "calendars",
  "recurring",
  "notifications",
  "referral",
  "summary",
] as const;
type StepId = (typeof STEP_IDS)[number];

const ROLES = ["freelancer", "manager", "student", "entrepreneur", "employee", "other"];
const GOALS = ["focus", "balance", "habits", "deadlines", "planning", "learning"];
const REFERRALS = ["search", "friend", "social", "blog", "store", "other"];
const RECURRING_PRESETS: { id: string; emoji: string; duration: number }[] = [
  { id: "meditate", emoji: "🧘", duration: 15 },
  { id: "emails", emoji: "📧", duration: 30 },
  { id: "lunch", emoji: "🍽️", duration: 60 },
  { id: "exercise", emoji: "🏃", duration: 45 },
  { id: "planningTask", emoji: "📋", duration: 15 },
  { id: "review", emoji: "📝", duration: 15 },
];

interface RecurringItem {
  id: string;
  title: string;
  emoji: string;
  duration: number;
  selected: boolean;
}

interface OnboardingState {
  language: string;
  role: string | null;
  goals: string[];
  planningTime: "morning" | "evening";
  workingHoursStart: string;
  workingHoursEnd: string;
  selectedCalendarIds: string[];
  connectedProviders: string[];
  recurring: RecurringItem[];
  emailReminders: boolean;
  referralSource: string | null;
}

export default function OnboardingPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("onboarding");

  const [stepIndex, setStepIndex] = useState(0);
  const step: StepId = STEP_IDS[stepIndex];
  const [saveError, setSaveError] = useState(false);
  const [showRoleHint, setShowRoleHint] = useState(false);

  const [data, setData] = useState<OnboardingState>(() => ({
    language: locale,
    role: null,
    goals: [],
    planningTime: "morning",
    workingHoursStart: "09:00",
    workingHoursEnd: "17:00",
    selectedCalendarIds: [],
    connectedProviders: [],
    recurring: [],
    emailReminders: true,
    referralSource: null,
  }));

  // Seed recurring presets once (labels come from i18n, resolved at render).
  useEffect(() => {
    setData((prev) =>
      prev.recurring.length
        ? prev
        : {
            ...prev,
            recurring: RECURRING_PRESETS.map((p) => ({
              id: p.id,
              title: t(`recurring.${p.id}`),
              emoji: p.emoji,
              duration: p.duration,
              selected: false,
            })),
          }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real connected calendars.
  const accountsQuery = trpc.sync.listAccounts.useQuery();
  const calendars = useMemo(
    () =>
      (accountsQuery.data ?? []).flatMap((acc) =>
        (acc.calendars ?? []).map((c) => ({
          id: c.id,
          name: c.name,
          color: c.color,
          email: acc.email,
        }))
      ),
    [accountsQuery.data]
  );
  const calInit = useRef(false);
  useEffect(() => {
    if (accountsQuery.data && !calInit.current) {
      calInit.current = true;
      setData((prev) => ({
        ...prev,
        selectedCalendarIds: calendars.map((c) => c.id),
        connectedProviders: Array.from(
          new Set((accountsQuery.data ?? []).map((a) => a.provider.toLowerCase()))
        ),
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountsQuery.data]);

  const completeMutation = trpc.user.completeOnboarding.useMutation();
  const notifMutation = trpc.notification.updatePreferences.useMutation();
  const saving = completeMutation.isPending;

  const handleComplete = async () => {
    setSaveError(false);
    try {
      await completeMutation.mutateAsync({
        language: data.language,
        role: data.role ?? undefined,
        referralSource: data.referralSource ?? undefined,
        goals: data.goals,
        selectedCalendars: data.selectedCalendarIds,
        connectedCalendars: data.connectedProviders,
        recurringTasks: data.recurring
          .filter((r) => r.selected)
          .map(({ id, title, emoji, duration }) => ({ id, title, emoji, duration })),
        planningTime: data.planningTime,
        workingHoursStart: data.workingHoursStart,
        workingHoursEnd: data.workingHoursEnd,
      });
      // Best-effort: email reminders live on NotificationPreference.
      try {
        await notifMutation.mutateAsync({ enableEmail: data.emailReminders });
      } catch {
        /* onboarding still completed; email pref is secondary */
      }
      document.cookie = `NEXT_LOCALE=${data.language};path=/;max-age=31536000`;
      toast.success(t("done"));
      router.push("/home");
    } catch {
      setSaveError(true);
      toast.error(t("saveError"));
    }
  };

  const goNext = () => {
    if (step === "role" && !data.role) {
      setShowRoleHint(true);
      return;
    }
    setShowRoleHint(false);
    if (stepIndex < STEP_IDS.length - 1) setStepIndex((i) => i + 1);
  };
  const goPrev = () => setStepIndex((i) => Math.max(0, i - 1));

  const toggleArray = (key: "goals", value: string) =>
    setData((prev) => ({
      ...prev,
      [key]: prev[key].includes(value)
        ? prev[key].filter((v) => v !== value)
        : [...prev[key], value],
    }));

  const progress = ((stepIndex + 1) / STEP_IDS.length) * 100;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Header */}
      <header className="flex items-center justify-between p-4 md:p-6">
        <div className="flex items-center gap-2">
          <Image
            src="/logo.png"
            alt="DPM Calendar"
            width={48}
            height={48}
            className="h-10 w-10 sm:h-12 sm:w-12"
          />
          <span className="text-lg font-bold sm:text-xl">DPM Calendar</span>
        </div>
        <button
          onClick={handleComplete}
          disabled={saving}
          className="text-sm text-muted-foreground hover:text-foreground disabled:opacity-50"
        >
          {t("skip")}
        </button>
      </header>

      {/* Progress */}
      <div className="px-4 md:px-6">
        <div className="mx-auto max-w-2xl">
          <div className="mb-1 flex justify-between text-xs text-muted-foreground">
            <span>{t("stepOf", { current: stepIndex + 1, total: STEP_IDS.length })}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="flex flex-1 flex-col items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-2xl">
          <StepContent
            step={step}
            data={data}
            setData={setData}
            t={t}
            calendars={calendars}
            accountsQuery={accountsQuery}
            toggleArray={toggleArray}
          />

          {showRoleHint && step === "role" && (
            <p className="mt-4 text-center text-sm text-destructive">{t("required")}</p>
          )}

          {saveError && step === "summary" && (
            <div
              role="alert"
              className="mt-6 flex items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm"
            >
              <span className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-4 w-4" />
                {t("saveError")}
              </span>
              <Button size="sm" variant="outline" onClick={handleComplete} disabled={saving}>
                {t("retry")}
              </Button>
            </div>
          )}
        </div>
      </main>

      {/* Footer nav */}
      <footer className="sticky bottom-0 border-t bg-background p-4 md:p-6">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
          <Button variant="ghost" onClick={goPrev} disabled={stepIndex === 0 || saving}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t("back")}
          </Button>

          {step === "summary" ? (
            <Button onClick={handleComplete} disabled={saving} className="gap-2">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("saving")}
                </>
              ) : (
                <>
                  {t("finish")}
                  <Check className="h-4 w-4" />
                </>
              )}
            </Button>
          ) : (
            <Button onClick={goNext} className="gap-2">
              {t("next")}
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </footer>

      <div className="p-4 text-center">
        <p className="text-sm text-muted-foreground">
          {t("signOutPrompt")}{" "}
          <a href="/api/auth/signout" className="text-primary hover:underline">
            {t("signOut")}
          </a>
        </p>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */

type TFn = ReturnType<typeof useTranslations>;

function OptionCard({
  active,
  onClick,
  icon,
  emoji,
  label,
  description,
  multi,
}: {
  active: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
  emoji?: string;
  label: string;
  description?: string;
  multi?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-all",
        active ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground/40"
      )}
    >
      {emoji ? <span className="text-2xl">{emoji}</span> : null}
      {icon ? (
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>
        ) : null}
      </span>
      <span
        className={cn(
          "flex h-5 w-5 flex-shrink-0 items-center justify-center border-2 transition-all",
          multi ? "rounded" : "rounded-full",
          active ? "border-primary bg-primary" : "border-muted-foreground/30"
        )}
      >
        {active && <Check className="h-3 w-3 text-primary-foreground" />}
      </span>
    </button>
  );
}

function StepHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-6 space-y-2 text-center">
      <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
      <p className="text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function StepContent({
  step,
  data,
  setData,
  t,
  calendars,
  accountsQuery,
  toggleArray,
}: {
  step: StepId;
  data: OnboardingState;
  setData: React.Dispatch<React.SetStateAction<OnboardingState>>;
  t: TFn;
  calendars: { id: string; name: string; color: string | null; email: string }[];
  accountsQuery: ReturnType<typeof trpc.sync.listAccounts.useQuery>;
  toggleArray: (key: "goals", value: string) => void;
}) {
  const [customOpen, setCustomOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [customMin, setCustomMin] = useState("30");

  switch (step) {
    case "language":
      return (
        <div className="space-y-6">
          <StepHeader title={t("language.title")} subtitle={t("language.subtitle")} />
          <div className="mx-auto grid max-w-md gap-3">
            {(["fr", "en"] as const).map((lng) => (
              <OptionCard
                key={lng}
                active={data.language === lng}
                onClick={() => setData((p) => ({ ...p, language: lng }))}
                icon={<Globe className="h-4 w-4" />}
                label={t(`language.${lng}`)}
              />
            ))}
          </div>
        </div>
      );

    case "role":
      return (
        <div className="space-y-6">
          <StepHeader title={t("role.title")} subtitle={t("role.subtitle")} />
          <div className="mx-auto grid max-w-lg grid-cols-1 gap-3 sm:grid-cols-2">
            {ROLES.map((r) => (
              <OptionCard
                key={r}
                active={data.role === r}
                onClick={() => setData((p) => ({ ...p, role: r }))}
                icon={<Briefcase className="h-4 w-4" />}
                label={t(`role.${r}`)}
              />
            ))}
          </div>
        </div>
      );

    case "goals":
      return (
        <div className="space-y-6">
          <StepHeader title={t("goals.title")} subtitle={t("goals.subtitle")} />
          <div className="mx-auto grid max-w-lg grid-cols-1 gap-3 sm:grid-cols-2">
            {GOALS.map((g) => (
              <OptionCard
                key={g}
                multi
                active={data.goals.includes(g)}
                onClick={() => toggleArray("goals", g)}
                icon={<Target className="h-4 w-4" />}
                label={t(`goals.${g}`)}
              />
            ))}
          </div>
        </div>
      );

    case "planning":
      return (
        <div className="space-y-6">
          <StepHeader title={t("planning.title")} subtitle={t("planning.subtitle")} />
          <div className="mx-auto max-w-md space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-medium">{t("planning.whenTitle")}</p>
              <OptionCard
                active={data.planningTime === "morning"}
                onClick={() => setData((p) => ({ ...p, planningTime: "morning" }))}
                icon={<Sun className="h-4 w-4 text-yellow-500" />}
                label={t("planning.morning")}
              />
              <OptionCard
                active={data.planningTime === "evening"}
                onClick={() => setData((p) => ({ ...p, planningTime: "evening" }))}
                icon={<Moon className="h-4 w-4 text-violet-500" />}
                label={t("planning.evening")}
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">{t("planning.hoursTitle")}</p>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={data.workingHoursStart}
                  onChange={(e) => setData((p) => ({ ...p, workingHoursStart: e.target.value }))}
                  className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                  aria-label={t("planning.hoursTitle")}
                />
                <span className="text-sm text-muted-foreground">{t("planning.to")}</span>
                <input
                  type="time"
                  value={data.workingHoursEnd}
                  onChange={(e) => setData((p) => ({ ...p, workingHoursEnd: e.target.value }))}
                  className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                  aria-label={t("planning.hoursTitle")}
                />
              </div>
            </div>
          </div>
        </div>
      );

    case "calendars":
      return (
        <div className="space-y-6">
          <StepHeader title={t("calendars.title")} subtitle={t("calendars.subtitle")} />
          <div className="mx-auto max-w-md">
            {accountsQuery.isLoading ? (
              <StateView kind="loading" rows={3} />
            ) : accountsQuery.isError ? (
              <StateView
                kind="error"
                error={{ title: t("calendars.loadError") }}
                onRetry={() => accountsQuery.refetch()}
              />
            ) : calendars.length === 0 ? (
              <div className="rounded-xl border border-dashed p-8 text-center">
                <CalendarIcon className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
                <p className="text-sm font-medium">{t("calendars.empty")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("calendars.emptyHint")}</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-end gap-2 text-sm">
                  <button
                    className="text-primary hover:underline"
                    onClick={() =>
                      setData((p) => ({ ...p, selectedCalendarIds: calendars.map((c) => c.id) }))
                    }
                  >
                    {t("calendars.selectAll")}
                  </button>
                  <span className="text-muted-foreground">|</span>
                  <button
                    className="text-primary hover:underline"
                    onClick={() => setData((p) => ({ ...p, selectedCalendarIds: [] }))}
                  >
                    {t("calendars.deselectAll")}
                  </button>
                </div>
                {calendars.map((c) => {
                  const active = data.selectedCalendarIds.includes(c.id);
                  return (
                    <OptionCard
                      key={c.id}
                      multi
                      active={active}
                      onClick={() =>
                        setData((p) => ({
                          ...p,
                          selectedCalendarIds: active
                            ? p.selectedCalendarIds.filter((id) => id !== c.id)
                            : [...p.selectedCalendarIds, c.id],
                        }))
                      }
                      icon={
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: c.color ?? "#888" }}
                        />
                      }
                      label={c.name}
                      description={c.email}
                    />
                  );
                })}
                <p className="text-center text-xs text-muted-foreground">{t("calendars.note")}</p>
              </div>
            )}
          </div>
        </div>
      );

    case "recurring":
      return (
        <div className="space-y-6">
          <StepHeader title={t("recurring.title")} subtitle={t("recurring.subtitle")} />
          <div className="mx-auto max-w-lg space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {data.recurring.map((task) => (
                <OptionCard
                  key={task.id}
                  multi
                  active={task.selected}
                  onClick={() =>
                    setData((p) => ({
                      ...p,
                      recurring: p.recurring.map((r) =>
                        r.id === task.id ? { ...r, selected: !r.selected } : r
                      ),
                    }))
                  }
                  emoji={task.emoji}
                  label={task.title}
                  description={t("recurring.minutes", { min: task.duration })}
                />
              ))}
            </div>

            {customOpen ? (
              <div className="space-y-2 rounded-xl border p-4">
                <input
                  autoFocus
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={t("recurring.customTitle")}
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={5}
                    value={customMin}
                    onChange={(e) => setCustomMin(e.target.value)}
                    placeholder={t("recurring.customDuration")}
                    className="h-10 w-28 rounded-lg border border-input bg-background px-3 text-sm"
                  />
                  <Button
                    size="sm"
                    disabled={!customTitle.trim()}
                    onClick={() => {
                      const duration = Math.max(5, parseInt(customMin, 10) || 30);
                      setData((p) => ({
                        ...p,
                        recurring: [
                          ...p.recurring,
                          {
                            id: `custom-${p.recurring.length}-${customTitle.trim()}`,
                            title: customTitle.trim(),
                            emoji: "📝",
                            duration,
                            selected: true,
                          },
                        ],
                      }));
                      setCustomTitle("");
                      setCustomMin("30");
                      setCustomOpen(false);
                    }}
                  >
                    {t("recurring.add")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setCustomOpen(false)}>
                    {t("recurring.cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setCustomOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/50 p-4 text-primary transition-colors hover:bg-primary/5"
              >
                <Plus className="h-5 w-5" />
                <span className="font-medium">{t("recurring.addCustom")}</span>
              </button>
            )}
          </div>
        </div>
      );

    case "notifications":
      return (
        <div className="space-y-6">
          <StepHeader title={t("notifications.title")} subtitle={t("notifications.subtitle")} />
          <div className="mx-auto max-w-md">
            <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Bell className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-medium">{t("notifications.emailLabel")}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t("notifications.emailDesc")}
                  </p>
                </div>
              </div>
              <Switch
                checked={data.emailReminders}
                onCheckedChange={(v) => setData((p) => ({ ...p, emailReminders: v }))}
              />
            </div>
          </div>
        </div>
      );

    case "referral":
      return (
        <div className="space-y-6">
          <StepHeader title={t("referral.title")} subtitle={t("referral.subtitle")} />
          <div className="mx-auto grid max-w-lg grid-cols-1 gap-3 sm:grid-cols-2">
            {REFERRALS.map((r) => (
              <OptionCard
                key={r}
                active={data.referralSource === r}
                onClick={() =>
                  setData((p) => ({
                    ...p,
                    referralSource: p.referralSource === r ? null : r,
                  }))
                }
                icon={<Megaphone className="h-4 w-4" />}
                label={t(`referral.${r}`)}
              />
            ))}
          </div>
        </div>
      );

    case "summary":
      return (
        <div className="space-y-6">
          <StepHeader title={t("summary.title")} subtitle={t("summary.subtitle")} />
          <dl className="mx-auto max-w-lg divide-y rounded-xl border bg-card">
            <SummaryRow icon={<Globe className="h-4 w-4" />} label={t("summary.language")} value={t(`language.${data.language}`)} />
            <SummaryRow icon={<Briefcase className="h-4 w-4" />} label={t("summary.role")} value={data.role ? t(`role.${data.role}`) : t("summary.none")} />
            <SummaryRow icon={<Target className="h-4 w-4" />} label={t("summary.goals")} value={data.goals.length ? data.goals.map((g) => t(`goals.${g}`)).join(", ") : t("summary.none")} />
            <SummaryRow icon={<Clock className="h-4 w-4" />} label={t("summary.planning")} value={t(`planning.${data.planningTime}`)} />
            <SummaryRow icon={<Clock className="h-4 w-4" />} label={t("summary.workHours")} value={`${data.workingHoursStart} ${t("planning.to")} ${data.workingHoursEnd}`} />
            <SummaryRow icon={<CalendarIcon className="h-4 w-4" />} label={t("summary.calendars")} value={data.selectedCalendarIds.length ? t("summary.count", { count: data.selectedCalendarIds.length }) : t("summary.none")} />
            <SummaryRow icon={<Check className="h-4 w-4" />} label={t("summary.recurring")} value={(() => { const n = data.recurring.filter((r) => r.selected).length; return n ? t("summary.count", { count: n }) : t("summary.none"); })()} />
            <SummaryRow icon={<Bell className="h-4 w-4" />} label={t("summary.notifications")} value={data.emailReminders ? t("summary.emailOn") : t("summary.emailOff")} />
            <SummaryRow icon={<Megaphone className="h-4 w-4" />} label={t("summary.referral")} value={data.referralSource ? t(`referral.${data.referralSource}`) : t("summary.none")} />
          </dl>
        </div>
      );
  }
}

function SummaryRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        {icon}
      </span>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="ml-auto max-w-[55%] truncate text-right text-sm font-medium">{value}</dd>
    </div>
  );
}
