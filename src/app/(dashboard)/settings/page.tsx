"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Link2,
  RefreshCw,
  Unlink,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/infrastructure/trpc/client";
import { Button } from "@/shared/components/ui/Button";
import { SyncConflictList } from "@/features/sync";
import { NotificationSettings } from "@/features/notifications/components/NotificationSettings";
import { ProfileSection } from "@/features/settings/components/ProfileSection";
import { AppearanceSection } from "@/features/settings/components/AppearanceSection";
import { PreferencesSection } from "@/features/settings/components/PreferencesSection";
import { SettingCard } from "@/features/settings/components/primitives";

export default function SettingsPage() {
  const t = useTranslations("settings");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();

  const { data: accounts, refetch: refetchAccounts } =
    trpc.sync.listAccounts.useQuery();

  const triggerSyncMutation = trpc.sync.triggerSync.useMutation({
    onSuccess: (data) => {
      refetchAccounts();
      toast.success(t("connections.syncDone"), {
        description: t("connections.syncDoneDescription", {
          count: data.itemsProcessed,
        }),
      });
    },
    onError: (error) =>
      toast.error(t("connections.syncError"), { description: error.message }),
  });

  const disconnectGoogleMutation = trpc.sync.disconnectGoogle.useMutation({
    onSuccess: () => {
      refetchAccounts();
      toast.success(t("connections.disconnectedGoogle"));
    },
    onError: (error) =>
      toast.error(t("connections.disconnectError"), {
        description: error.message,
      }),
  });

  const disconnectMicrosoftMutation = trpc.sync.disconnectMicrosoft.useMutation({
    onSuccess: () => {
      refetchAccounts();
      toast.success(t("connections.disconnectedMicrosoft"));
    },
    onError: (error) =>
      toast.error(t("connections.disconnectError"), {
        description: error.message,
      }),
  });

  // OAuth callback feedback (callbacks redirect back to /settings?success|error=…).
  useEffect(() => {
    const success = searchParams.get("success");
    const error = searchParams.get("error");

    if (success === "google_connected") {
      toast.success(t("connections.connectedGoogle"));
      window.history.replaceState({}, "", "/settings");
    }
    if (success === "microsoft_connected") {
      toast.success(t("connections.connectedMicrosoft"));
      window.history.replaceState({}, "", "/settings");
    }
    if (error) {
      const messages: Record<string, string> = {
        google_auth_failed: t("connections.errorGoogleAuth"),
        microsoft_auth_failed: t("connections.errorMicrosoftAuth"),
        no_code: t("connections.errorNoCode"),
        no_access_token: t("connections.errorNoToken"),
        google_callback_failed: t("connections.errorGoogleCallback"),
        microsoft_callback_failed: t("connections.errorMicrosoftCallback"),
      };
      toast.error(messages[error] || t("connections.errorUnknown"));
      window.history.replaceState({}, "", "/settings");
    }
  }, [searchParams, t]);

  const googleAccount = accounts?.find((a) => a.provider === "GOOGLE");
  const microsoftAccount = accounts?.find((a) => a.provider === "MICROSOFT");

  const fmtDate = (d: Date | string) =>
    new Date(d).toLocaleString(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const providerRow = (opts: {
    name: string;
    account: typeof googleAccount;
    onConnect: () => void;
    onSync: () => void;
    onDisconnect: () => void;
    iconBg: string;
    icon: React.ReactNode;
  }) => (
    <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-lg ${opts.iconBg}`}
        >
          {opts.icon}
        </div>
        <div className="min-w-0">
          <p className="font-medium">{opts.name}</p>
          {opts.account ? (
            <div className="flex items-center gap-1.5 text-sm text-green-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span className="truncate">
                {t("connections.connected")} — {opts.account.email}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <XCircle className="h-3.5 w-3.5" />
              <span>{t("connections.notConnected")}</span>
            </div>
          )}
          {opts.account?.lastSyncAt && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("connections.lastSync", {
                date: fmtDate(opts.account.lastSyncAt),
              })}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-shrink-0 items-center gap-2">
        {opts.account ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={opts.onSync}
              disabled={triggerSyncMutation.isPending}
            >
              <RefreshCw
                className={`mr-1.5 h-4 w-4 ${triggerSyncMutation.isPending ? "animate-spin" : ""}`}
              />
              {t("connections.sync")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={opts.onDisconnect}
              disabled={
                disconnectGoogleMutation.isPending ||
                disconnectMicrosoftMutation.isPending
              }
              className="text-destructive hover:text-destructive"
            >
              <Unlink className="mr-1.5 h-4 w-4" />
              {t("connections.disconnect")}
            </Button>
          </>
        ) : (
          <Button variant="outline" size="sm" onClick={opts.onConnect}>
            {t("connections.connect")}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-full flex-col">
      <header className="border-b bg-card px-4 py-3">
        <h1 className="text-lg font-semibold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </header>

      <div className="flex-1 overflow-auto p-4 md:p-6">
        <div className="mx-auto max-w-3xl space-y-6">
          <ProfileSection />
          <AppearanceSection />
          <PreferencesSection />

          {/* Calendar connections (real connect / sync / disconnect) */}
          <SettingCard title={t("connections.title")} icon={Link2}>
            <p className="mb-3 text-sm text-muted-foreground">
              {t("connections.description")}
            </p>
            <div className="space-y-2">
              {providerRow({
                name: t("connections.google"),
                account: googleAccount,
                onConnect: () => {
                  window.location.href = "/api/auth/google-calendar";
                },
                onSync: () =>
                  googleAccount &&
                  triggerSyncMutation.mutate({ accountId: googleAccount.id }),
                onDisconnect: () =>
                  googleAccount &&
                  disconnectGoogleMutation.mutate({
                    accountId: googleAccount.id,
                  }),
                iconBg: "bg-red-100",
                icon: (
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12 11.8l8.4-6.6c-.3-.3-.6-.4-1-.4H4.6c-.4 0-.7.1-1 .4l8.4 6.6z"
                    />
                    <path
                      fill="#4285F4"
                      d="M12 13.2L3.6 6.6C3.2 7 3 7.5 3 8v8c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V8c0-.5-.2-1-.6-1.4l-8.4 6.6z"
                    />
                  </svg>
                ),
              })}
              {providerRow({
                name: t("connections.microsoft"),
                account: microsoftAccount,
                onConnect: () => {
                  window.location.href = "/api/auth/microsoft-calendar";
                },
                onSync: () =>
                  microsoftAccount &&
                  triggerSyncMutation.mutate({
                    accountId: microsoftAccount.id,
                  }),
                onDisconnect: () =>
                  microsoftAccount &&
                  disconnectMicrosoftMutation.mutate({
                    accountId: microsoftAccount.id,
                  }),
                iconBg: "bg-blue-100",
                icon: (
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path
                      fill="#0078D4"
                      d="M11.5 2v7.5H4V2h7.5zm1 0H20v7.5h-7.5V2zM4 10.5h7.5V18H4v-7.5zm8.5 0H20V18h-7.5v-7.5z"
                    />
                  </svg>
                ),
              })}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="mt-3"
              onClick={() => router.push("/sync")}
            >
              {t("connections.syncCenter")}
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </SettingCard>

          <div className="rounded-xl border bg-card p-4">
            <NotificationSettings />
          </div>

          {/* Sync conflicts (real) */}
          <SettingCard title={t("connections.conflictsTitle")} icon={AlertTriangle}>
            <SyncConflictList />
          </SettingCard>

          {/* Privacy & data (export, connected apps, access log, sessions,
              account deletion) — centralized on /settings/privacy. */}
          <Link href="/settings/privacy" className="block">
            <SettingCard title={t("privacyLink.title")} icon={Shield}>
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {t("privacyLink.description")}
                </p>
                <span className="inline-flex flex-shrink-0 items-center text-sm font-medium text-primary">
                  {t("privacyLink.cta")}
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </span>
              </div>
            </SettingCard>
          </Link>
        </div>
      </div>
    </div>
  );
}
