"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, CheckCircle2, XCircle } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Button } from "@/shared/components/ui/Button";
import { Input } from "@/shared/components/ui/Input";
import { Textarea } from "@/shared/components/ui/Textarea";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/shared/components/ui/Select";
import { Switch } from "@/shared/components/ui/Switch";
import { cn } from "@/shared/lib/utils";
import type {
  RuleFormData,
  ConditionOperator,
  ActionType,
} from "@/features/intelligence/types";

/** Read-only execution row (RuleExecution). */
export interface RuleExecutionRow {
  id: string;
  success: boolean;
  message: string | null;
  triggeredBy: string | null;
  executedAt: Date | string;
}

export interface RuleBuilderProps {
  initialData?: Partial<RuleFormData>;
  onSubmit: (data: RuleFormData) => void;
  onCancel?: () => void;
  onDelete?: () => void;
  isLoading?: boolean;
  mode: "create" | "edit";
  /** When it flips true, the form re-initialises (used by the modal). */
  resetSignal?: boolean;
  /** Recent executions (edit mode) — real RuleExecution rows. */
  executions?: RuleExecutionRow[];
}

const defaultData: RuleFormData = {
  name: "",
  description: "",
  ruleType: "CONDITIONAL",
  triggerType: "MANUAL",
  conditions: [],
  actions: [],
  priority: 0,
  isActive: true,
};

const conditionFields = [
  { value: "title", label: "Titre de l'événement" },
  { value: "time", label: "Heure" },
  { value: "dayType", label: "Type de jour" },
  { value: "duration", label: "Durée" },
  { value: "calendar", label: "Calendrier" },
];

const conditionOperators = [
  { value: "equals", label: "Égal à" },
  { value: "contains", label: "Contient" },
  { value: "gt", label: "Supérieur à" },
  { value: "lt", label: "Inférieur à" },
  { value: "gte", label: "Supérieur ou égal" },
  { value: "lte", label: "Inférieur ou égal" },
];

const actionTypes = [
  { value: "block_time", label: "Bloquer du temps" },
  { value: "add_break", label: "Ajouter une pause" },
  { value: "reschedule", label: "Replanifier" },
  { value: "notify", label: "Notifier" },
  { value: "auto_decline", label: "Refuser automatiquement" },
];

/**
 * Visual If/Then rule builder — trigger + conditions + actions, mapped 1:1 to
 * the real `Rule` JSON (rule.create / rule.update). Rendered inline on the
 * Automations "Builder" tab and inside RuleModal.
 */
export function RuleBuilder({
  initialData,
  onSubmit,
  onCancel,
  onDelete,
  isLoading,
  mode,
  resetSignal,
  executions,
}: RuleBuilderProps) {
  const [formData, setFormData] = useState<RuleFormData>(defaultData);

  useEffect(() => {
    setFormData(initialData ? { ...defaultData, ...initialData } : defaultData);
  }, [initialData, resetSignal]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    onSubmit(formData);
  };

  const addCondition = () =>
    setFormData((f) => ({
      ...f,
      conditions: [...f.conditions, { field: "title", operator: "contains", value: "" }],
    }));
  const updateCondition = (
    index: number,
    updates: { field?: string; operator?: ConditionOperator; value?: unknown }
  ) =>
    setFormData((f) => {
      const conditions = [...f.conditions];
      conditions[index] = { ...conditions[index], ...updates };
      return { ...f, conditions };
    });
  const removeCondition = (index: number) =>
    setFormData((f) => ({ ...f, conditions: f.conditions.filter((_, i) => i !== index) }));

  const addAction = () =>
    setFormData((f) => ({ ...f, actions: [...f.actions, { type: "notify", params: {} }] }));
  const updateAction = (
    index: number,
    updates: { type?: ActionType; params?: Record<string, unknown> }
  ) =>
    setFormData((f) => {
      const actions = [...f.actions];
      actions[index] = { ...actions[index], ...updates };
      return { ...f, actions };
    });
  const removeAction = (index: number) =>
    setFormData((f) => ({ ...f, actions: f.actions.filter((_, i) => i !== index) }));

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic info */}
      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium">Nom *</label>
          <Input
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Ex: Protection temps de focus"
            className="mt-1"
          />
        </div>

        <div>
          <label className="text-sm font-medium">Description</label>
          <Textarea
            value={formData.description || ""}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Description de la règle..."
            className="mt-1"
            rows={2}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium">Type de règle</label>
            <Select
              value={formData.ruleType}
              onValueChange={(value) =>
                setFormData({ ...formData, ruleType: value as RuleFormData["ruleType"] })
              }
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PROTECTION">Protection</SelectItem>
                <SelectItem value="AUTO_SCHEDULE">Auto-planification</SelectItem>
                <SelectItem value="BREAK">Pause</SelectItem>
                <SelectItem value="CONDITIONAL">Conditionnel</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-sm font-medium">Déclencheur (IF)</label>
            <Select
              value={formData.triggerType}
              onValueChange={(value) =>
                setFormData({ ...formData, triggerType: value as RuleFormData["triggerType"] })
              }
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="EVENT_CREATED">Création d&apos;événement</SelectItem>
                <SelectItem value="EVENT_UPDATED">Modification d&apos;événement</SelectItem>
                <SelectItem value="TIME_BASED">Horaire</SelectItem>
                <SelectItem value="MANUAL">Manuel</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {formData.triggerType === "TIME_BASED" && (
          <div>
            <label className="text-sm font-medium">Horaire (cron)</label>
            <Input
              value={formData.schedule || ""}
              onChange={(e) => setFormData({ ...formData, schedule: e.target.value })}
              placeholder="Ex: 0 9 * * 1-5 (9h du lundi au vendredi)"
              className="mt-1"
            />
          </div>
        )}

        <div>
          <label className="text-sm font-medium">Priorité</label>
          <Input
            type="number"
            min={0}
            max={100}
            value={formData.priority}
            onChange={(e) =>
              setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })
            }
            className="mt-1 w-32"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Plus la priorité est élevée, plus la règle s&apos;exécute en premier
          </p>
        </div>
      </div>

      {/* Conditions (IF) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium">Conditions (IF)</label>
          <Button type="button" variant="outline" size="sm" onClick={addCondition}>
            <Plus className="h-4 w-4 mr-1" />
            Ajouter
          </Button>
        </div>
        <div className="space-y-2">
          {formData.conditions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucune condition — la règle s&apos;appliquera toujours
            </p>
          ) : (
            formData.conditions.map((condition, index) => (
              <div key={index} className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
                <Select
                  value={condition.field}
                  onValueChange={(value) => updateCondition(index, { field: value })}
                >
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {conditionFields.map((field) => (
                      <SelectItem key={field.value} value={field.value}>
                        {field.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={condition.operator}
                  onValueChange={(value) =>
                    updateCondition(index, { operator: value as ConditionOperator })
                  }
                >
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {conditionOperators.map((op) => (
                      <SelectItem key={op.value} value={op.value}>
                        {op.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Input
                  value={String(condition.value || "")}
                  onChange={(e) => updateCondition(index, { value: e.target.value })}
                  placeholder="Valeur"
                  className="flex-1 min-w-[8rem]"
                />

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeCondition(index)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Actions (THEN) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium">Actions (THEN)</label>
          <Button type="button" variant="outline" size="sm" onClick={addAction}>
            <Plus className="h-4 w-4 mr-1" />
            Ajouter
          </Button>
        </div>
        <div className="space-y-2">
          {formData.actions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune action définie</p>
          ) : (
            formData.actions.map((action, index) => (
              <div key={index} className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
                <Select
                  value={action.type}
                  onValueChange={(value) => updateAction(index, { type: value as ActionType })}
                >
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {actionTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {(action.type === "block_time" || action.type === "add_break") && (
                  <Input
                    type="number"
                    min={5}
                    value={String(action.params?.duration || 30)}
                    onChange={(e) =>
                      updateAction(index, {
                        params: { ...action.params, duration: parseInt(e.target.value) },
                      })
                    }
                    placeholder="Durée (min)"
                    className="w-32"
                  />
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeAction(index)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Active switch */}
      <div className="flex items-center justify-between border-t pt-4">
        <div>
          <p className="text-sm font-medium">Règle active</p>
          <p className="text-xs text-muted-foreground">
            Désactiver pour mettre la règle en pause
          </p>
        </div>
        <Switch
          checked={formData.isActive}
          onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
        />
      </div>

      {/* Recent executions (edit mode) */}
      {mode === "edit" && executions && executions.length > 0 && (
        <div className="border-t pt-4">
          <p className="mb-2 text-sm font-medium">Exécutions récentes</p>
          <ul className="space-y-1">
            {executions.slice(0, 8).map((ex) => (
              <li key={ex.id} className="flex items-center gap-2 text-xs">
                {ex.success ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-green-500" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 shrink-0 text-red-500" />
                )}
                <span className="text-muted-foreground tabular-nums">
                  {format(new Date(ex.executedAt), "d MMM HH:mm", { locale: fr })}
                </span>
                <span className={cn("truncate", !ex.success && "text-red-500")}>
                  {ex.message ?? (ex.success ? "OK" : "Échec")}
                </span>
                <span className="ml-auto shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  {ex.triggeredBy ?? "auto"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Footer actions */}
      <div className="flex justify-between pt-4">
        {onDelete && mode === "edit" ? (
          <Button type="button" variant="destructive" onClick={onDelete}>
            Supprimer
          </Button>
        ) : (
          <div />
        )}
        <div className="flex gap-2">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Annuler
            </Button>
          )}
          <Button type="submit" disabled={isLoading || !formData.name.trim()}>
            {mode === "create" ? "Créer la règle" : "Enregistrer"}
          </Button>
        </div>
      </div>
    </form>
  );
}
