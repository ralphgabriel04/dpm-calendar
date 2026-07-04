import { cn } from "@/shared/lib/utils";

/**
 * Loading placeholder. Uses the global `.skeleton` shimmer utility.
 * Compose several to mirror the final content's structure (never a bare spinner
 * on a full page — see MIGRATION_DESIGN_MATRIX §6).
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("skeleton", className)} {...props} />;
}
