"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import {
  CreditCard,
  Check,
  AlertTriangle,
  Sparkles,
  Settings2,
  Clock,
  Gauge,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/infrastructure/trpc/client";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/components/ui/Button";
import { StateView } from "@/shared/components/feedback";
import { SettingCard } from "@/features/settings/components/primitives";

type Plan = "FREE" | "PRO" | "TEAM";

const REQUIRED_ENV_VARS = [
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRICE_PRO",
  "STRIPE_PRICE_TEAM",
];

const PLAN_RANK: Record<Plan, number> = { FREE: 0, PRO: 1, TEAM: 2 };

const STATUS_KEY: Record<string, string> = {
  ACTIVE: "statusActive",
  TRIALING: "statusTrialing",
  PAST_DUE: "statusPastDue",
  CANCELED: "statusCanceled",
  INCOMPLETE: "statusIncomplete",
};

// The usage metrics we surface, in display order. Keys map to `billing.getUsage`
// fields and `billing.usage_*` i18n labels.
const USAGE_KEYS = [
  "tasks",
  "calendars",
  "events",
  "spaces",
  "integrations",
  "automations",
  "syncAccounts",
  "suggestions",
] as const;

export default function BillingPage() {
  const t = useTranslations("billing");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const [redirecting, setRedirecting] = useState<Plan | "portal" | null>(null);

  const statusQuery = trpc.billing.getStatus.useQuery();
  const plansQuery = trpc.billing.getPlans.useQuery();
  const usageQuery = trpc.billing.getUsage.useQuery();

  useEffect(() => {
    if (searchParams.get("success") === "1") {
      toast.success(t("subscriptionActivated"), {
        description: t("subscriptionActivatedDesc"),
      });
      window.history.replaceState({}, "", "/billing");
    }
    if (searchParams.get("canceled") === "1") {
      toast.info(t("paymentCanceled"), {
        description: t("paymentCanceledDesc"),
      });
      window.history.replaceState({}, "", "/billing");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const formatPrice = (price: number): string =>
    price === 0 ? t("free") : t("perMonth", { price });
  const formatDate = (d: Date | string) =>
    new Date(d).toLocaleDateString(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

  const handleCheckout = async (plan: Plan) => {
    setRedirecting(plan);
    try {
      const r = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const d = await r.json();
      if (d.url) {
        window.location.href = d.url;
      } else {
        toast.error(t("checkoutError"), { description: d.error ?? t("retryLater") });
        setRedirecting(null);
      }
    } catch {
      toast.error(t("networkError"), { description: t("networkErrorDesc") });
      setRedirecting(null);
    }
  };

  const handlePortal = async () => {
    setRedirecting("portal");
    try {
      const r = await fetch("/api/billing/portal", { method: "POST" });
      const d = await r.json();
      if (d.url) {
        window.location.href = d.url;
      } else {
        toast.error(t("portalError"), { description: d.error ?? t("retryLater") });
        setRedirecting(null);
      }
    } catch {
      toast.error(t("networkError"), { description: t("networkErrorDesc") });
      setRedirecting(null);
    }
  };

  const isLoading =
    statusQuery.isLoading || plansQuery.isLoading || usageQuery.isLoading;
  const isError =
    statusQuery.isError || plansQuery.isError || usageQuery.isError;

  const configured = statusQuery.data?.configured ?? false;
  const currentPlan: Plan = statusQuery.data?.plan ?? "FREE";
  const subscription = statusQuery.data?.subscription ?? null;
  const plans = plansQuery.data?.plans ?? [];
  const usage = usageQuery.data;

  const currentPlanMeta = plans.find((p) => p.plan === currentPlan);
  const nextPlan = plans
    .filter((p) => PLAN_RANK[p.plan as Plan] > PLAN_RANK[currentPlan])
    .sort((a, b) => PLAN_RANK[a.plan as Plan] - PLAN_RANK[b.plan as Plan])[0];

  const statusLabel = (status: string) =>
    STATUS_KEY[status] ? t(STATUS_KEY[status]) : status;

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b bg-card px-4 py-3">
        <CreditCard className="h-5 w-5 text-muted-foreground" />
        <div>
          <h1 className="text-lg font-semibold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
      </header>

      <div className="flex-1 overflow-auto p-4 md:p-6">
        <div className="mx-auto max-w-4xl space-y-6">
          {isLoading ? (
            <StateView kind="loading" rows={4} />
          ) : isError ? (
            <StateView
              kind="error"
              error={{ title: t("loadError"), description: t("loadErrorDesc") }}
              onRetry={() => {
                statusQuery.refetch();
                plansQuery.refetch();
                usageQuery.refetch();
              }}
            />
          ) : (
            <>
              {/* Not configured (real: Stripe env not set) */}
              {!configured && (
                <div className="rounded-xl border border-amber-500/50 bg-amber-500/5">
                  <div className="flex items-center gap-3 border-b border-amber-500/30 px-4 py-3">
                    <AlertTriangle className="h-5 w-5 text-amber-600" />
                    <h2 className="font-medium text-amber-700 dark:text-amber-400">
                      {t("notConfiguredTitle")}
                    </h2>
                  </div>
                  <div className="space-y-3 p-4 text-sm">
                    <p className="text-muted-foreground">
                      {t.rich("notConfiguredIntro", {
                        strong: (chunks) => <strong>{chunks}</strong>,
                      })}
                    </p>
                    <p className="text-muted-foreground">{t("notConfiguredEnv")}</p>
                    <ul className="ml-2 list-inside list-disc space-y-1 text-muted-foreground">
                      {REQUIRED_ENV_VARS.map((v) => (
                        <li key={v}>
                          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
                            {v}
                          </code>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Current plan hero */}
              <div className="rounded-xl border border-primary/25 bg-gradient-to-br from-primary/[0.08] to-transparent p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold">
                          {currentPlanMeta?.name ?? currentPlan}
                        </span>
                        {subscription && (
                          <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-600">
                            {statusLabel(subscription.status)}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {subscription?.currentPeriodEnd
                          ? subscription.cancelAtPeriodEnd
                            ? t("cancelsOn", {
                                date: formatDate(subscription.currentPeriodEnd),
                              })
                            : t("renews", {
                                date: formatDate(subscription.currentPeriodEnd),
                              })
                          : formatPrice(currentPlanMeta?.price ?? 0)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {configured && subscription && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handlePortal}
                        disabled={redirecting === "portal"}
                        className="gap-2"
                      >
                        <Settings2 className="h-4 w-4" />
                        {redirecting === "portal"
                          ? t("openingPortal")
                          : t("managePlan")}
                      </Button>
                    )}
                    {configured && nextPlan && (
                      <Button
                        size="sm"
                        onClick={() => handleCheckout(nextPlan.plan as Plan)}
                        disabled={redirecting === nextPlan.plan}
                        className="gap-2"
                      >
                        <Sparkles className="h-4 w-4" />
                        {redirecting === nextPlan.plan
                          ? t("redirecting")
                          : t("upgrade")}
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Trial banner (real: TRIALING subscription) */}
              {subscription?.status === "TRIALING" &&
                subscription.currentPeriodEnd && (
                  <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
                    <Clock className="h-4 w-4 flex-shrink-0 text-amber-600" />
                    <div className="text-sm text-muted-foreground">
                      <span className="font-semibold text-amber-700 dark:text-amber-400">
                        {t("trialTitle")}
                      </span>{" "}
                      {t("trialBody", {
                        date: formatDate(subscription.currentPeriodEnd),
                      })}
                    </div>
                  </div>
                )}

              {/* Usage (real counts) */}
              <SettingCard title={t("usageTitle")} icon={Gauge}>
                <p className="mb-3 text-sm text-muted-foreground">
                  {t("usageSubtitle")}
                </p>
                {usage ? (
                  <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
                    {USAGE_KEYS.map((k) => (
                      <div key={k}>
                        <p className="text-2xl font-bold tabular-nums">
                          {usage[k]}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t(`usage_${k}`)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t("usageEmpty")}
                  </p>
                )}
              </SettingCard>

              {/* Plans (from billing.getPlans — not hardcoded) */}
              <div>
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("comparePlans")}
                </p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {plans.map((p) => {
                    const isCurrent = p.plan === currentPlan;
                    const isUpgrade =
                      PLAN_RANK[p.plan as Plan] > PLAN_RANK[currentPlan];
                    const isRecommended = p.plan === "PRO" && !isCurrent;
                    return (
                      <div
                        key={p.plan}
                        className={cn(
                          "relative flex flex-col rounded-xl border bg-card p-5",
                          isCurrent && "border-primary/50 ring-1 ring-primary/40"
                        )}
                      >
                        {isRecommended && (
                          <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                            {t("recommended")}
                          </span>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-bold">{p.name}</h3>
                          {isCurrent && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                              {t("currentPlan")}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-2xl font-bold">
                          {formatPrice(p.price)}
                        </p>
                        <ul className="mt-4 flex-1 space-y-2 text-sm text-muted-foreground">
                          {p.features.map((f) => (
                            <li key={f} className="flex items-start gap-2">
                              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                        <div className="mt-5">
                          {!configured ? (
                            <Button variant="outline" size="sm" disabled className="w-full">
                              {t("configRequired")}
                            </Button>
                          ) : isCurrent ? (
                            <Button variant="outline" size="sm" disabled className="w-full">
                              {t("currentPlan")}
                            </Button>
                          ) : isUpgrade ? (
                            <Button
                              size="sm"
                              onClick={() => handleCheckout(p.plan as Plan)}
                              disabled={redirecting === p.plan}
                              className="w-full gap-2"
                            >
                              <Sparkles className="h-4 w-4" />
                              {redirecting === p.plan ? t("redirecting") : t("upgrade")}
                            </Button>
                          ) : subscription ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handlePortal}
                              disabled={redirecting === "portal"}
                              className="w-full"
                            >
                              {t("downgradeVia")}
                            </Button>
                          ) : (
                            <Button variant="outline" size="sm" disabled className="w-full">
                              {t("included")}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Billing management (Stripe portal — payment method + invoices) */}
              {configured && subscription && (
                <SettingCard title={t("portalTitle")} icon={CreditCard}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-muted-foreground">
                      {t("portalBody")}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handlePortal}
                      disabled={redirecting === "portal"}
                      className="shrink-0 gap-2"
                    >
                      {t("openPortal")}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </SettingCard>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
