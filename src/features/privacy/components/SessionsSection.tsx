"use client";

import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Monitor, ShieldCheck, LogOut } from "lucide-react";
import { trpc } from "@/infrastructure/trpc/client";
import { Button } from "@/shared/components/ui/Button";
import { StateView, EmptyState } from "@/shared/components/feedback";
import { cn } from "@/shared/lib/utils";
import { SettingCard } from "@/features/settings/components/primitives";

/**
 * Active sessions (Wave 6.2) — real `Session` rows via `privacy.getSessions`.
 * Populated only under the database session strategy (an OAuth provider is
 * configured); under JWT the list is genuinely empty (honest empty state).
 * "Sign out other sessions" is real (`privacy.revokeOtherSessions`) and always
 * preserves the caller's own session.
 */
export function SessionsSection() {
  const t = useTranslations("privacyCenter.sessions");
  const locale = useLocale();
  const utils = trpc.useUtils();
  const { data, isLoading, isError, refetch } =
    trpc.privacy.getSessions.useQuery();

  const revokeOthers = trpc.privacy.revokeOtherSessions.useMutation({
    onSuccess: (res) => {
      utils.privacy.getSessions.invalidate();
      utils.privacy.getAccessLog.invalidate();
      toast.success(t("revokedOthers", { count: res.revoked }));
    },
    onError: (err) =>
      toast.error(t("revokeError"), { description: err.message }),
  });

  const sessions = data ?? [];
  const others = sessions.filter((s) => !s.isCurrent);

  const fmt = (d: Date | string) =>
    new Date(d).toLocaleDateString(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  return (
    <SettingCard
      title={t("title")}
      icon={ShieldCheck}
      action={
        others.length > 0 ? (
          <Button
            variant="outline"
            size="sm"
            disabled={revokeOthers.isPending}
            onClick={() => revokeOthers.mutate()}
          >
            <LogOut className="mr-1.5 h-4 w-4" />
            {t("revokeOthers")}
          </Button>
        ) : undefined
      }
    >
      <p className="mb-3 text-sm text-muted-foreground">{t("description")}</p>
      {isLoading ? (
        <StateView kind="loading" rows={2} />
      ) : isError ? (
        <StateView
          kind="error"
          error={{ title: t("loadError") }}
          onRetry={() => refetch()}
        />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={Monitor}
          title={t("empty")}
          description={t("emptyDescription")}
        />
      ) : (
        <div className="divide-y rounded-lg border">
          {sessions.map((s) => (
            <div key={s.id} className="flex items-center gap-3 p-3">
              <div
                className={cn(
                  "flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg",
                  s.isCurrent
                    ? "bg-green-500/10 text-green-600"
                    : "bg-muted text-muted-foreground"
                )}
              >
                <Monitor className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {s.isCurrent ? t("current") : t("title")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("expires", { date: fmt(s.expires) })}
                </p>
              </div>
              {s.isCurrent && (
                <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-600">
                  {t("current")}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </SettingCard>
  );
}
