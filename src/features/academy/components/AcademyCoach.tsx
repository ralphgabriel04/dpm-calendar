"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { GraduationCap, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { ACADEMY_MODULE_BY_SLUG } from "../curriculum";

/**
 * Contextual "Learn this feature" coach. One route-aware floating chip rendered
 * once in the dashboard shell: it maps the current page to its Academy module
 * and deep-links to /academy?module=<slug>. Dismissal is a non-critical UI pref
 * (sessionStorage), never business data.
 */
const ROUTE_MODULE: Record<string, string> = {
  "/tasks": "task-create",
  "/habits": "habit-create",
  "/goals": "goal-create",
  "/calendar": "calendar-effective",
  "/daily-planning": "plan-day",
  "/planner": "plan-day",
  "/automations": "automations",
  "/ai-planning": "ai-planning",
  "/collaboration": "collaboration",
  "/sync": "sync-calendar",
  "/dashboard": "analytics",
  "/analytics": "analytics",
  "/home": "home-understand",
  "/notifications": "use-reminders",
};

export function AcademyCoach() {
  const pathname = usePathname();
  const t = useTranslations("academy");
  const [dismissed, setDismissed] = useState(true);

  const slug = pathname ? ROUTE_MODULE[pathname] : undefined;

  useEffect(() => {
    if (!slug) return;
    let hidden = false;
    try {
      hidden = sessionStorage.getItem(`dpm-coach-dismissed:${slug}`) === "1";
    } catch {
      /* ignore */
    }
    setDismissed(hidden);
  }, [slug]);

  if (!pathname || pathname.startsWith("/academy")) return null;
  if (!slug || dismissed) return null;
  const mod = ACADEMY_MODULE_BY_SLUG[slug];
  if (!mod) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(`dpm-coach-dismissed:${slug}`, "1");
    } catch {
      /* ignore */
    }
    setDismissed(true);
  };

  return (
    <div className="fixed bottom-20 right-4 z-40 md:bottom-6">
      <div className="flex items-center gap-1.5 rounded-full border border-primary/30 bg-card/95 py-1.5 pl-3 pr-1.5 shadow-lg backdrop-blur">
        <Link
          href={`/academy?module=${slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <GraduationCap className="h-3.5 w-3.5" /> {t("learnThisFeature")}
        </Link>
        <button
          onClick={dismiss}
          aria-label={t("coachDismiss")}
          className="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
