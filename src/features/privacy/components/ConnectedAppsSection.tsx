"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Lock, Unlink, ArrowRight, KeyRound, Boxes } from "lucide-react";
import { trpc } from "@/infrastructure/trpc/client";
import { Button } from "@/shared/components/ui/Button";
import { StateView, EmptyState } from "@/shared/components/feedback";
import { SettingCard } from "@/features/settings/components/primitives";

/**
 * Connected apps & permissions (Wave 6.2).
 *
 * Real data only: OAuth sign-in accounts (`privacy.getConnectedAccounts`, with
 * granted scopes) and external integrations (`integration.list`). Revocation is
 * real — `privacy.unlinkAccount` (guarded against removing the last sign-in
 * method) and `integration.disconnect`. Google/Microsoft calendar sync is
 * managed in the Sync Center (linked), not duplicated here.
 */
export function ConnectedAppsSection() {
  const t = useTranslations("privacyCenter.apps");
  const router = useRouter();
  const utils = trpc.useUtils();

  const accountsQuery = trpc.privacy.getConnectedAccounts.useQuery();
  const integrationsQuery = trpc.integration.list.useQuery();

  const unlink = trpc.privacy.unlinkAccount.useMutation({
    onSuccess: () => {
      utils.privacy.getConnectedAccounts.invalidate();
      utils.privacy.getAccessLog.invalidate();
      toast.success(t("revoked"));
    },
    onError: (err) =>
      toast.error(
        err.message === "LAST_LOGIN_METHOD"
          ? t("lastLoginMethod")
          : t("revokeError"),
        { description: err.message }
      ),
  });

  const disconnect = trpc.integration.disconnect.useMutation({
    onSuccess: () => {
      utils.integration.list.invalidate();
      toast.success(t("disconnected"));
    },
    onError: (err) =>
      toast.error(t("disconnectError"), { description: err.message }),
  });

  const isLoading = accountsQuery.isLoading || integrationsQuery.isLoading;
  const isError = accountsQuery.isError || integrationsQuery.isError;

  const accounts = accountsQuery.data ?? [];
  const integrations = integrationsQuery.data ?? [];
  const canRevokeAccount = accounts.length > 1;

  return (
    <SettingCard title={t("title")} icon={KeyRound}>
      {isLoading ? (
        <StateView kind="loading" rows={2} />
      ) : isError ? (
        <StateView
          kind="error"
          error={{ title: t("loadError") }}
          onRetry={() => {
            accountsQuery.refetch();
            integrationsQuery.refetch();
          }}
        />
      ) : accounts.length === 0 && integrations.length === 0 ? (
        <>
          <EmptyState
            icon={KeyRound}
            title={t("empty")}
            description={t("emptyDescription")}
          />
          <SyncCenterLink t={t} onClick={() => router.push("/sync")} />
        </>
      ) : (
        <div className="space-y-5">
          {accounts.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("loginAccounts")}
              </p>
              <div className="divide-y rounded-lg border">
                {accounts.map((a) => (
                  <div key={a.id} className="flex items-start gap-3 p-3">
                    <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-muted">
                      <KeyRound className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium capitalize">{a.provider}</p>
                      {a.scopes.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {a.scopes.map((s) => (
                            <span
                              key={s}
                              className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 font-mono text-[10.5px] text-muted-foreground"
                            >
                              <Lock className="h-2.5 w-2.5" />
                              {s}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {t("noScopes")}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!canRevokeAccount || unlink.isPending}
                      title={!canRevokeAccount ? t("lastLoginMethod") : undefined}
                      onClick={() => unlink.mutate({ accountId: a.id })}
                    >
                      {t("revoke")}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {integrations.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("integrationsTitle")}
              </p>
              <div className="divide-y rounded-lg border">
                {integrations.map((i) => (
                  <div key={i.id} className="flex items-center gap-3 p-3">
                    <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-muted">
                      <Boxes className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {i.label || i.provider}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("importedItems", { count: i._count.items })}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      disabled={disconnect.isPending}
                      onClick={() =>
                        disconnect.mutate({ integrationId: i.id })
                      }
                    >
                      <Unlink className="mr-1.5 h-4 w-4" />
                      {t("disconnect")}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <SyncCenterLink t={t} onClick={() => router.push("/sync")} />
        </div>
      )}
    </SettingCard>
  );
}

function SyncCenterLink({
  t,
  onClick,
}: {
  t: ReturnType<typeof useTranslations>;
  onClick: () => void;
}) {
  return (
    <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2">
      <p className="text-xs text-muted-foreground">{t("syncNote")}</p>
      <Button variant="ghost" size="sm" onClick={onClick}>
        {t("syncCenter")}
        <ArrowRight className="ml-1.5 h-4 w-4" />
      </Button>
    </div>
  );
}
