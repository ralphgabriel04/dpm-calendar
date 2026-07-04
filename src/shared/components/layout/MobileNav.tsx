"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, CalendarClock, Plus, CheckSquare, BarChart3 } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { useUIStore } from "@/stores/ui.store";

const navItems = [
  { name: "Accueil", href: "/home", icon: Home },
  { name: "Aujourd'hui", href: "/planner", icon: CalendarClock },
  { name: "Tâches", href: "/tasks", icon: CheckSquare },
  { name: "Stats", href: "/analytics", icon: BarChart3 },
];

/**
 * Mobile bottom navigation (Claude Design parity): Home · Today · [＋ FAB] ·
 * Tasks · Stats. The center FAB is the raised primary action and opens the
 * global quick-create surface (CreateModalHost) — the same real creation path
 * used everywhere.
 */
export function MobileNav() {
  const pathname = usePathname();
  const openQuickCreate = useUIStore((s) => s.openQuickCreate);

  // Split items around the centered FAB (2 left, 2 right).
  const left = navItems.slice(0, 2);
  const right = navItems.slice(2);

  const renderItem = (item: (typeof navItems)[number]) => {
    const isActive = pathname.startsWith(item.href);
    return (
      <Link
        key={item.name}
        href={item.href}
        className={cn(
          "flex flex-1 flex-col items-center justify-center gap-1 py-2 rounded-lg transition-colors touch-target",
          isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
        )}
        aria-current={isActive ? "page" : undefined}
      >
        <item.icon className="h-5 w-5" />
        <span className="text-[10px] font-medium">{item.name}</span>
      </Link>
    );
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 lg:hidden safe-bottom">
      <div className="bg-card/95 backdrop-blur-lg border-t">
        <div className="flex items-center justify-around px-2 py-1">
          {left.map(renderItem)}

          {/* Center FAB — global quick create */}
          <button
            type="button"
            onClick={() => openQuickCreate("task")}
            aria-label="Créer une tâche"
            className={cn(
              "-mt-6 flex h-14 w-14 shrink-0 items-center justify-center rounded-full",
              "bg-primary text-primary-foreground shadow-lg shadow-primary/30",
              "hover:bg-primary/90 active:scale-95 transition-all"
            )}
          >
            <Plus className="h-6 w-6" />
          </button>

          {right.map(renderItem)}
        </div>
      </div>
    </nav>
  );
}

// Floating action button for mobile (kept for pages that want a page-scoped FAB)
interface FloatingActionButtonProps {
  onClick: () => void;
  icon?: React.ComponentType<{ className?: string }>;
  label?: string;
}

export function FloatingActionButton({
  onClick,
  icon: Icon,
  label,
}: FloatingActionButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "fixed z-40 lg:hidden",
        "bottom-20 right-4",
        "h-14 w-14 rounded-full",
        "bg-primary text-primary-foreground shadow-lg",
        "flex items-center justify-center",
        "hover:bg-primary/90 active:scale-95 transition-all"
      )}
      aria-label={label}
    >
      {Icon && <Icon className="h-6 w-6" />}
    </button>
  );
}
