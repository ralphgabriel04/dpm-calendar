/**
 * Accent color system — Wave 0 foundation.
 *
 * Ports the DPM Elevate prototype accent feature (`stores.jsx` ACCENT_PRESETS /
 * applyAccent / useAccent) onto the real app. The prototype persisted the choice
 * to localStorage; here the source of truth is `UserPreferences.accentColor`
 * (persisted via the `user.updatePreferences` tRPC mutation). This module only
 * owns the pure token math + the runtime CSS-var application.
 *
 * A value is either a preset id ("violet" | "blue" | ...) or a custom hex string
 * ("#8b5cf6"). `--primary` stays the brand violet by default so an unset/violet
 * value is a visual no-op against the existing globals.css tokens.
 */

export type AccentPresetId =
  | "violet"
  | "blue"
  | "emerald"
  | "amber"
  | "rose"
  | "cyan"
  | "orange"
  | "slate";

export interface AccentTokens {
  /** brand color — text, icons, borders, tinted fills */
  primary: string; // "H S% L%"
  /** AA-safe darker fill that carries white text (buttons, active nav) */
  primarySolid: string;
  /** pressed/hover feedback for solid fills */
  primarySolidHover: string;
  /** focus ring */
  ring: string;
  /** ambient liseré + active nav tint */
  spaceAccent: string;
}

export interface AccentPreset extends AccentTokens {
  id: AccentPresetId;
  /** i18n-agnostic short label; UI can translate via messages if desired */
  label: string;
  /** swatch color for the picker (solid, opaque) */
  swatch: string;
}

/**
 * 8 presets. `violet` mirrors the current globals.css dark tokens exactly, so
 * selecting it (or leaving accent unset) changes nothing.
 */
export const ACCENT_PRESETS: readonly AccentPreset[] = [
  {
    id: "violet",
    label: "Violet",
    swatch: "#8b5cf6",
    primary: "263.4 70% 60%",
    primarySolid: "263 72% 56%",
    primarySolidHover: "263 72% 50%",
    ring: "263.4 70% 60%",
    spaceAccent: "263.4 72% 56%",
  },
  {
    id: "blue",
    label: "Blue",
    swatch: "#3b82f6",
    primary: "217 91% 60%",
    primarySolid: "221 83% 53%",
    primarySolidHover: "221 83% 47%",
    ring: "217 91% 60%",
    spaceAccent: "221 83% 53%",
  },
  {
    id: "emerald",
    label: "Emerald",
    swatch: "#10b981",
    primary: "160 84% 45%",
    primarySolid: "160 84% 39%",
    primarySolidHover: "160 84% 33%",
    ring: "160 84% 45%",
    spaceAccent: "160 84% 39%",
  },
  {
    id: "amber",
    label: "Amber",
    swatch: "#f59e0b",
    primary: "38 92% 55%",
    primarySolid: "32 95% 44%",
    primarySolidHover: "32 95% 38%",
    ring: "38 92% 55%",
    spaceAccent: "32 95% 44%",
  },
  {
    id: "rose",
    label: "Rose",
    swatch: "#f43f5e",
    primary: "347 89% 61%",
    primarySolid: "347 77% 50%",
    primarySolidHover: "347 77% 44%",
    ring: "347 89% 61%",
    spaceAccent: "347 77% 50%",
  },
  {
    id: "cyan",
    label: "Cyan",
    swatch: "#06b6d4",
    primary: "189 94% 43%",
    primarySolid: "192 91% 36%",
    primarySolidHover: "192 91% 30%",
    ring: "189 94% 43%",
    spaceAccent: "192 91% 36%",
  },
  {
    id: "orange",
    label: "Orange",
    swatch: "#f97316",
    primary: "25 95% 55%",
    primarySolid: "21 90% 48%",
    primarySolidHover: "21 90% 42%",
    ring: "25 95% 55%",
    spaceAccent: "21 90% 48%",
  },
  {
    id: "slate",
    label: "Slate",
    swatch: "#64748b",
    primary: "215 20% 55%",
    primarySolid: "215 25% 40%",
    primarySolidHover: "215 25% 34%",
    ring: "215 20% 55%",
    spaceAccent: "215 25% 40%",
  },
] as const;

export const DEFAULT_ACCENT: AccentPresetId = "violet";

/**
 * Legacy DB default for `UserPreferences.accentColor` (a blue hex predating the
 * violet brand). Treat it as "unset" so default users keep the violet brand
 * instead of being forced to blue.
 */
export const LEGACY_DEFAULT_ACCENT = "#3B82F6";

/** Normalize an accent value: legacy/empty → the brand default (violet). */
export function effectiveAccent(value: string | null | undefined): string {
  if (!value || value.toUpperCase() === LEGACY_DEFAULT_ACCENT.toUpperCase()) {
    return DEFAULT_ACCENT;
  }
  return value;
}

export function isPresetId(value: string): value is AccentPresetId {
  return ACCENT_PRESETS.some((p) => p.id === value);
}

/** "#8b5cf6" | "8b5cf6" -> "263 70% 62%" (H S% L%), or null if not a hex. */
export function hexToHsl(hex: string): string | null {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return null;
  const int = parseInt(m[1], 16);
  const r = ((int >> 16) & 255) / 255;
  const g = ((int >> 8) & 255) / 255;
  const b = (int & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  const H = Math.round(h * 360);
  const S = Math.round(s * 100);
  const L = Math.round(l * 100);
  return `${H} ${S}% ${L}%`;
}

/** Adjust the lightness of an "H S% L%" triple by a signed delta (clamped). */
function shiftLightness(hsl: string, delta: number): string {
  const m = /^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/.exec(hsl);
  if (!m) return hsl;
  const h = m[1];
  const s = m[2];
  const l = Math.max(0, Math.min(100, parseFloat(m[3]) + delta));
  return `${h} ${s}% ${l}%`;
}

/** Resolve any accent value (preset id or hex) to a full token set. */
export function resolveAccent(value: string | null | undefined): AccentTokens {
  const preset = ACCENT_PRESETS.find((p) => p.id === value);
  if (preset) return preset;
  if (value) {
    const hsl = hexToHsl(value);
    if (hsl) {
      return {
        primary: hsl,
        primarySolid: shiftLightness(hsl, -6),
        primarySolidHover: shiftLightness(hsl, -12),
        ring: hsl,
        spaceAccent: shiftLightness(hsl, -6),
      };
    }
  }
  return ACCENT_PRESETS[0]; // violet default
}

/**
 * Apply accent tokens to the document root via CSS variables. Overrides only the
 * accent-related vars; theme (dark/light), background, etc. are untouched.
 * No-ops on the server.
 */
export function applyAccent(value: string | null | undefined): void {
  if (typeof document === "undefined") return;
  const t = resolveAccent(effectiveAccent(value));
  const root = document.documentElement;
  root.style.setProperty("--primary", t.primary);
  root.style.setProperty("--primary-solid", t.primarySolid);
  root.style.setProperty("--primary-solid-hover", t.primarySolidHover);
  root.style.setProperty("--ring", t.ring);
  root.style.setProperty("--space-accent", t.spaceAccent);
}
