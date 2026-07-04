"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSession } from "next-auth/react";
import { trpc } from "@/infrastructure/trpc/client";
import {
  ACCENT_PRESETS,
  DEFAULT_ACCENT,
  applyAccent,
  effectiveAccent,
  type AccentPreset,
} from "@/shared/lib/accent";

interface AccentContextValue {
  /** current accent value: a preset id or a "#rrggbb" hex */
  accent: string;
  presets: readonly AccentPreset[];
  /** apply immediately + persist to UserPreferences (best-effort) */
  setAccent: (value: string) => void;
}

const AccentContext = createContext<AccentContextValue | null>(null);

/**
 * Applies the user's accent color at runtime (CSS vars) and exposes a setter
 * that persists to `UserPreferences.accentColor`.
 *
 * Public/unauthenticated pages (landing, login) simply render with the default
 * violet — the preferences query is gated on an authenticated session and any
 * error is swallowed, so this provider is safe to mount app-wide.
 */
export function AccentProvider({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const isAuthed = status === "authenticated";

  const prefsQuery = trpc.user.getPreferences.useQuery(undefined, {
    enabled: isAuthed,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const updatePrefs = trpc.user.updatePreferences.useMutation();

  const [accent, setAccentState] = useState<string>(DEFAULT_ACCENT);
  const serverAccent = prefsQuery.data?.accentColor ?? DEFAULT_ACCENT;

  // Apply whenever the server value changes (login, cross-device sync).
  useEffect(() => {
    const next = isAuthed ? effectiveAccent(serverAccent) : DEFAULT_ACCENT;
    applyAccent(next);
    setAccentState(next);
  }, [isAuthed, serverAccent]);

  const setAccent = useCallback(
    (value: string) => {
      applyAccent(value);
      setAccentState(value);
      if (isAuthed) {
        updatePrefs.mutate({ accentColor: value });
      }
    },
    [isAuthed, updatePrefs]
  );

  const ctx = useMemo<AccentContextValue>(
    () => ({ accent, presets: ACCENT_PRESETS, setAccent }),
    [accent, setAccent]
  );

  return <AccentContext.Provider value={ctx}>{children}</AccentContext.Provider>;
}

/** Read + change the current accent. Safe outside the provider (returns default). */
export function useAccent(): AccentContextValue {
  const ctx = useContext(AccentContext);
  if (ctx) return ctx;
  return {
    accent: DEFAULT_ACCENT,
    presets: ACCENT_PRESETS,
    setAccent: applyAccent,
  };
}
