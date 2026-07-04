"use client";

import { useState, useMemo } from "react";
import { Plus, Search, X, Target, TrendingUp, CheckCircle2, Filter, Link2, Check } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/infrastructure/trpc/client";

// Components
import { GoalCard, GoalModal, type GoalFormData } from "@/features/goals/components";
import { Input } from "@/shared/components/ui/Input";
import { Button } from "@/shared/components/ui/Button";
import { Modal } from "@/shared/components/ui/Modal";
import { StateView, EmptyState } from "@/shared/components/feedback";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/DropdownMenu";

type StatusFilter = "ALL" | "ACTIVE" | "COMPLETED" | "PAUSED";

export default function GoalsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [progressGoalId, setProgressGoalId] = useState<string | null>(null);
  const [progressValue, setProgressValue] = useState("");
  const [linkGoalId, setLinkGoalId] = useState<string | null>(null);

  const utils = trpc.useUtils();

  // Goals (real: includes linked habits + progressLogs)
  const goalsQuery = trpc.goal.list.useQuery({
    status: statusFilter === "ALL" ? undefined : (statusFilter as "ACTIVE" | "COMPLETED" | "PAUSED"),
    category: categoryFilter ?? undefined,
  });
  const goalsData = useMemo(() => goalsQuery.data ?? [], [goalsQuery.data]);

  const { data: categories } = trpc.goal.getCategories.useQuery();
  const { data: habitsForLink } = trpc.habit.list.useQuery({});

  const { data: editingGoal } = trpc.goal.get.useQuery(
    { id: editingGoalId! },
    { enabled: !!editingGoalId }
  );

  // Mutations
  const createGoalMutation = trpc.goal.create.useMutation({
    onSuccess: () => {
      utils.goal.invalidate();
      setModalOpen(false);
    },
    onError: (e) => toast.error("Échec de la création", { description: e.message }),
  });
  const updateGoalMutation = trpc.goal.update.useMutation({
    onSuccess: () => {
      utils.goal.invalidate();
      setModalOpen(false);
      setEditingGoalId(null);
    },
    onError: (e) => toast.error("Échec de la mise à jour", { description: e.message }),
  });
  const deleteGoalMutation = trpc.goal.delete.useMutation({
    onSuccess: () => {
      utils.goal.invalidate();
      setModalOpen(false);
      setEditingGoalId(null);
    },
  });
  const logProgressMutation = trpc.goal.logProgress.useMutation({
    onSuccess: () => {
      utils.goal.invalidate();
      toast.success("Progression enregistrée");
      setProgressGoalId(null);
      setProgressValue("");
    },
    onError: (e) => toast.error("Échec de l'enregistrement", { description: e.message }),
  });
  const linkHabitMutation = trpc.goal.linkHabit.useMutation({
    onSuccess: () => {
      utils.goal.invalidate();
      utils.habit.invalidate(); // habit.goalId changed
      toast.success("Habitude liée");
    },
    onError: (e) => toast.error("Échec de la liaison", { description: e.message }),
  });

  // Search filter (status/category are server-side)
  const goals = useMemo(() => {
    if (!search) return goalsData;
    const q = search.toLowerCase();
    return goalsData.filter((g) => g.title.toLowerCase().includes(q));
  }, [goalsData, search]);

  // Stats (real)
  const stats = useMemo(() => {
    const active = goalsData.filter((g) => g.status === "ACTIVE").length;
    const completed = goalsData.filter((g) => g.status === "COMPLETED").length;
    const totalProgress = goalsData.reduce(
      (sum, g) => sum + Math.min((g.currentValue / g.targetValue) * 100, 100),
      0
    );
    return {
      total: goalsData.length,
      active,
      completed,
      avgProgress: goalsData.length > 0 ? Math.round(totalProgress / goalsData.length) : 0,
    };
  }, [goalsData]);

  // Handlers
  const handleCreateGoal = () => {
    setEditingGoalId(null);
    setModalOpen(true);
  };
  const handleEditGoal = (goalId: string) => {
    setEditingGoalId(goalId);
    setModalOpen(true);
  };
  const handleToggleStatus = (goalId: string, status: string) => {
    updateGoalMutation.mutate({
      id: goalId,
      status: status as "ACTIVE" | "PAUSED" | "COMPLETED" | "ABANDONED",
    });
  };
  const handleSubmitGoal = (data: GoalFormData) => {
    if (editingGoalId) {
      updateGoalMutation.mutate({ id: editingGoalId, ...data });
    } else {
      createGoalMutation.mutate(data);
    }
  };
  const handleDeleteGoal = () => {
    if (editingGoalId) deleteGoalMutation.mutate({ id: editingGoalId });
  };
  const handleSaveProgress = () => {
    const value = Number(progressValue);
    if (!progressGoalId || Number.isNaN(value)) return;
    logProgressMutation.mutate({ goalId: progressGoalId, date: new Date(), value });
  };

  const initialFormData = useMemo(() => {
    if (!editingGoal) return undefined;
    return {
      title: editingGoal.title,
      description: editingGoal.description ?? undefined,
      category: editingGoal.category ?? undefined,
      targetType: editingGoal.targetType as GoalFormData["targetType"],
      targetValue: editingGoal.targetValue,
      unit: editingGoal.unit ?? undefined,
      startDate: editingGoal.startDate ? new Date(editingGoal.startDate) : undefined,
      endDate: editingGoal.endDate ? new Date(editingGoal.endDate) : undefined,
    };
  }, [editingGoal]);

  const statusOptions = [
    { value: "ALL", label: "Tous" },
    { value: "ACTIVE", label: "Actifs" },
    { value: "COMPLETED", label: "Complétés" },
    { value: "PAUSED", label: "En pause" },
  ];

  // Goal currently targeted by the link dialog (for already-linked detection).
  const linkGoal = goalsData.find((g) => g.id === linkGoalId);
  const linkedHabitIds = new Set((linkGoal?.habits ?? []).map((h) => h.id));

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <header className="flex items-center justify-between border-b bg-card px-4 py-3">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-semibold">Objectifs</h1>
          <div className="relative hidden md:block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 w-64"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Effacer la recherche"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1">
                <Filter className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {statusOptions.find((s) => s.value === statusFilter)?.label}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {statusOptions.map((option) => (
                <DropdownMenuItem
                  key={option.value}
                  onClick={() => setStatusFilter(option.value as StatusFilter)}
                >
                  {option.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {categories && categories.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  {categoryFilter || "Catégorie"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setCategoryFilter(null)}>Toutes</DropdownMenuItem>
                {categories.map((category) => (
                  <DropdownMenuItem key={category} onClick={() => setCategoryFilter(category)}>
                    {category}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <Button onClick={handleCreateGoal} className="gap-1">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Nouvel objectif</span>
          </Button>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 md:p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Stat cards (real) */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard icon={Target} tone="text-blue-500 bg-blue-500/10" value={`${stats.total}`} label="Objectifs" />
            <StatCard icon={TrendingUp} tone="text-orange-500 bg-orange-500/10" value={`${stats.active}`} label="En cours" />
            <StatCard icon={CheckCircle2} tone="text-green-500 bg-green-500/10" value={`${stats.completed}`} label="Complétés" />
            <StatCard icon={TrendingUp} tone="text-primary bg-primary/10" value={`${stats.avgProgress}%`} label="Progression moy." />
          </div>

          {/* Goals grid with loading / empty / error */}
          {goalsQuery.isPending ? (
            <StateView kind="loading" rows={3} className="[&_.skeleton]:h-32" />
          ) : goalsQuery.isError ? (
            <StateView kind="error" onRetry={() => goalsQuery.refetch()} />
          ) : goals.length === 0 ? (
            <EmptyState
              icon={Target}
              title={search ? "Aucun objectif trouvé" : "Aucun objectif"}
              description={
                search
                  ? "Essayez un autre terme de recherche."
                  : "Créez votre premier objectif SMART pour suivre votre progression."
              }
              action={
                search ? undefined : { label: "Créer un objectif", onClick: handleCreateGoal, icon: Plus }
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {goals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={{
                    ...goal,
                    startDate: goal.startDate ? new Date(goal.startDate) : null,
                    endDate: goal.endDate ? new Date(goal.endDate) : null,
                  }}
                  onEdit={handleEditGoal}
                  onDelete={(id) => deleteGoalMutation.mutate({ id })}
                  onToggleStatus={handleToggleStatus}
                  onLogProgress={(id) => {
                    setProgressGoalId(id);
                    setProgressValue("");
                  }}
                  onLinkHabit={(id) => setLinkGoalId(id)}
                  onClick={handleEditGoal}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Goal Modal */}
      <GoalModal
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open) {
            setModalOpen(false);
            setEditingGoalId(null);
          }
        }}
        initialData={initialFormData}
        onSubmit={handleSubmitGoal}
        onDelete={editingGoalId ? handleDeleteGoal : undefined}
        isLoading={createGoalMutation.isPending || updateGoalMutation.isPending}
        mode={editingGoalId ? "edit" : "create"}
        existingCategories={categories || []}
      />

      {/* Log progress dialog (goal.logProgress) */}
      <Modal
        open={!!progressGoalId}
        onOpenChange={(open) => {
          if (!open) setProgressGoalId(null);
        }}
        title="Ajouter une progression"
        className="max-w-sm"
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Valeur à ajouter</label>
            <Input
              type="number"
              inputMode="decimal"
              autoFocus
              value={progressValue}
              onChange={(e) => setProgressValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSaveProgress()}
              placeholder="ex : 1"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setProgressGoalId(null)}>
              Annuler
            </Button>
            <Button
              onClick={handleSaveProgress}
              disabled={logProgressMutation.isPending || progressValue.trim() === ""}
            >
              Enregistrer
            </Button>
          </div>
        </div>
      </Modal>

      {/* Link habit dialog (goal.linkHabit) */}
      <Modal
        open={!!linkGoalId}
        onOpenChange={(open) => {
          if (!open) setLinkGoalId(null);
        }}
        title="Lier une habitude"
        className="max-w-md"
      >
        {!habitsForLink || habitsForLink.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Aucune habitude disponible. Créez d&apos;abord une habitude.
          </p>
        ) : (
          <div className="max-h-80 space-y-1 overflow-auto">
            {habitsForLink.map((habit) => {
              const linked = linkedHabitIds.has(habit.id);
              return (
                <div
                  key={habit.id}
                  className="flex items-center justify-between rounded-lg border px-3 py-2"
                >
                  <span className="truncate text-sm">{habit.name}</span>
                  {linked ? (
                    <span className="inline-flex items-center gap-1 text-xs text-green-500">
                      <Check className="h-3.5 w-3.5" /> Liée
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={linkHabitMutation.isPending}
                      onClick={() =>
                        linkGoalId &&
                        linkHabitMutation.mutate({ goalId: linkGoalId, habitId: habit.id })
                      }
                    >
                      <Link2 className="mr-1 h-3.5 w-3.5" /> Lier
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Modal>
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
