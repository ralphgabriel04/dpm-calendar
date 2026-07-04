"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Bell,
  Calendar,
  CheckSquare,
  Flame,
  AlertTriangle,
  Sparkles,
  Coffee,
  FileText,
  CheckCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/infrastructure/trpc/client";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/components/ui/Button";
import { Switch } from "@/shared/components/ui/Switch";
import { StateView, EmptyState } from "@/shared/components/feedback";
import { NotificationSettings } from "@/features/notifications/components";

type NotifType =
  | "EVENT_REMINDER"
  | "TASK_DUE"
  | "HABIT_REMINDER"
  | "BREAK_REMINDER"
  | "DAILY_RECAP"
  | "SUGGESTION"
  | "SYNC_ERROR"
  | "SYSTEM";

/** Filters — type-based filters are applied client-side over the real list. */
const FILTERS: { key: string; label: string; types: NotifType[] | null }[] = [
  { key: "all", label: "Toutes", types: null },
  { key: "unread", label: "Non lues", types: null },
  { key: "calendar", label: "Calendrier", types: ["EVENT_REMINDER"] },
  { key: "tasks", label: "Tâches", types: ["TASK_DUE"] },
  { key: "habits", label: "Habitudes", types: ["HABIT_REMINDER"] },
  {
    key: "system",
    label: "Système",
    types: ["SYSTEM", "SYNC_ERROR", "DAILY_RECAP", "SUGGESTION", "BREAK_REMINDER"],
  },
];

/** Per-type preferences (persisted in NotificationPreference.typeSettings). */
const PREF_TYPES: { key: string; label: string }[] = [
  { key: "EVENT_REMINDER", label: "Rappels calendrier" },
  { key: "TASK_DUE", label: "Échéances de tâches" },
  { key: "HABIT_REMINDER", label: "Rappels d'habitudes" },
  { key: "DAILY_RECAP", label: "Récapitulatif quotidien" },
  { key: "SUGGESTION", label: "Suggestions" },
  { key: "SYSTEM", label: "Système & sync" },
  { key: "MARKETING", label: "Actualités & nouveautés" },
];

function typeMeta(type: string): { icon: React.ElementType; tone: string; route?: string } {
  switch (type) {
    case "EVENT_REMINDER":
      return { icon: Calendar, tone: "text-blue-500 bg-blue-500/10", route: "/calendar" };
    case "TASK_DUE":
      return { icon: CheckSquare, tone: "text-violet-500 bg-violet-500/10", route: "/tasks" };
    case "HABIT_REMINDER":
      return { icon: Flame, tone: "text-orange-500 bg-orange-500/10", route: "/habits" };
    case "BREAK_REMINDER":
      return { icon: Coffee, tone: "text-green-500 bg-green-500/10" };
    case "DAILY_RECAP":
      return { icon: FileText, tone: "text-primary bg-primary/10", route: "/dashboard" };
    case "SUGGESTION":
      return { icon: Sparkles, tone: "text-primary bg-primary/10" };
    case "SYNC_ERROR":
      return { icon: AlertTriangle, tone: "text-red-500 bg-red-500/10", route: "/settings" };
    default:
      return { icon: Bell, tone: "text-muted-foreground bg-muted" };
  }
}

export default function NotificationsPage() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [filter, setFilter] = useState("all");

  const listQuery = trpc.notification.list.useQuery({ limit: 100 });
  const prefsQuery = trpc.notification.getPreferences.useQuery();

  const updatePrefs = trpc.notification.updatePreferences.useMutation({
    onSuccess: () => utils.notification.getPreferences.invalidate(),
    onError: (e) => toast.error("Préférence non enregistrée", { description: e.message }),
  });
  const markAsRead = trpc.notification.markAsRead.useMutation({
    onSuccess: () => utils.notification.invalidate(),
  });
  const markAllAsRead = trpc.notification.markAllAsRead.useMutation({
    onSuccess: () => {
      utils.notification.invalidate();
      toast.success("Toutes les notifications sont lues");
    },
  });
  const dismiss = trpc.notification.dismiss.useMutation({
    onSuccess: () => utils.notification.invalidate(),
  });

  // Client-side filter over the real, non-dismissed notifications.
  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const notifications = useMemo(() => {
    const all = (listQuery.data ?? []).filter((n) => n.status !== "DISMISSED");
    if (filter === "unread") return all.filter((n) => !n.readAt);
    if (active.types) return all.filter((n) => active.types!.includes(n.type as NotifType));
    return all;
  }, [listQuery.data, filter, active]);

  const unreadCount = useMemo(
    () => (listQuery.data ?? []).filter((n) => !n.readAt && n.status !== "DISMISSED").length,
    [listQuery.data]
  );

  const typeSettings = (prefsQuery.data?.typeSettings ?? {}) as Record<string, boolean>;
  const isTypeEnabled = (key: string) => typeSettings[key] !== false;
  const toggleType = (key: string) => {
    updatePrefs.mutate({
      typeSettings: { ...typeSettings, [key]: !isTypeEnabled(key) },
    });
  };

  const openNotification = (n: { id: string; type: string; readAt: Date | null }) => {
    if (!n.readAt) markAsRead.mutate({ id: n.id });
    const route = typeMeta(n.type).route;
    if (route) router.push(route);
  };

  return (
    <div className="flex h-full flex-col overflow-auto">
      {/* Header */}
      <header className="flex items-center justify-between border-b bg-card px-4 py-3 md:px-6">
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-semibold">Notifications</h1>
          {unreadCount > 0 && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground tabular-nums">
              {unreadCount}
            </span>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => markAllAsRead.mutate()}
          disabled={markAllAsRead.isPending || unreadCount === 0}
        >
          <CheckCheck className="mr-1.5 h-4 w-4" />
          <span className="hidden sm:inline">Tout marquer comme lu</span>
        </Button>
      </header>

      <div className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Inbox */}
          <section className="lg:col-span-2 space-y-4">
            {/* Filters */}
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={cn(
                    "rounded-full px-3 py-1 text-sm transition-colors",
                    filter === f.key
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {listQuery.isPending ? (
              <StateView kind="loading" rows={5} />
            ) : listQuery.isError ? (
              <StateView kind="error" onRetry={() => listQuery.refetch()} />
            ) : notifications.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="Vous êtes à jour"
                description={
                  filter === "all"
                    ? "Aucune notification pour le moment."
                    : "Aucune notification dans ce filtre."
                }
              />
            ) : (
              <ul className="space-y-2">
                {notifications.map((n) => {
                  const meta = typeMeta(n.type);
                  const Icon = meta.icon;
                  return (
                    <li
                      key={n.id}
                      className={cn(
                        "group flex items-start gap-3 rounded-xl border bg-card p-3 transition-colors hover:bg-accent/40",
                        !n.readAt && "border-primary/30 bg-primary/[0.03]"
                      )}
                    >
                      <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", meta.tone)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <button
                        className="flex-1 min-w-0 text-left"
                        onClick={() => openNotification(n)}
                      >
                        <div className="flex items-center gap-2">
                          {!n.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />}
                          <span className={cn("truncate text-sm", !n.readAt ? "font-semibold" : "font-medium")}>
                            {n.title}
                          </span>
                        </div>
                        {n.body && (
                          <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{n.body}</p>
                        )}
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true, locale: fr })}
                        </span>
                      </button>
                      <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        {!n.readAt && (
                          <button
                            onClick={() => markAsRead.mutate({ id: n.id })}
                            className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                            title="Marquer comme lu"
                            aria-label="Marquer comme lu"
                          >
                            <CheckCheck className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => dismiss.mutate({ id: n.id })}
                          className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                          title="Archiver"
                          aria-label="Archiver"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Preferences */}
          <aside className="space-y-6">
            <NotificationSettings />

            {/* Per-type preferences (real: NotificationPreference.typeSettings) */}
            <div className="rounded-lg border p-4">
              <h3 className="mb-3 font-medium">Types de notifications</h3>
              {prefsQuery.isPending ? (
                <StateView kind="loading" rows={3} className="[&_.skeleton]:h-8" />
              ) : prefsQuery.isError ? (
                <StateView kind="error" onRetry={() => prefsQuery.refetch()} />
              ) : (
                <div className="space-y-2">
                  {PREF_TYPES.map((t) => (
                    <label key={t.key} className="flex items-center justify-between gap-2 py-1">
                      <span className="text-sm">{t.label}</span>
                      <Switch
                        checked={isTypeEnabled(t.key)}
                        onCheckedChange={() => toggleType(t.key)}
                        disabled={updatePrefs.isPending}
                      />
                    </label>
                  ))}
                </div>
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                « Actualités & nouveautés » est enregistré mais aucune notification
                de ce type n&apos;est encore émise.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
