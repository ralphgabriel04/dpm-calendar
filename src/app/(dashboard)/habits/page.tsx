"use client";

import { useMemo } from "react";
import { Plus, Search, X, Flame, Target, Calendar, CalendarCheck } from "lucide-react";
import { format, startOfDay, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import { useHabitStore } from "@/stores/habit.store";
import { trpc } from "@/infrastructure/trpc/client";

// Components
import { HabitCard, HabitModal, type HabitFormData } from "@/features/habits/components";
import { Input } from "@/shared/components/ui/Input";
import { Button } from "@/shared/components/ui/Button";
import { StateView, EmptyState } from "@/shared/components/feedback";

export default function HabitsPage() {
  const { filters, setFilter, habitModalOpen, editingHabitId, openHabitModal, closeHabitModal } =
    useHabitStore();

  const utils = trpc.useUtils();

  // Habits + today status (real: streak & completedToday derived server-side from logs)
  const habitsQuery = trpc.habit.getTodayStatus.useQuery();
  const allHabits = useMemo(() => habitsQuery.data ?? [], [habitsQuery.data]);

  // Last 7 days per habit (real heatmap) — one source, feeds both cards & week stat.
  const today = startOfDay(new Date());
  const weekStart = subDays(today, 6);
  const heatmapResults = trpc.useQueries((t) =>
    allHabits.map((h) =>
      t.habit.getHeatmap({ habitId: h.id, startDate: weekStart, endDate: today })
    )
  );
  const heatmapByHabit = useMemo(() => {
    const map = new Map<string, { date: string; completed: boolean; count: number }[]>();
    allHabits.forEach((h, i) => {
      const data = heatmapResults[i]?.data;
      if (data) map.set(h.id, data);
    });
    return map;
  }, [allHabits, heatmapResults]);

  // Editing habit
  const { data: editingHabit } = trpc.habit.get.useQuery(
    { id: editingHabitId! },
    { enabled: !!editingHabitId }
  );

  // Mutations — invalidate the whole habit router so status + heatmaps refresh.
  const createHabitMutation = trpc.habit.create.useMutation({
    onSuccess: () => {
      utils.habit.invalidate();
      closeHabitModal();
    },
  });
  const updateHabitMutation = trpc.habit.update.useMutation({
    onSuccess: () => {
      utils.habit.invalidate();
      closeHabitModal();
    },
  });
  const deleteHabitMutation = trpc.habit.delete.useMutation({
    onSuccess: () => {
      utils.habit.invalidate();
      closeHabitModal();
    },
  });
  const logHabitMutation = trpc.habit.log.useMutation({
    onSuccess: () => utils.habit.invalidate(),
  });

  // Search filter
  const habits = useMemo(() => {
    if (!filters.search) return allHabits;
    const q = filters.search.toLowerCase();
    return allHabits.filter((h) => h.name.toLowerCase().includes(q));
  }, [allHabits, filters.search]);

  // Stats (real)
  const stats = useMemo(() => {
    const completed = allHabits.filter((h) => h.completedToday).length;
    const total = allHabits.length;
    const totalStreak = allHabits.reduce((sum, h) => sum + h.currentStreak, 0);
    const todayPct = total > 0 ? Math.round((completed / total) * 100) : 0;

    let doneDays = 0;
    let possibleDays = 0;
    for (const h of allHabits) {
      const arr = heatmapByHabit.get(h.id);
      if (arr) {
        possibleDays += arr.length;
        doneDays += arr.filter((d) => d.completed).length;
      }
    }
    const weekPct = possibleDays > 0 ? Math.round((doneDays / possibleDays) * 100) : 0;

    return { completed, total, totalStreak, todayPct, weekPct };
  }, [allHabits, heatmapByHabit]);

  // Handlers
  const handleCreateHabit = () => openHabitModal();
  const handleEditHabit = (habitId: string) => openHabitModal(habitId);
  const handleToggleHabit = (habitId: string, completed: boolean) => {
    logHabitMutation.mutate({ habitId, date: new Date(), completed });
  };
  const handleSubmitHabit = (data: HabitFormData) => {
    const mutationData = { ...data, goalId: data.goalId ?? undefined };
    if (editingHabitId) {
      updateHabitMutation.mutate({ id: editingHabitId, ...mutationData });
    } else {
      createHabitMutation.mutate(mutationData);
    }
  };
  const handleDeleteHabit = () => {
    if (editingHabitId) deleteHabitMutation.mutate({ id: editingHabitId });
  };

  const initialFormData = useMemo(() => {
    if (!editingHabit) return undefined;
    return {
      name: editingHabit.name,
      description: editingHabit.description ?? undefined,
      color: editingHabit.color ?? undefined,
      icon: editingHabit.icon ?? undefined,
      habitType: editingHabit.habitType as HabitFormData["habitType"],
      frequency: editingHabit.frequency as HabitFormData["frequency"],
      targetCount: editingHabit.targetCount,
      duration: editingHabit.duration ?? undefined,
      preferredTime: editingHabit.preferredTime ?? undefined,
      preferredDays: editingHabit.preferredDays ?? undefined,
      isProtected: editingHabit.isProtected,
      goalId: editingHabit.goalId ?? undefined,
    };
  }, [editingHabit]);

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <header className="flex items-center justify-between border-b bg-card px-4 py-3">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-semibold">Habitudes</h1>
          <div className="relative hidden md:block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher..."
              value={filters.search}
              onChange={(e) => setFilter("search", e.target.value)}
              className="pl-9 w-64"
            />
            {filters.search && (
              <button
                onClick={() => setFilter("search", "")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Effacer la recherche"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <Button onClick={handleCreateHabit} className="gap-1">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Nouvelle habitude</span>
        </Button>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 md:p-6">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* Stat cards (real) */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              icon={Target}
              tone="text-green-500 bg-green-500/10"
              value={`${stats.completed}/${stats.total}`}
              label="Aujourd'hui"
            />
            <StatCard
              icon={Flame}
              tone="text-orange-500 bg-orange-500/10"
              value={`${stats.totalStreak}`}
              label="Série combinée"
            />
            <StatCard
              icon={Calendar}
              tone="text-blue-500 bg-blue-500/10"
              value={`${stats.todayPct}%`}
              label="Taux du jour"
            />
            <StatCard
              icon={CalendarCheck}
              tone="text-primary bg-primary/10"
              value={`${stats.weekPct}%`}
              label="7 derniers jours"
            />
          </div>

          {/* Date */}
          <h2 className="text-base font-medium capitalize">
            {format(new Date(), "EEEE d MMMM", { locale: fr })}
          </h2>

          {/* Habits grid with loading / empty / error */}
          {habitsQuery.isPending ? (
            <StateView kind="loading" rows={4} className="[&_.skeleton]:h-20" />
          ) : habitsQuery.isError ? (
            <StateView kind="error" onRetry={() => habitsQuery.refetch()} />
          ) : habits.length === 0 ? (
            <EmptyState
              icon={Flame}
              title={filters.search ? "Aucune habitude trouvée" : "Aucune habitude"}
              description={
                filters.search
                  ? "Essayez un autre terme de recherche."
                  : "Créez votre première habitude pour commencer à suivre vos rituels."
              }
              action={
                filters.search
                  ? undefined
                  : { label: "Créer une habitude", onClick: handleCreateHabit, icon: Plus }
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
              {habits.map((habit) => (
                <HabitCard
                  key={habit.id}
                  habit={habit}
                  completedToday={habit.completedToday}
                  todayCount={habit.todayCount}
                  last7Days={heatmapByHabit.get(habit.id)}
                  onToggle={handleToggleHabit}
                  onEdit={handleEditHabit}
                  onDelete={(id) => deleteHabitMutation.mutate({ id })}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Habit Modal */}
      <HabitModal
        open={habitModalOpen}
        onOpenChange={(open) => {
          if (!open) closeHabitModal();
        }}
        initialData={initialFormData}
        onSubmit={handleSubmitHabit}
        onDelete={editingHabitId ? handleDeleteHabit : undefined}
        isLoading={createHabitMutation.isPending || updateHabitMutation.isPending}
        mode={editingHabitId ? "edit" : "create"}
      />
    </div>
  );
}

function StatCard({
  icon: Icon,
  tone,
  value,
  label,
}: {
  icon: React.ElementType;
  tone: string;
  value: string;
  label: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 items-center justify-center rounded-full ${tone}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-2xl font-bold tabular-nums">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </div>
    </div>
  );
}
