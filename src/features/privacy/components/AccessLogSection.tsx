"use client";

import { useLocale, useTranslations } from "next-intl";
import { Activity, ScrollText } from "lucide-react";
import { trpc } from "@/infrastructure/trpc/client";
import { StateView, EmptyState } from "@/shared/components/feedback";
import { SettingCard } from "@/features/settings/components/primitives";

/** Short, readable device string from a raw user-agent. */
function deviceLabel(ua: string | null, fallback: string): string {
  if (!ua) return fallback;
  const os =
    /Windows/i.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/i.test(ua) ? "macOS"
    : /Android/i.test(ua) ? "Android"
    : /iPhone|iPad|iOS/i.test(ua) ? "iOS"
    : /Linux/i.test(ua) ? "Linux"
    : null;
  const browser =
    /Edg\//i.test(ua) ? "Edge"
    : /Chrome\//i.test(ua) ? "Chrome"
    : /Firefox\//i.test(ua) ? "Firefox"
    : /Safari\//i.test(ua) ? "Safari"
    : null;
  const parts = [browser, os].filter(Boolean);
  return parts.length ? parts.join(" · ") : fallback;
}

/**
 * Access / audit history (Wave 6.2) — real `AuditLog` rows for the caller
 * (`privacy.getAccessLog`). Sensitive actions only (export, deletion,
 * revocations). Loading / empty / error / retry.
 */
export function AccessLogSection() {
  const t = useTranslations("privacyCenter.accessLog");
  const locale = useLocale();
  const { data, isLoading, isError, refetch } =
    trpc.privacy.getAccessLog.useQuery();

  const actionLabel = (action: string) =>
    t.has(`action_${action}`) ? t(`action_${action}`) : action;

  const fmt = (d: Date | string) =>
    new Date(d).toLocaleString(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <SettingCard title={t("title")} icon={ScrollText}>
      <p className="mb-3 text-sm text-muted-foreground">{t("description")}</p>
      {isLoading ? (
        <StateView kind="loading" rows={3} />
      ) : isError ? (
        <StateView
          kind="error"
          error={{ title: t("loadError") }}
          onRetry={() => refetch()}
        />
      ) : !data || data.length === 0 ? (
        <EmptyState
          icon={Activity}
          title={t("empty")}
          description={t("emptyDescription")}
        />
      ) : (
        <div className="divide-y rounded-lg border">
          {data.map((row) => (
            <div
              key={row.id}
              className="flex items-center gap-3 px-3 py-2.5 text-sm"
            >
              <Activity className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
              <span className="font-medium">{actionLabel(row.action)}</span>
              <span className="truncate text-xs text-muted-foreground">
                {deviceLabel(row.userAgent, t("unknownDevice"))}
                {row.ipAddress ? ` · ${row.ipAddress}` : ""}
              </span>
              <span className="ml-auto flex-shrink-0 text-xs text-muted-foreground">
                {fmt(row.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </SettingCard>
  );
}
