"use client";

import { useMemo, useState } from "react";
import { Plus, Search, X, Shield, Zap, BookTemplate, Filter, Wand2, List } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/infrastructure/trpc/client";
import { cn } from "@/shared/lib/utils";
import {
  RuleCard,
  RuleModal,
  RuleBuilder,
  type RuleFormData,
} from "@/features/intelligence/components/rules";
import { Input } from "@/shared/components/ui/Input";
import { Button } from "@/shared/components/ui/Button";
import { StateView, EmptyState } from "@/shared/components/feedback";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/DropdownMenu";

type TypeFilter = "ALL" | "PROTECTION" | "AUTO_SCHEDULE" | "BREAK" | "CONDITIONAL";
type Tab = "rules" | "builder";

export default function AutomationsPage() {
  const [tab, setTab] = useState<Tab>("rules");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [showInactive, setShowInactive] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [builderInitial, setBuilderInitial] = useState<Partial<RuleFormData> | undefined>();
  const [builderReset, setBuilderReset] = useState(false);

  const utils = trpc.useUtils();

  const rulesQuery = trpc.rule.list.useQuery({
    ruleType: typeFilter === "ALL" ? undefined : typeFilter,
    isActive: showInactive ? undefined : true,
  });
  const { data: templates } = trpc.rule.getTemplates.useQuery();
  const { data: editingRule } = trpc.rule.get.useQuery(
    { id: editingRuleId! },
    { enabled: !!editingRuleId }
  );

  const invalidate = () => utils.rule.invalidate();

  const createRuleMutation = trpc.rule.create.useMutation({
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      toast.success("Règle créée");
    },
    onError: (e) => toast.error("Échec de la création", { description: e.message }),
  });
  const updateRuleMutation = trpc.rule.update.useMutation({
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      setEditingRuleId(null);
      toast.success("Règle mise à jour");
    },
    onError: (e) => toast.error("Échec de la mise à jour", { description: e.message }),
  });
  const deleteRuleMutation = trpc.rule.delete.useMutation({
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      setEditingRuleId(null);
      toast.success("Règle supprimée");
    },
  });
  const toggleRuleMutation = trpc.rule.toggle.useMutation({ onSuccess: invalidate });
  const executeRuleMutation = trpc.rule.execute.useMutation({
    onSuccess: () => {
      invalidate();
      toast.success("Règle exécutée");
    },
    onError: (e) => toast.error("Échec de l'exécution", { description: e.message }),
  });

  const rules = useMemo(() => {
    const all = rulesQuery.data ?? [];
    if (!search) return all;
    const q = search.toLowerCase();
    return all.filter((r) => r.name.toLowerCase().includes(q));
  }, [rulesQuery.data, search]);

  const stats = useMemo(() => {
    const all = rulesQuery.data ?? [];
    return {
      total: all.length,
      active: all.filter((r) => r.isActive).length,
      executions: all.reduce((sum, r) => sum + r.triggerCount, 0),
    };
  }, [rulesQuery.data]);

  const handleCreateRule = () => {
    setEditingRuleId(null);
    setModalOpen(true);
  };
  const handleEditRule = (ruleId: string) => {
    setEditingRuleId(ruleId);
    setModalOpen(true);
  };
  const handleSubmitRule = (data: RuleFormData) => {
    if (editingRuleId) updateRuleMutation.mutate({ id: editingRuleId, ...data });
    else createRuleMutation.mutate(data);
  };
  const handleDeleteRule = () => {
    if (editingRuleId) deleteRuleMutation.mutate({ id: editingRuleId });
  };

  const templateToForm = (t: NonNullable<typeof templates>[number]): Partial<RuleFormData> => ({
    name: t.name,
    description: t.description,
    ruleType: t.ruleType as RuleFormData["ruleType"],
    triggerType: t.triggerType as RuleFormData["triggerType"],
    conditions: t.conditions as RuleFormData["conditions"],
    actions: t.actions as RuleFormData["actions"],
    priority: 0,
    isActive: true,
  });

  // "Règles" tab: apply template immediately.
  const handleUseTemplate = (t: NonNullable<typeof templates>[number]) => {
    createRuleMutation.mutate({
      ...templateToForm(t),
      name: t.name,
    } as RuleFormData);
    setShowTemplates(false);
  };

  // "Builder" tab: prefill the inline builder from a template.
  const handlePrefillBuilder = (t: NonNullable<typeof templates>[number]) => {
    setBuilderInitial(templateToForm(t));
    setBuilderReset((v) => !v);
  };

  const editInitial = useMemo<Partial<RuleFormData> | undefined>(() => {
    if (!editingRule) return undefined;
    return {
      name: editingRule.name,
      description: editingRule.description ?? undefined,
      ruleType: editingRule.ruleType as RuleFormData["ruleType"],
      triggerType: editingRule.triggerType as RuleFormData["triggerType"],
      schedule: editingRule.schedule ?? undefined,
      dayTypes: editingRule.dayTypes ?? undefined,
      conditions: (editingRule.conditions as unknown as RuleFormData["conditions"]) || [],
      actions: (editingRule.actions as unknown as RuleFormData["actions"]) || [],
      priority: editingRule.priority,
      isActive: editingRule.isActive,
    };
  }, [editingRule]);

  const typeOptions = [
    { value: "ALL", label: "Tous les types" },
    { value: "PROTECTION", label: "Protection" },
    { value: "AUTO_SCHEDULE", label: "Auto-planification" },
    { value: "BREAK", label: "Pause" },
    { value: "CONDITIONAL", label: "Conditionnel" },
  ];

  return (
    <div className="flex h-full flex-col">
      {/* Header + tabs */}
      <header className="flex flex-col gap-3 border-b bg-card px-4 py-3 md:px-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-lg font-semibold">Automations</h1>
          {tab === "rules" && (
            <div className="flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1">
                    <Filter className="h-4 w-4" />
                    <span className="hidden sm:inline">
                      {typeOptions.find((t) => t.value === typeFilter)?.label}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {typeOptions.map((o) => (
                    <DropdownMenuItem key={o.value} onClick={() => setTypeFilter(o.value as TypeFilter)}>
                      {o.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu open={showTemplates} onOpenChange={setShowTemplates}>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1">
                    <BookTemplate className="h-4 w-4" />
                    <span className="hidden sm:inline">Templates</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  {templates?.map((t) => (
                    <DropdownMenuItem
                      key={t.id}
                      onClick={() => handleUseTemplate(t)}
                      className="flex-col items-start"
                    >
                      <span className="font-medium">{t.name}</span>
                      <span className="text-xs text-muted-foreground">{t.description}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <Button onClick={handleCreateRule} className="gap-1">
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Nouvelle règle</span>
              </Button>
            </div>
          )}
        </div>

        {/* Tab switcher */}
        <div className="flex w-fit rounded-lg border bg-muted p-0.5">
          {(
            [
              { key: "rules", label: "Règles", icon: List },
              { key: "builder", label: "Builder If/Then", icon: Wand2 },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium transition-colors",
                tab === t.key
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-auto p-4 md:p-6">
        {tab === "rules" ? (
          <div className="mx-auto max-w-5xl space-y-6">
            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              <StatCard icon={Shield} tone="text-blue-500 bg-blue-500/10" value={stats.total} label="Règles" />
              <StatCard icon={Zap} tone="text-green-500 bg-green-500/10" value={stats.active} label="Actives" />
              <StatCard icon={Zap} tone="text-primary bg-primary/10" value={stats.executions} label="Exécutions" />
            </div>

            {/* Search + inactive toggle */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[12rem]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher une règle..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
                {search && (
                  <button
                    onClick={() => setSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label="Effacer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={showInactive}
                  onChange={(e) => setShowInactive(e.target.checked)}
                  className="rounded"
                />
                Inclure les inactives
              </label>
            </div>

            {/* List */}
            {rulesQuery.isPending ? (
              <StateView kind="loading" rows={4} className="[&_.skeleton]:h-20" />
            ) : rulesQuery.isError ? (
              <StateView kind="error" onRetry={() => rulesQuery.refetch()} />
            ) : rules.length === 0 ? (
              <EmptyState
                icon={Shield}
                title={search ? "Aucune règle trouvée" : "Aucune règle"}
                description={
                  search
                    ? "Essayez un autre terme."
                    : "Créez une règle pour automatiser votre calendrier, ou partez d'un template."
                }
                action={search ? undefined : { label: "Nouvelle règle", onClick: handleCreateRule, icon: Plus }}
                secondaryAction={search ? undefined : { label: "Builder", onClick: () => setTab("builder") }}
              />
            ) : (
              <div className="space-y-3">
                {rules.map((rule) => (
                  <RuleCard
                    key={rule.id}
                    rule={{
                      ...rule,
                      lastTriggeredAt: rule.lastTriggeredAt ? new Date(rule.lastTriggeredAt) : null,
                    }}
                    onEdit={handleEditRule}
                    onDelete={(id) => deleteRuleMutation.mutate({ id })}
                    onToggle={(id) => toggleRuleMutation.mutate({ id })}
                    onExecute={(id) => executeRuleMutation.mutate({ id })}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Builder tab */
          <div className="mx-auto max-w-2xl space-y-6">
            <div>
              <h2 className="text-base font-semibold">Construire une règle « If / Then »</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Définissez un déclencheur, des conditions (IF) et des actions (THEN).
                Partez d&apos;un template ou créez de zéro — enregistré comme une règle réelle.
              </p>
            </div>

            {/* Template quick-start */}
            {templates && templates.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {templates.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => handlePrefillBuilder(t)}
                    className="rounded-full border bg-card px-3 py-1 text-sm text-muted-foreground hover:text-foreground"
                    title={t.description}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}

            <div className="rounded-xl border bg-card p-4 md:p-5">
              <RuleBuilder
                key={builderReset ? "b1" : "b0"}
                mode="create"
                initialData={builderInitial}
                onSubmit={(data) => {
                  createRuleMutation.mutate(data, {
                    onSuccess: () => setTab("rules"),
                  });
                }}
                isLoading={createRuleMutation.isPending}
              />
            </div>
          </div>
        )}
      </div>

      {/* Edit/create modal (Règles tab) */}
      <RuleModal
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open) {
            setModalOpen(false);
            setEditingRuleId(null);
          }
        }}
        initialData={editInitial}
        onSubmit={handleSubmitRule}
        onDelete={editingRuleId ? handleDeleteRule : undefined}
        isLoading={createRuleMutation.isPending || updateRuleMutation.isPending}
        mode={editingRuleId ? "edit" : "create"}
        executions={editingRule?.executions?.map((ex) => ({
          id: ex.id,
          success: ex.success,
          message: ex.message,
          triggeredBy: ex.triggeredBy,
          executedAt: ex.executedAt,
        }))}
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
  value: number;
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
