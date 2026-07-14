"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Sparkles, Play, CheckCircle2, Circle, Clock, Award, Flame, ChevronRight, X,
} from "lucide-react";
import { trpc } from "@/infrastructure/trpc/client";
import { Button } from "@/shared/components/ui/Button";
import { Badge } from "@/shared/components/ui/Badge";
import { Modal } from "@/shared/components/ui/Modal";
import { StateView } from "@/shared/components/feedback";
import {
  ACADEMY_MODULES, ACADEMY_MODULE_BY_SLUG, ACADEMY_PATHS, ACADEMY_BADGES,
  type AcademyModuleDef,
} from "../curriculum";

type Loc = "en" | "fr";
type Tab = "summary" | "steps" | "transcript" | "action";

const LEVELS: { id: "BEGINNER" | "INTERMEDIATE" | "ADVANCED" }[] = [
  { id: "BEGINNER" }, { id: "INTERMEDIATE" }, { id: "ADVANCED" },
];

export function AcademyClient() {
  const t = useTranslations("academy");
  const localeRaw = useLocale();
  const loc: Loc = localeRaw === "fr" ? "fr" : "en";
  const router = useRouter();
  const utils = trpc.useUtils();

  const modulesQ = trpc.academy.listModules.useQuery();
  const progressQ = trpc.academy.getProgress.useQuery();
  const badgesQ = trpc.academy.getBadges.useQuery();
  const recoQ = trpc.academy.getRecommendations.useQuery();

  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [levelFilter, setLevelFilter] = useState<"ALL" | "BEGINNER" | "INTERMEDIATE" | "ADVANCED">("ALL");

  // Deep-link from the contextual coach: /academy?module=<slug> auto-opens it.
  useEffect(() => {
    try {
      const m = new URLSearchParams(window.location.search).get("module");
      if (m && ACADEMY_MODULE_BY_SLUG[m]) setOpenSlug(m);
    } catch {
      /* ignore */
    }
  }, []);

  const invalidate = () => {
    void utils.academy.listModules.invalidate();
    void utils.academy.getProgress.invalidate();
    void utils.academy.getBadges.invalidate();
    void utils.academy.getRecommendations.invalidate();
  };

  const statusBySlug = useMemo(() => {
    const map = new Map<string, string>();
    (modulesQ.data ?? []).forEach((m) => map.set(m.slug, m.status));
    return map;
  }, [modulesQ.data]);

  if (modulesQ.isLoading || progressQ.isLoading) {
    return <StateView kind="loading" />;
  }
  if (modulesQ.isError) {
    return <StateView kind="error" onRetry={() => modulesQ.refetch()} />;
  }

  const progress = progressQ.data;
  const reco = recoQ.data;
  const recoMod = reco ? ACADEMY_MODULE_BY_SLUG[reco.slug] : null;

  const filtered = ACADEMY_MODULES.filter((m) => levelFilter === "ALL" || m.level === levelFilter);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
      </div>

      {/* Next best action */}
      {recoMod && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 md:p-5">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
            <Sparkles className="h-3.5 w-3.5" /> {t("nextBestAction")}
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <div className="text-base font-semibold">{recoMod.title[loc]}</div>
              <p className="mt-1 text-sm text-muted-foreground">
                {reco?.reason ? t(`reasons.${reco.reason}`) : recoMod.summary[loc]}
              </p>
              <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {recoMod.durationMinutes} min</span>
                <span className="inline-flex items-center gap-1"><Award className="h-3 w-3" /> {t("level." + recoMod.level.toLowerCase())}</span>
              </div>
            </div>
            <Button onClick={() => setOpenSlug(recoMod.slug)} className="shrink-0">
              <Play className="mr-1.5 h-4 w-4" /> {t("start")}
            </Button>
          </div>
        </div>
      )}

      {/* Compact progress */}
      {progress && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label={t("mastery")} value={`${progress.mastery}%`} />
          <Stat label={t("level.label")} value={t("level." + progress.level.toLowerCase())} />
          <Stat label="XP" value={`${progress.xp}/${progress.totalXp}`} />
          <Stat label={t("streak")} value={String(progress.streak)} icon={<Flame className="h-4 w-4 text-orange-500" />} />
        </div>
      )}

      {/* Paths */}
      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("paths")}</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
          {ACADEMY_PATHS.map((p) => {
            const mods = ACADEMY_MODULES.filter((m) => m.path === p.id);
            if (mods.length === 0) return null;
            const done = mods.filter((m) => statusBySlug.get(m.slug) === "COMPLETED").length;
            return (
              <div key={p.id} className="rounded-lg border border-border bg-card p-3">
                <div className="text-sm font-medium">{t(`path.${p.id}`)}</div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${mods.length ? Math.round((done / mods.length) * 100) : 0}%` }} />
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground">{done}/{mods.length}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Catalogue */}
      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("catalogue")}</h2>
          <div className="flex items-center gap-1">
            {(["ALL", ...LEVELS.map((l) => l.id)] as const).map((lv) => (
              <button
                key={lv}
                onClick={() => setLevelFilter(lv)}
                className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors ${levelFilter === lv ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}
              >
                {lv === "ALL" ? t("all") : t("level." + lv.toLowerCase())}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {filtered.map((m) => (
            <ModuleRow key={m.slug} mod={m} status={statusBySlug.get(m.slug) ?? "NOT_STARTED"} loc={loc} t={t} onOpen={() => setOpenSlug(m.slug)} />
          ))}
        </div>
      </section>

      {/* Badges */}
      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("badges")}</h2>
        <div className="flex flex-wrap gap-2">
          {ACADEMY_BADGES.map((b) => {
            const earned = (badgesQ.data?.earned ?? []).some((e) => e.badgeId === b.id);
            return (
              <div key={b.id} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${earned ? "border-primary/40 bg-primary/10 text-foreground" : "border-border bg-muted/40 text-muted-foreground opacity-70"}`}>
                <Award className="h-3.5 w-3.5" /> {t(`badge.${b.id}`)}
              </div>
            );
          })}
        </div>
      </section>

      {openSlug && (
        <ModuleModal
          slug={openSlug}
          dbStatus={statusBySlug.get(openSlug) ?? "NOT_STARTED"}
          loc={loc}
          t={t}
          onClose={() => { setOpenSlug(null); invalidate(); }}
          onNavigate={(route) => { setOpenSlug(null); router.push(`/${route}`); }}
          onChanged={invalidate}
          toast={(msg) => toast.success(msg)}
        />
      )}
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex items-center gap-1.5 text-lg font-bold tabular-nums">{icon}{value}</div>
      <div className="mt-0.5 text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

function ModuleRow({ mod, status, loc, t, onOpen }: { mod: AcademyModuleDef; status: string; loc: Loc; t: ReturnType<typeof useTranslations>; onOpen: () => void }) {
  const done = status === "COMPLETED";
  return (
    <button onClick={onOpen} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary/40">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${done ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}>
        {done ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{mod.title[loc]}</span>
        <span className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
          <span>{t("path." + mod.path)}</span>·<span>{mod.durationMinutes} min</span>
          {status === "ACTION_REQUIRED" && <Badge variant="outline" className="h-4 px-1 text-[9px]">{t("actionRequired")}</Badge>}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

function ModuleModal({
  slug, dbStatus, loc, t, onClose, onNavigate, onChanged, toast: showToast,
}: {
  slug: string; dbStatus: string; loc: Loc; t: ReturnType<typeof useTranslations>;
  onClose: () => void; onNavigate: (route: string) => void; onChanged: () => void; toast: (m: string) => void;
}) {
  const mod = ACADEMY_MODULE_BY_SLUG[slug];
  const [tab, setTab] = useState<Tab>("summary");
  const [answered, setAnswered] = useState<number | null>(null);

  const start = trpc.academy.startModule.useMutation();
  const markFacet = trpc.academy.markFacet.useMutation();
  const arm = trpc.academy.armAction.useMutation();
  const validate = trpc.academy.validateAction.useMutation();
  const completeSoft = trpc.academy.completeSoft.useMutation();

  // start on open (best-effort)
  useEffect(() => {
    start.mutate({ slug });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (!mod) return null;
  const isStore = mod.actionKind === "store";

  const doAction = async () => {
    if (isStore) {
      await arm.mutateAsync({ slug });
      onChanged();
      if (mod.actionRoute) onNavigate(mod.actionRoute);
      else onClose();
    } else {
      const r = await completeSoft.mutateAsync({ slug });
      onChanged();
      if (r.completed) showToast(t("moduleCompleted"));
      if (mod.actionRoute) onNavigate(mod.actionRoute);
    }
  };
  const recheck = async () => {
    const r = await validate.mutateAsync({ slug });
    onChanged();
    showToast(r.completed ? t("moduleCompleted") : t("actionNotDoneYet"));
  };

  const TABS: { id: Tab; label: string }[] = [
    { id: "summary", label: t("tab.summary") },
    { id: "steps", label: t("tab.steps") },
    { id: "transcript", label: t("tab.transcript") },
    { id: "action", label: t("tab.action") },
  ];

  return (
    <Modal open onOpenChange={(o) => { if (!o) onClose(); }} title={mod.title[loc]} className="max-w-2xl">
      <div className="space-y-4">
        {/* tabs */}
        <div className="flex items-center gap-1 border-b border-border">
          {TABS.map((tb) => (
            <button
              key={tb.id}
              onClick={() => { setTab(tb.id); if (tb.id === "transcript") markFacet.mutate({ slug, facet: "transcript" }); }}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${tab === tb.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {tab === "summary" && (
          <div className="space-y-3">
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              {t("videoComingSoon")}
            </div>
            <p className="text-sm leading-relaxed">{mod.summary[loc]}</p>
            {/* comprehension check */}
            <div className="rounded-lg border border-border p-3">
              <div className="mb-2 text-sm font-medium">{mod.question[loc]}</div>
              <div className="space-y-1.5">
                {mod.question.options.map((opt, i) => {
                  const chosen = answered === i;
                  const correct = i === mod.question.answer;
                  return (
                    <button
                      key={i}
                      onClick={() => { setAnswered(i); if (i === mod.question.answer) markFacet.mutate({ slug, facet: "question" }); }}
                      className={`flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                        chosen ? (correct ? "border-green-500/50 bg-green-500/10" : "border-destructive/50 bg-destructive/10") : "border-border hover:bg-muted/50"
                      }`}
                    >
                      {opt[loc]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === "steps" && (
          <ol className="space-y-2">
            {mod.steps.map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">{i + 1}</span>
                <span>{s[loc]}</span>
              </li>
            ))}
          </ol>
        )}

        {tab === "transcript" && (
          <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <p>{mod.summary[loc]}</p>
            {mod.steps.map((s, i) => (<p key={i}><span className="font-medium text-foreground">{s[loc]}.</span></p>))}
            <p className="text-xs italic">{t("transcriptAutoGenerated")}</p>
          </div>
        )}

        {tab === "action" && (
          <div className="space-y-3">
            <p className="text-sm">{isStore ? t("actionStoreHint") : t("actionSoftHint")}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={doAction}>{mod.actionLabel[loc]}</Button>
              {isStore && dbStatus === "ACTION_REQUIRED" && (
                <Button variant="outline" onClick={recheck}>{t("iveDoneIt")}</Button>
              )}
              {dbStatus === "COMPLETED" && (
                <span className="inline-flex items-center gap-1 text-sm text-green-600"><CheckCircle2 className="h-4 w-4" /> {t("completed")}</span>
              )}
            </div>
            {isStore && <p className="text-xs text-muted-foreground">{t("rewardFromRealAction")}</p>}
          </div>
        )}

        <div className="flex justify-end border-t border-border pt-3">
          <Button variant="ghost" onClick={onClose}><X className="mr-1 h-4 w-4" /> {t("close")}</Button>
        </div>
      </div>
    </Modal>
  );
}
