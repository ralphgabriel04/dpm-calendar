"use client";

import { useMemo } from "react";
import { formatDistanceToNow, format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  RefreshCw,
  Calendar,
  Plug,
  Trash2,
  Zap,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/infrastructure/trpc/client";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/components/ui/Button";
import { Switch } from "@/shared/components/ui/Switch";
import { Badge } from "@/shared/components/ui/Badge";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/shared/components/ui/Select";
import { StateView, EmptyState } from "@/shared/components/feedback";
import { SyncConflictList } from "@/features/sync";
import type { RouterOutputs } from "@/infrastructure/trpc/client";

type Account = RouterOutputs["sync"]["listAccounts"][number];

const PROVIDERS = [
  { key: "GOOGLE", label: "Google Calendar", connectUrl: "/api/auth/google-calendar" },
  { key: "MICROSOFT", label: "Microsoft Outlook / 365", connectUrl: "/api/auth/microsoft-calendar" },
] as const;

export default function SyncPage() {
  const utils = trpc.useUtils();
  const invalidate = () => utils.sync.invalidate();

  const accountsQuery = trpc.sync.listAccounts.useQuery();
  const logsQuery = trpc.sync.getLogs.useQuery({ limit: 20 });

  const triggerSync = trpc.sync.triggerSync.useMutation({
    onSuccess: () => {
      invalidate();
      toast.success("Synchronisation lancée");
    },
    onError: (e) => toast.error("Échec de la synchronisation", { description: e.message }),
  });
  const updateAccount = trpc.sync.updateAccount.useMutation({
    onSuccess: invalidate,
    onError: (e) => toast.error("Réglage non enregistré", { description: e.message }),
  });
  const disconnectGoogle = trpc.sync.disconnectGoogle.useMutation({
    onSuccess: () => {
      invalidate();
      toast.success("Compte déconnecté");
    },
    onError: (e) => toast.error("Échec de la déconnexion", { description: e.message }),
  });
  const disconnectMicrosoft = trpc.sync.disconnectMicrosoft.useMutation({
    onSuccess: () => {
      invalidate();
      toast.success("Compte déconnecté");
    },
    onError: (e) => toast.error("Échec de la déconnexion", { description: e.message }),
  });
  const refreshGoogle = trpc.sync.refreshGoogleCalendars.useMutation({
    onSuccess: () => {
      invalidate();
      toast.success("Liste des calendriers actualisée");
    },
    onError: (e) => toast.error("Échec de l'actualisation", { description: e.message }),
  });
  const refreshMicrosoft = trpc.sync.refreshMicrosoftCalendars.useMutation({
    onSuccess: () => {
      invalidate();
      toast.success("Liste des calendriers actualisée");
    },
    onError: (e) => toast.error("Échec de l'actualisation", { description: e.message }),
  });

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const accountByProvider = useMemo(() => {
    const map = new Map<string, Account>();
    for (const a of accounts) if (!map.has(a.provider)) map.set(a.provider, a);
    return map;
  }, [accounts]);

  const disconnect = (acc: Account) =>
    (acc.provider === "GOOGLE" ? disconnectGoogle : disconnectMicrosoft).mutate({
      accountId: acc.id,
    });
  const refreshCalendars = (acc: Account) =>
    (acc.provider === "GOOGLE" ? refreshGoogle : refreshMicrosoft).mutate({
      accountId: acc.id,
    });

  return (
    <div className="flex h-full flex-col overflow-auto">
      <header className="flex items-center justify-between border-b bg-card px-4 py-3 md:px-6">
        <h1 className="text-lg font-semibold">Centre de synchronisation</h1>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            accountsQuery.refetch();
            logsQuery.refetch();
          }}
        >
          <RefreshCw className="mr-1.5 h-4 w-4" />
          Actualiser
        </Button>
      </header>

      <div className="mx-auto w-full max-w-4xl flex-1 space-y-8 p-4 md:p-6">
        {/* Provider accounts */}
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Comptes connectés</h2>
          {accountsQuery.isPending ? (
            <StateView kind="loading" rows={2} className="[&_.skeleton]:h-32" />
          ) : accountsQuery.isError ? (
            <StateView kind="error" onRetry={() => accountsQuery.refetch()} />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {PROVIDERS.map((p) => {
                const acc = accountByProvider.get(p.key);
                return acc ? (
                  <AccountCard
                    key={p.key}
                    label={p.label}
                    account={acc}
                    onSync={() => triggerSync.mutate({ accountId: acc.id })}
                    syncing={triggerSync.isPending}
                    onRefresh={() => refreshCalendars(acc)}
                    onDisconnect={() => {
                      if (window.confirm(`Déconnecter ${acc.email} ?`)) disconnect(acc);
                    }}
                    onUpdate={(data) => updateAccount.mutate({ id: acc.id, ...data })}
                    updating={updateAccount.isPending}
                  />
                ) : (
                  <ConnectCard key={p.key} label={p.label} connectUrl={p.connectUrl} />
                );
              })}
            </div>
          )}
        </section>

        {/* Conflicts (self-contained, real) */}
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Conflits</h2>
          <div className="rounded-xl border bg-card p-2">
            <SyncConflictList />
          </div>
        </section>

        {/* Logs */}
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Historique des synchronisations</h2>
          {logsQuery.isPending ? (
            <StateView kind="loading" rows={4} className="[&_.skeleton]:h-10" />
          ) : logsQuery.isError ? (
            <StateView kind="error" onRetry={() => logsQuery.refetch()} />
          ) : (logsQuery.data ?? []).length === 0 ? (
            <EmptyState icon={Clock} title="Aucune synchronisation" description="L'historique apparaîtra ici après la première synchro." />
          ) : (
            <ul className="divide-y rounded-xl border bg-card">
              {(logsQuery.data ?? []).map((log) => {
                const ok = log.status === "COMPLETED";
                const partial = log.status === "PARTIAL";
                const inProgress = log.status === "IN_PROGRESS";
                const duration =
                  log.completedAt
                    ? Math.max(0, Math.round((new Date(log.completedAt).getTime() - new Date(log.startedAt).getTime()) / 1000))
                    : null;
                return (
                  <li key={log.id} className="flex items-center gap-3 px-3 py-2.5">
                    {ok ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-green-500" />
                    ) : partial ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                    ) : inProgress ? (
                      <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium">{log.direction}</span>
                        <Badge variant="outline" className="text-[10px]">{log.status}</Badge>
                      </div>
                      {log.errorMessage && (
                        <p className="truncate text-xs text-red-500">{log.errorMessage}</p>
                      )}
                    </div>
                    <div className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                      <div>{log.itemsProcessed} ✓ · {log.itemsFailed} ✕</div>
                      <div>
                        {format(new Date(log.startedAt), "d MMM HH:mm", { locale: fr })}
                        {duration !== null ? ` · ${duration}s` : ""}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ConnectCard({ label, connectUrl }: { label: string; connectUrl: string }) {
  return (
    <div className="flex flex-col rounded-xl border border-dashed bg-card p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Calendar className="h-5 w-5" />
        </div>
        <div>
          <p className="font-medium">{label}</p>
          <p className="text-xs text-muted-foreground">Non connecté</p>
        </div>
      </div>
      <Button className="mt-4 w-full" onClick={() => (window.location.href = connectUrl)}>
        <Plug className="mr-1.5 h-4 w-4" />
        Connecter
      </Button>
    </div>
  );
}

function AccountCard({
  label,
  account,
  onSync,
  syncing,
  onRefresh,
  onDisconnect,
  onUpdate,
  updating,
}: {
  label: string;
  account: Account;
  onSync: () => void;
  syncing: boolean;
  onRefresh: () => void;
  onDisconnect: () => void;
  onUpdate: (data: {
    isActive?: boolean;
    isPrimary?: boolean;
    syncDirection?: "PULL" | "PUSH" | "FULL";
    syncInterval?: number;
  }) => void;
  updating: boolean;
}) {
  return (
    <div className="flex flex-col rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Calendar className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate font-medium">{label}</p>
              {account.isPrimary && <Star className="h-3.5 w-3.5 fill-current text-amber-500" />}
            </div>
            <p className="truncate text-xs text-muted-foreground">{account.email}</p>
          </div>
        </div>
        <Switch
          checked={account.isActive}
          onCheckedChange={(v) => onUpdate({ isActive: v })}
          disabled={updating}
        />
      </div>

      {/* Status */}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {account.lastError ? (
          <Badge variant="destructive" className="gap-1">
            <AlertTriangle className="h-3 w-3" /> Erreur
          </Badge>
        ) : (
          <span className="text-muted-foreground">
            {account.lastSyncAt
              ? `Synchronisé ${formatDistanceToNow(new Date(account.lastSyncAt), { addSuffix: true, locale: fr })}`
              : "Jamais synchronisé"}
          </span>
        )}
        {account._count.syncConflicts > 0 && (
          <Badge variant="secondary" className="gap-1">
            {account._count.syncConflicts} conflit{account._count.syncConflicts > 1 ? "s" : ""}
          </Badge>
        )}
        <span className="text-muted-foreground">· {account.calendars.length} calendrier(s)</span>
      </div>

      {account.lastError && (
        <p className="mt-2 truncate text-xs text-red-500" title={account.lastError}>
          {account.lastError}
        </p>
      )}

      {/* Settings */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div>
          <label className="text-[11px] text-muted-foreground">Direction</label>
          <Select
            value={account.syncDirection}
            onValueChange={(v) => onUpdate({ syncDirection: v as "PULL" | "PUSH" | "FULL" })}
          >
            <SelectTrigger className="mt-0.5 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PULL">Importer (PULL)</SelectItem>
              <SelectItem value="PUSH">Exporter (PUSH)</SelectItem>
              <SelectItem value="FULL">Bidirectionnel (FULL)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-[11px] text-muted-foreground">Intervalle (min)</label>
          <Select
            value={String(account.syncInterval)}
            onValueChange={(v) => onUpdate({ syncInterval: parseInt(v) })}
          >
            <SelectTrigger className="mt-0.5 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[5, 10, 15, 30, 60].map((m) => (
                <SelectItem key={m} value={String(m)}>{m} min</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!account.isPrimary && (
        <button
          onClick={() => onUpdate({ isPrimary: true })}
          disabled={updating}
          className="mt-2 self-start text-xs text-primary hover:underline"
        >
          Définir comme principal
        </button>
      )}

      {/* Actions */}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={onSync} disabled={syncing || !account.isActive}>
          <Zap className={cn("mr-1.5 h-4 w-4", syncing && "animate-pulse")} />
          Synchroniser
        </Button>
        <Button size="sm" variant="outline" onClick={onRefresh}>
          <RefreshCw className="mr-1.5 h-4 w-4" />
          Calendriers
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="text-destructive hover:bg-destructive/10"
          onClick={onDisconnect}
        >
          <Trash2 className="mr-1.5 h-4 w-4" />
          Déconnecter
        </Button>
      </div>
    </div>
  );
}
