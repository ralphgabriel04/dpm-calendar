"use client";

import { type LucideIcon } from "lucide-react";
import { Skeleton } from "./Skeleton";
import { EmptyState, type EmptyStateProps } from "./EmptyState";
import { ErrorState, type ErrorStateProps } from "./ErrorState";

/**
 * Single entry point mirroring the prototype's `StateView` (app-states.jsx):
 * pick a `kind` and get a consistent loading / empty / error surface. Feed it
 * React Query flags so pages don't hand-roll their own branches.
 *
 * Usage:
 *   const q = trpc.task.list.useQuery();
 *   if (q.isPending) return <StateView kind="loading" />;
 *   if (q.isError)   return <StateView kind="error" onRetry={q.refetch} />;
 *   if (!q.data.length) return <StateView kind="empty" empty={{ title: "…" }} />;
 */
export type StateKind = "loading" | "empty" | "error";

interface StateViewProps {
  kind: StateKind;
  /** number of skeleton rows for kind="loading" */
  rows?: number;
  empty?: EmptyStateProps & { icon?: LucideIcon };
  error?: ErrorStateProps;
  onRetry?: () => void;
  className?: string;
}

export function StateView({
  kind,
  rows = 5,
  empty,
  error,
  onRetry,
  className,
}: StateViewProps) {
  if (kind === "loading") {
    return (
      <div className={className} aria-busy="true" aria-live="polite">
        <div className="space-y-3">
          {Array.from({ length: rows }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }
  if (kind === "error") {
    return <ErrorState {...error} onRetry={onRetry ?? error?.onRetry} className={className} />;
  }
  return (
    <EmptyState
      title={empty?.title ?? "Rien à afficher"}
      description={empty?.description}
      icon={empty?.icon}
      action={empty?.action}
      secondaryAction={empty?.secondaryAction}
      className={className}
    />
  );
}
