"use client";

import { useTranslations } from "next-intl";
import { User } from "lucide-react";
import { trpc } from "@/infrastructure/trpc/client";
import { StateView } from "@/shared/components/feedback";
import { SettingCard } from "./primitives";

function initials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.trim() || "";
  if (!source) return "?";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

/**
 * Profile card (Wave 6.1) — read-only identity from the real `user.me` query.
 * No profile-edit endpoint exists on the backend, so this surfaces name / email
 * / avatar without a fabricated "Edit" action (billing/plan lives in Wave 6.3).
 */
export function ProfileSection() {
  const t = useTranslations("settings");
  const { data: user, isLoading, isError, refetch } = trpc.user.me.useQuery();

  if (isLoading) {
    return <StateView kind="loading" rows={1} className="[&_.skeleton]:h-20" />;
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

  return (
    <SettingCard title={t("profile.title")} icon={User}>
      <div className="flex items-center gap-4">
        {user?.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote avatar; no images.remotePatterns configured
          <img
            src={user.image}
            alt=""
            width={56}
            height={56}
            className="h-14 w-14 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
            {initials(user?.name, user?.email)}
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate text-base font-semibold">
            {user?.name || t("profile.noName")}
          </p>
          <p className="truncate text-sm text-muted-foreground">
            {user?.email || t("profile.noEmail")}
          </p>
        </div>
      </div>
    </SettingCard>
  );
}
