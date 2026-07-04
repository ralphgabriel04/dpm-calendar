"use client";

import { Modal } from "@/shared/components/ui/Modal";
import { RuleBuilder, type RuleExecutionRow } from "./RuleBuilder";
import type { RuleFormData } from "@/features/intelligence/types";

// Re-export for backwards compatibility
export type {
  RuleFormData,
  ConditionOperator,
  ActionType,
  Condition,
  Action,
} from "@/features/intelligence/types";

interface RuleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: Partial<RuleFormData>;
  onSubmit: (data: RuleFormData) => void;
  onDelete?: () => void;
  isLoading?: boolean;
  mode: "create" | "edit";
  executions?: RuleExecutionRow[];
}

/** Modal shell around the shared RuleBuilder (single source of truth). */
export function RuleModal({
  open,
  onOpenChange,
  initialData,
  onSubmit,
  onDelete,
  isLoading,
  mode,
  executions,
}: RuleModalProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={mode === "create" ? "Nouvelle règle" : "Modifier la règle"}
      className="max-w-2xl max-h-[90vh] overflow-y-auto"
    >
      <RuleBuilder
        initialData={initialData}
        onSubmit={onSubmit}
        onCancel={() => onOpenChange(false)}
        onDelete={onDelete}
        isLoading={isLoading}
        mode={mode}
        resetSignal={open}
        executions={executions}
      />
    </Modal>
  );
}
