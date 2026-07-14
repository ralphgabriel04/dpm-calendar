"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Search,
  Calendar,
  ListTodo,
  CalendarClock,
  Sparkles,
  RefreshCw,
  Zap,
  Settings,
  CreditCard,
  Shield,
  Briefcase,
  Users,
  GraduationCap,
  HelpCircle,
  ChevronDown,
  BookOpen,
  Mail,
  LifeBuoy,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/components/ui/Button";
import { EmptyState } from "@/shared/components/feedback";
import { SettingCard } from "@/features/settings/components/primitives";

// Structure lives in code (icons + REAL routes); all copy comes from i18n.
const GUIDES: { id: string; href: string; icon: LucideIcon }[] = [
  { id: "academy", href: "/academy", icon: GraduationCap },
  { id: "calendar", href: "/calendar", icon: Calendar },
  { id: "tasks", href: "/tasks", icon: ListTodo },
  { id: "planner", href: "/planner", icon: CalendarClock },
  { id: "aiPlanning", href: "/ai-planning", icon: Sparkles },
  { id: "sync", href: "/sync", icon: RefreshCw },
  { id: "automations", href: "/automations", icon: Zap },
  { id: "settings", href: "/settings", icon: Settings },
  { id: "billing", href: "/billing", icon: CreditCard },
  { id: "privacy", href: "/settings/privacy", icon: Shield },
];

const PERSONAS: { id: string; href: string; icon: LucideIcon }[] = [
  { id: "freelance", href: "/ai-planning", icon: Briefcase },
  { id: "manager", href: "/collaboration", icon: Users },
  { id: "student", href: "/habits", icon: GraduationCap },
];

const FAQ_IDS = ["pricing", "privacy", "sync", "mobile", "export"] as const;

// Configurable external links (no backend). Fall back to the real project repo.
const DOCS_URL =
  process.env.NEXT_PUBLIC_DOCS_URL ||
  "https://github.com/RalphGabriel/dpm-calendar/tree/main/docs";
const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@dpm-calendar.app";

export default function ResourcesPage() {
  const t = useTranslations("resources");
  const tg = useTranslations("resources.guides");
  const tp = useTranslations("resources.personas");
  const tf = useTranslations("resources.faq");
  const ts = useTranslations("resources.support");

  const [query, setQuery] = useState("");
  const [openFaq, setOpenFaq] = useState<string | null>(null);

  const q = query.trim().toLowerCase();

  const guides = useMemo(
    () =>
      GUIDES.filter(
        (g) =>
          !q ||
          tg(`${g.id}_label`).toLowerCase().includes(q) ||
          tg(`${g.id}_desc`).toLowerCase().includes(q)
      ),
    [q, tg]
  );
  const personas = useMemo(
    () =>
      PERSONAS.filter(
        (p) =>
          !q ||
          tp(`${p.id}_title`).toLowerCase().includes(q) ||
          tp(`${p.id}_desc`).toLowerCase().includes(q)
      ),
    [q, tp]
  );
  const faq = useMemo(
    () =>
      FAQ_IDS.filter(
        (id) =>
          !q ||
          tf(`${id}_q`).toLowerCase().includes(q) ||
          tf(`${id}_a`).toLowerCase().includes(q)
      ),
    [q, tf]
  );

  const hasQuery = q.length > 0;
  const anyMatch = guides.length > 0 || personas.length > 0 || faq.length > 0;

  return (
    <div className="flex h-full flex-col">
      <header className="border-b bg-card px-4 py-3">
        <h1 className="text-lg font-semibold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </header>

      <div className="flex-1 overflow-auto p-4 md:p-6">
        <div className="mx-auto max-w-4xl space-y-8">
          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchAria")}
              className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          {hasQuery && !anyMatch ? (
            <EmptyState
              icon={Search}
              title={t("noResults")}
              description={t("noResultsDesc")}
            />
          ) : (
            <>
              {/* Guides & shortcuts (real internal routes) */}
              {guides.length > 0 && (
                <section>
                  <h2 className="text-base font-semibold">{tg("title")}</h2>
                  <p className="mb-3 text-sm text-muted-foreground">
                    {tg("subtitle")}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {guides.map((g) => {
                      const Icon = g.icon;
                      return (
                        <Link
                          key={g.id}
                          href={g.href}
                          className="group flex items-start gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent/40"
                        >
                          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium">
                              {tg(`${g.id}_label`)}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {tg(`${g.id}_desc`)}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Use cases (static, real route CTAs) */}
              {personas.length > 0 && (
                <section>
                  <h2 className="text-base font-semibold">{tp("title")}</h2>
                  <p className="mb-3 text-sm text-muted-foreground">
                    {tp("subtitle")}
                  </p>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {personas.map((p) => {
                      const Icon = p.icon;
                      return (
                        <div
                          key={p.id}
                          className="flex flex-col rounded-xl border bg-card p-4"
                        >
                          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                            <Icon className="h-4 w-4" />
                          </div>
                          <p className="text-sm font-semibold">
                            {tp(`${p.id}_title`)}
                          </p>
                          <p className="mt-1 flex-1 text-xs text-muted-foreground">
                            {tp(`${p.id}_desc`)}
                          </p>
                          <Link href={p.href} className="mt-3">
                            <Button variant="outline" size="sm" className="w-full">
                              {tp("start")}
                              <ArrowRight className="ml-1.5 h-4 w-4" />
                            </Button>
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* FAQ (static i18n accordion) */}
              {faq.length > 0 && (
                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <HelpCircle className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <h2 className="text-base font-semibold">{tf("title")}</h2>
                      <p className="text-sm text-muted-foreground">
                        {tf("subtitle")}
                      </p>
                    </div>
                  </div>
                  <div className="divide-y rounded-xl border bg-card">
                    {faq.map((id) => {
                      const isOpen = openFaq === id || hasQuery;
                      return (
                        <div key={id}>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenFaq((cur) => (cur === id ? null : id))
                            }
                            aria-expanded={isOpen}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                          >
                            <span className="text-sm font-medium">
                              {tf(`${id}_q`)}
                            </span>
                            <ChevronDown
                              className={cn(
                                "h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform",
                                isOpen && "rotate-180"
                              )}
                            />
                          </button>
                          {isOpen && (
                            <p className="px-4 pb-3 text-sm text-muted-foreground">
                              {tf(`${id}_a`)}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}

          {/* Documentation & support (real external links / mailto) */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-muted-foreground" />
              <h2 className="text-base font-semibold">{ts("title")}</h2>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <SettingCard title={ts("docsTitle")} icon={BookOpen}>
                <p className="mb-3 text-sm text-muted-foreground">
                  {ts("docsDesc")}
                </p>
                <a href={DOCS_URL} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm">
                    {ts("docsCta")}
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                </a>
              </SettingCard>
              <SettingCard title={ts("contactTitle")} icon={Mail}>
                <p className="mb-3 text-sm text-muted-foreground">
                  {ts("contactDesc")}
                </p>
                <a href={`mailto:${SUPPORT_EMAIL}`}>
                  <Button variant="outline" size="sm">
                    {ts("contactCta")}
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                </a>
              </SettingCard>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
