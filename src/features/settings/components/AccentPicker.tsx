"use client";

import { Check, Plus } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { useAccent } from "@/shared/components/theme/AccentProvider";
import { isPresetId } from "@/shared/lib/accent";

/**
 * Accent color picker (Wave 6.1) — wired to the real accent system from Wave 0
 * (`useAccent` → persists to `UserPreferences.accentColor` via
 * `user.updatePreferences`). Presets + a native custom-color swatch. No mock,
 * no localStorage: `setAccent` applies CSS vars immediately and saves server-side.
 */
export function AccentPicker({ customLabel }: { customLabel: string }) {
  const { accent, presets, setAccent } = useAccent();
  const isCustom = !isPresetId(accent);
  const customHex = isCustom ? accent : "#8b5cf6";

  const swatchBase =
    "relative flex h-9 w-9 items-center justify-center rounded-full transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const ringOn = "ring-2 ring-offset-2 ring-offset-card";

  const activeLabel = isCustom
    ? customLabel
    : presets.find((p) => p.id === accent)?.label ?? "";

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {presets.map((p) => {
        const on = accent === p.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => setAccent(p.id)}
            title={p.label}
            aria-label={p.label}
            aria-pressed={on}
            className={cn(swatchBase, on && ringOn)}
            style={{
              background: p.swatch,
              boxShadow: on ? `0 0 0 2px ${p.swatch}` : undefined,
            }}
          >
            {on ? <Check className="h-4 w-4 text-white" strokeWidth={3} /> : null}
          </button>
        );
      })}

      <span className="mx-0.5 h-7 w-px bg-border" />

      {/* Custom color — native picker behind a round swatch */}
      <label
        title={customLabel}
        aria-label={customLabel}
        className={cn(
          swatchBase,
          "cursor-pointer overflow-hidden",
          isCustom && ringOn
        )}
        style={{
          background: isCustom ? customHex : undefined,
          backgroundImage: isCustom
            ? undefined
            : "conic-gradient(from 0deg, #ef4444, #f59e0b, #22c55e, #06b6d4, #6366f1, #d946ef, #ef4444)",
          boxShadow: isCustom ? `0 0 0 2px ${customHex}` : undefined,
        }}
      >
        <input
          type="color"
          value={customHex}
          onChange={(e) => setAccent(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
        {isCustom ? (
          <Check className="h-4 w-4 text-white" strokeWidth={3} />
        ) : (
          <Plus className="h-4 w-4 text-white drop-shadow" />
        )}
      </label>

      <span className="ml-1 text-xs text-muted-foreground">{activeLabel}</span>
    </div>
  );
}
