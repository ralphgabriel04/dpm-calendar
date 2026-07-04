import { type LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";

/**
 * Shared Settings layout primitives (Wave 6.1) — Claude Design.
 *
 * `SettingCard` is a titled card; `SettingRow` is a label/description on the
 * left and a control on the right. Mirrors the prototype's Card/SectionTitle/
 * SettingsRow shapes (pages-tracking.jsx) with the real design-system tokens.
 */

export function SettingCard({
  title,
  icon: Icon,
  action,
  children,
  className,
}: {
  title: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border bg-card", className)}>
      <div className="flex items-center gap-3 border-b px-4 py-3">
        {Icon ? <Icon className="h-5 w-5 text-muted-foreground" /> : null}
        <h2 className="font-medium">{title}</h2>
        {action ? <div className="ml-auto">{action}</div> : null}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function SettingRow({
  label,
  description,
  children,
  className,
  htmlFor,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0",
        className
      )}
    >
      <div className="min-w-0 flex-1">
        <label
          htmlFor={htmlFor}
          className="block text-sm font-medium text-foreground"
        >
          {label}
        </label>
        {description ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  );
}

/** Native select styled to the design system — used for format/region choices. */
export function SettingSelect({
  id,
  value,
  onChange,
  disabled,
  children,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <select
      id={id}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
    >
      {children}
    </select>
  );
}
