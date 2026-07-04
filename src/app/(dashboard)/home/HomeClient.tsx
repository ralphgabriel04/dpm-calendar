"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Plus,
  Calendar,
  Target,
  ArrowRight,
  Sun,
  Moon,
  CloudSun,
  Flame,
  BarChart3,
  ListChecks,
  SlidersHorizontal,
  TrendingUp,
  TrendingDown,
  Clock,
  CheckCircle2,
  Users,
} from "lucide-react";
import { trpc, type RouterOutputs } from "@/infrastructure/trpc/client";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/components/ui/Button";
import { Switch } from "@/shared/components/ui/Switch";
import { StateView, EmptyState } from "@/shared/components/feedback";
import { useUIStore } from "@/stores/ui.store";
import {
  WorkloadBar,
  CurrentTaskCard,
  EnergyCheck,
  DailyOverview,
  MiniTimeline,
  QuickActions,
  SmartTipsCard,
  MoodModal,
} from "@/features/home/components";

type TaskListOutput = RouterOutputs["task"]["list"];
type EventListOutput = RouterOutputs["event"]["list"];
type HabitListOutput = RouterOutputs["habit"]["list"];

interface HomeClientProps {
  initialTasks: TaskListOutput;
  initialEvents: EventListOutput;
  initialHabits: HabitListOutput;
}

/** Widgets the user can show/hide; persisted to UserPreferences.dashboardWidgets. */
const WIDGETS: { id: string; label: string }[] = [
  { id: "workload", label: "Charge de travail" },
  { id: "stats", label: "Statistiques" },
  { id: "current", label: "Tâche en cours" },
  { id: "overview", label: "Aperçu du jour" },
  { id: "priorities", label: "Priorités du jour" },
  { id: "timeline", label: "À venir" },
  { id: "quickactions", label: "Actions rapides" },
  { id: "tips", label: "Conseils" },
];

const DEFAULT_AVAILABLE_MINUTES = 480;

export function HomeClient({
  initialTasks,
  initialEvents,
  initialHabits,
}: HomeClientProps) {
  const router = useRouter();
  const { data: session } = useSession();
  const openQuickCreate = useUIStore((s) => s.openQuickCreate);
  const utils = trpc.useUtils();

  const [energyLevel, setEnergyLevel] = useState<number | undefined>();
  const [moodModalOpen, setMoodModalOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  // ---- Core data (SSR-prefetched, kept fresh client-side) ----
  const { data: tasksData } = trpc.task.list.useQuery(
    { includeCompleted: true },
    { initialData: initialTasks, staleTime: 30_000 }
  );

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const nextWeek = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + 7);
    return d;
  }, [today]);

  const { data: eventsData } = trpc.event.list.useQuery(
    { startDate: today, endDate: nextWeek },
    { initialData: initialEvents, staleTime: 30_000 }
  );
  const { data: habitsData } = trpc.habit.list.useQuery(
    {},
    { initialData: initialHabits, staleTime: 30_000 }
  );

  // ---- Requested real endpoints ----
  const overviewQuery = trpc.dashboard.getOverview.useQuery({ range: "today" });
  const prioritiesQuery = trpc.task.getTodayPriorities.useQuery();
  const prefsQuery = trpc.user.getPreferences.useQuery();

  // ---- Widget config (persisted to backend) ----
  const config = useMemo(() => {
    const raw = prefsQuery.data?.dashboardWidgets as unknown as
      | { hidden?: string[]; availableMinutes?: number }
      | null
      | undefined;
    return {
      hidden: new Set(raw?.hidden ?? []),
      availableMinutes: raw?.availableMinutes ?? DEFAULT_AVAILABLE_MINUTES,
    };
  }, [prefsQuery.data]);

  const updatePrefs = trpc.user.updatePreferences.useMutation({
    onSuccess: () => utils.user.getPreferences.invalidate(),
  });

  const persistConfig = (hidden: Set<string>, availableMinutes: number) =>
    updatePrefs.mutate({
      dashboardWidgets: { hidden: Array.from(hidden), availableMinutes },
    });

  const isVisible = (id: string) => !config.hidden.has(id);
  const toggleWidget = (id: string) => {
    const next = new Set(config.hidden);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    persistConfig(next, config.availableMinutes);
  };
  const handleAvailableMinutesChange = (minutes: number) =>
    persistConfig(config.hidden, minutes);

  // ---- Energy check-in (real) ----
  const logEnergyMutation = trpc.energy.log.useMutation();
  const handleEnergyChange = (value: number) => {
    setEnergyLevel(value);
    setMoodModalOpen(true);
  };
  const handleSaveMoodNote = (note: string) => {
    if (energyLevel) {
      logEnergyMutation.mutate({ energyLevel, notes: note || undefined });
    }
  };

  // ---- Live clock ----
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const getGreeting = () => {
    const hour = currentTime.getHours();
    if (hour < 12) return { text: "Bonjour", icon: Sun };
    if (hour < 18) return { text: "Bon après-midi", icon: CloudSun };
    return { text: "Bonsoir", icon: Moon };
  };
  const greeting = getGreeting();
  const GreetingIcon = greeting.icon;
  const userName = session?.user?.name?.split(" ")[0] || "";

  // ---- Derived task/event/habit view ----
  const tasks = useMemo(() => {
    if (!tasksData) return [];
    return tasksData
      .filter((task) => {
        if (task.status === "DONE" || task.status === "CANCELLED") return true;
        if (!task.dueAt) return task.status === "IN_PROGRESS";
        const dueDate = new Date(task.dueAt);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate.getTime() <= today.getTime();
      })
      .map((task) => ({
        id: task.id,
        title: task.title,
        description: task.description,
        plannedDuration: task.plannedDuration,
        priority: task.priority,
        status: task.status,
        dueAt: task.dueAt ? new Date(task.dueAt) : null,
      }));
  }, [tasksData, today]);

  const pendingTasks = tasks.filter(
    (t) => t.status !== "DONE" && t.status !== "CANCELLED"
  );
  const currentTask =
    pendingTasks.find((t) => t.status === "IN_PROGRESS") || pendingTasks[0] || null;
  const nextTask = pendingTasks.find((t) => t.id !== currentTask?.id) || null;

  const completedTasks = tasks.filter((t) => t.status === "DONE").length;
  const totalTasks = tasks.length;

  const plannedMinutes = tasks
    .filter((t) => t.status !== "DONE")
    .reduce((acc, t) => acc + (t.plannedDuration || 30), 0);
  const completedMinutes = tasks
    .filter((t) => t.status === "DONE")
    .reduce((acc, t) => acc + (t.plannedDuration || 30), 0);

  const meetings = eventsData?.filter((e) => !e.isAllDay) || [];
  const meetingMinutes = meetings.reduce((acc, e) => {
    const start = new Date(e.startAt);
    const end = new Date(e.endAt);
    return acc + Math.round((end.getTime() - start.getTime()) / 60000);
  }, 0);

  const timelineEvents = useMemo(() => {
    if (!eventsData) return [];
    const now = new Date();
    return eventsData
      .filter((e) => new Date(e.endAt) > now)
      .map((e) => ({
        id: e.id,
        title: e.title,
        startAt: new Date(e.startAt),
        endAt: new Date(e.endAt),
        type: "event" as const,
      }))
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  }, [eventsData]);

  const habitsCompleted =
    habitsData?.filter((h) => {
      if (!h.logs || h.logs.length === 0) return false;
      return h.logs.some((log) => {
        const logDate = new Date(log.date);
        logDate.setHours(0, 0, 0, 0);
        return logDate.getTime() === today.getTime() && log.completed;
      });
    }).length || 0;
  const habitsTotal = habitsData?.filter((h) => h.isActive !== false).length || 0;

  // ---- Task mutations (real) ----
  const updateTaskMutation = trpc.task.update.useMutation({
    onSuccess: () => {
      utils.task.list.invalidate();
      utils.task.getTodayPriorities.invalidate();
    },
  });
  const handleCompleteTask = (taskId: string) =>
    updateTaskMutation.mutate({ id: taskId, status: "DONE" });
  const handleSkipTask = (taskId: string) =>
    updateTaskMutation.mutate({ id: taskId, status: "TODO" });
  const handleSelectTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    updateTaskMutation.mutate({ id: taskId, status: "IN_PROGRESS" });
  };

  const quickActions = [
    {
      label: "Nouvelle tâche",
      icon: Plus,
      onClick: () => openQuickCreate("task"),
      variant: "primary" as const,
    },
    { label: "Calendrier", icon: Calendar, onClick: () => router.push("/calendar") },
    { label: "Focus", icon: Target, onClick: () => router.push("/planner?focus=true") },
    { label: "Habitudes", icon: Flame, onClick: () => router.push("/habits") },
    { label: "Analytics", icon: BarChart3, onClick: () => router.push("/analytics") },
    { label: "Toutes les tâches", icon: ListChecks, onClick: () => router.push("/tasks") },
  ];

  return (
    <div className="flex flex-col h-full overflow-auto">
      {/* Header */}
      <header className="border-b bg-card px-4 py-4 md:px-6 md:py-5">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <GreetingIcon className="h-5 w-5 md:h-6 md:w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-bold">
                  {greeting.text}
                  {userName ? `, ${userName}` : ""} !
                </h1>
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground tabular-nums">
                    {format(currentTime, "HH:mm", { locale: fr })}
                  </span>
                  {" · "}
                  {format(currentTime, "EEEE d MMMM yyyy", { locale: fr })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden sm:block">
                <EnergyCheck value={energyLevel} onChange={handleEnergyChange} compact />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCustomizeOpen((o) => !o)}
                aria-expanded={customizeOpen}
              >
                <SlidersHorizontal className="h-4 w-4 mr-1.5" />
                Personnaliser
              </Button>
            </div>
          </div>
          <div className="sm:hidden mt-4">
            <EnergyCheck value={energyLevel} onChange={handleEnergyChange} />
          </div>

          {/* Customize panel — real persistence to UserPreferences */}
          {customizeOpen && (
            <div className="mt-4 rounded-xl border bg-background p-4 anim-fade-in">
              <p className="mb-3 text-sm font-medium text-muted-foreground">
                Widgets affichés
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {WIDGETS.map((w) => (
                  <label
                    key={w.id}
                    className="flex items-center justify-between rounded-lg border px-3 py-2"
                  >
                    <span className="text-sm">{w.label}</span>
                    <Switch
                      checked={isVisible(w.id)}
                      onCheckedChange={() => toggleWidget(w.id)}
                      disabled={updatePrefs.isPending}
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 p-4 md:p-6">
        <div className="max-w-6xl mx-auto space-y-6 md:space-y-8">
          {/* Workload */}
          {isVisible("workload") && (
            <div className="rounded-xl border bg-card p-4 md:p-5">
              <h3 className="text-sm font-medium text-muted-foreground mb-3">
                Charge de travail aujourd&apos;hui
              </h3>
              <WorkloadBar
                plannedMinutes={plannedMinutes}
                completedMinutes={completedMinutes}
                meetingMinutes={meetingMinutes}
                availableMinutes={config.availableMinutes}
                onAvailableMinutesChange={handleAvailableMinutesChange}
                editable
              />
            </div>
          )}

          {/* Stats — dashboard.getOverview */}
          {isVisible("stats") && (
            <StatStrip
              data={overviewQuery.data}
              isPending={overviewQuery.isPending}
              isError={overviewQuery.isError}
              onRetry={() => overviewQuery.refetch()}
            />
          )}

          {/* Main grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {isVisible("current") && (
                <CurrentTaskCard
                  task={
                    selectedTaskId
                      ? pendingTasks.find((t) => t.id === selectedTaskId) || currentTask
                      : currentTask
                  }
                  nextTask={nextTask}
                  allTasks={pendingTasks}
                  onComplete={handleCompleteTask}
                  onSkip={handleSkipTask}
                  onSelectTask={handleSelectTask}
                />
              )}
              {isVisible("overview") && (
                <DailyOverview
                  totalTasks={totalTasks}
                  completedTasks={completedTasks}
                  meetings={meetings.length}
                  focusTimeMinutes={plannedMinutes}
                  habitsCompleted={habitsCompleted}
                  habitsTotal={habitsTotal}
                />
              )}
              {isVisible("quickactions") && (
                <div className="rounded-xl border bg-card p-4 md:p-5">
                  <h3 className="text-sm font-medium text-muted-foreground mb-3">
                    Actions rapides
                  </h3>
                  <QuickActions actions={quickActions} />
                </div>
              )}
            </div>

            <div className="space-y-6">
              {isVisible("priorities") && (
                <PrioritiesCard
                  data={prioritiesQuery.data}
                  isPending={prioritiesQuery.isPending}
                  isError={prioritiesQuery.isError}
                  onRetry={() => prioritiesQuery.refetch()}
                  onAdd={() => openQuickCreate("task")}
                  onManage={() => router.push("/tasks")}
                />
              )}
              {isVisible("timeline") && (
                <div className="rounded-xl border bg-card p-4 md:p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-medium text-muted-foreground">À venir</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => router.push("/calendar")}
                      className="text-xs"
                    >
                      Voir tout
                      <ArrowRight className="h-3 w-3 ml-1" />
                    </Button>
                  </div>
                  {timelineEvents.length === 0 ? (
                    <EmptyState
                      icon={Calendar}
                      title="Aucun événement à venir"
                      description="Votre agenda est dégagé pour l'instant."
                      action={{
                        label: "Nouvel événement",
                        onClick: () => openQuickCreate("event"),
                        icon: Plus,
                      }}
                    />
                  ) : (
                    <MiniTimeline events={timelineEvents} />
                  )}
                </div>
              )}
              {isVisible("tips") && (
                <SmartTipsCard
                  completedTasks={completedTasks}
                  totalTasks={totalTasks}
                  meetingsCount={meetings.length}
                  meetingMinutes={meetingMinutes}
                  energyLevel={energyLevel}
                  habitsCompleted={habitsCompleted}
                  habitsTotal={habitsTotal}
                />
              )}
            </div>
          </div>
        </div>
      </main>

      {energyLevel && (
        <MoodModal
          isOpen={moodModalOpen}
          onClose={() => setMoodModalOpen(false)}
          energyLevel={energyLevel}
          onSaveNote={handleSaveMoodNote}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stats strip — dashboard.getOverview (real DailyStats aggregates)   */
/* ------------------------------------------------------------------ */

type OverviewData = RouterOutputs["dashboard"]["getOverview"];

function Delta({ value }: { value: number | null | undefined }) {
  if (value == null || value === 0) return null;
  const up = value > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs tabular-nums",
        up ? "text-green-500" : "text-red-500"
      )}
    >
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {Math.abs(value)}%
    </span>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  delta,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  delta?: number | null;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </div>
        <Delta value={delta} />
      </div>
      <p className="mt-3 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function StatStrip({
  data,
  isPending,
  isError,
  onRetry,
}: {
  data?: OverviewData;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  if (isPending) {
    return <StateView kind="loading" rows={1} className="[&_.skeleton]:h-24" />;
  }
  if (isError) {
    return (
      <StateView
        kind="error"
        onRetry={onRetry}
        error={{ description: "Impossible de charger les statistiques du jour." }}
      />
    );
  }
  if (!data) return null;
  const d = data;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatCard
        icon={CheckCircle2}
        label={`Tâches (${d.tasksCompleted}/${d.tasksPlanned})`}
        value={`${d.taskCompletionRate}%`}
        delta={d.percentChange?.tasks}
      />
      <StatCard
        icon={Clock}
        label="Focus"
        value={`${d.focusHours}h`}
        delta={d.percentChange?.hours}
      />
      <StatCard icon={Users} label="Réunions" value={`${d.meetingHours}h`} />
      <StatCard
        icon={BarChart3}
        label="Productivité"
        value={`${d.productivityScore}`}
        delta={d.percentChange?.productivity}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Priorities — task.getTodayPriorities (real)                        */
/* ------------------------------------------------------------------ */

type PrioritiesData = RouterOutputs["task"]["getTodayPriorities"];

const PRIORITY_DOT: Record<string, string> = {
  URGENT: "bg-red-500",
  HIGH: "bg-orange-500",
  MEDIUM: "bg-yellow-500",
  LOW: "bg-green-500",
};

function PrioritiesCard({
  data,
  isPending,
  isError,
  onRetry,
  onAdd,
  onManage,
}: {
  data?: PrioritiesData;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  onAdd: () => void;
  onManage: () => void;
}) {
  return (
    <div className="rounded-xl border bg-card p-4 md:p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-muted-foreground">
          Priorités du jour
          {data ? ` · max ${data.cap}` : ""}
        </h3>
        <Button variant="ghost" size="sm" onClick={onManage} className="text-xs">
          Gérer
          <ArrowRight className="h-3 w-3 ml-1" />
        </Button>
      </div>

      {isPending ? (
        <StateView kind="loading" rows={3} />
      ) : isError ? (
        <StateView kind="error" onRetry={onRetry} />
      ) : !data || data.tasks.length === 0 ? (
        <EmptyState
          icon={Target}
          title="Aucune priorité urgente"
          description="Rien d'urgent ou important prévu aujourd'hui."
          action={{ label: "Ajouter une tâche", onClick: onAdd, icon: Plus }}
        />
      ) : (
        <div className="space-y-2">
          {data.tasks.map((task) => (
            <div
              key={task.id}
              className="flex items-center gap-3 rounded-lg p-2 hover:bg-muted/50"
            >
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  PRIORITY_DOT[task.priority] ?? "bg-muted-foreground"
                )}
              />
              <span className="flex-1 truncate text-sm">{task.title}</span>
              {task.dueAt && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {format(new Date(task.dueAt), "HH:mm", { locale: fr })}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
