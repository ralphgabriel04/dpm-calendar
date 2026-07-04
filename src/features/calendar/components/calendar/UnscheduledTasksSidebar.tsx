"use client";

import { ListTodo, Plus } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { DraggableTaskMini } from "./DraggableTaskMini";
import { trpc } from "@/infrastructure/trpc/client";
import { useUIStore } from "@/stores/ui.store";
import { StateView, EmptyState } from "@/shared/components/feedback";

interface UnscheduledTasksSidebarProps {
  className?: string;
  isCollapsed?: boolean;
}

/**
 * Unscheduled tasks panel (Wave 4.2). Real data via `task.getUnscheduled`;
 * each row is a `DraggableTaskMini` (drag source, ready for Wave 4.4 scheduling).
 * "Nouvelle tâche" routes to the global CreateModalHost. No mock, no localStorage.
 */
export function UnscheduledTasksSidebar({
  className,
  isCollapsed = false,
}: UnscheduledTasksSidebarProps) {
  const openQuickCreate = useUIStore((s) => s.openQuickCreate);
  const { data: tasks, isPending, isError, refetch } =
    trpc.task.getUnscheduled.useQuery();

  const count = tasks?.length ?? 0;

  if (isCollapsed) {
    return (
      <div
        className={cn(
          "flex flex-col items-center gap-2 border-l bg-card py-4",
          className
        )}
      >
        <div className="relative text-muted-foreground" title="Tâches à planifier">
          <ListTodo className="h-4 w-4" />
          {count > 0 && (
            <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-medium text-primary-foreground tabular-nums">
              {count}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("border-l bg-card flex flex-col", className)}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2 p-3 border-b">
        <div className="flex items-center gap-2">
          <ListTodo className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-semibold text-sm">Tâches à planifier</h3>
        </div>
        <button
          onClick={() => openQuickCreate("task")}
          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Nouvelle tâche"
          title="Nouvelle tâche"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Count */}
      {!isPending && !isError && (
        <div className="px-3 py-2 text-xs text-muted-foreground border-b">
          {count} tâche{count > 1 ? "s" : ""} non planifiée{count > 1 ? "s" : ""}
        </div>
      )}

      {/* List with loading / empty / error */}
      <div className="flex-1 overflow-auto p-3">
        {isPending ? (
          <StateView kind="loading" rows={4} />
        ) : isError ? (
          <StateView kind="error" onRetry={() => refetch()} />
        ) : count === 0 ? (
          <EmptyState
            icon={ListTodo}
            title="Aucune tâche à planifier"
            description="Toutes vos tâches sont planifiées, ou créez-en une nouvelle."
            action={{
              label: "Nouvelle tâche",
              onClick: () => openQuickCreate("task"),
              icon: Plus,
            }}
          />
        ) : (
          <div className="space-y-2">
            {tasks!.map((task) => (
              <DraggableTaskMini
                key={task.id}
                task={{
                  id: task.id,
                  title: task.title,
                  priority: task.priority,
                  status: task.status,
                  plannedDuration: task.plannedDuration,
                  dueAt: task.dueAt,
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Help text */}
      {!isError && (
        <div className="p-3 border-t bg-muted/30">
          <p className="text-xs text-muted-foreground text-center">
            Glissez une tâche sur le calendrier pour la planifier
          </p>
        </div>
      )}
    </div>
  );
}
