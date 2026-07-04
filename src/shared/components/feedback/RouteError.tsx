"use client";

import { useEffect } from "react";
import { ErrorState } from "./ErrorState";

/**
 * Drop-in body for a Next.js segment `error.tsx`:
 *
 *   "use client";
 *   import { RouteError } from "@/shared/components/feedback";
 *   export default RouteError;
 *
 * Renders the standard error surface and wires the framework `reset()` to retry.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface for observability; replace with real logger when available.
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <ErrorState onRetry={reset} />
    </div>
  );
}
