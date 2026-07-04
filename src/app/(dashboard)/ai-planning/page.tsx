"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Sparkles,
  Check,
  X,
  Lock,
  Target,
  Shuffle,
  Search,
  Gauge,
  Plus,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/infrastructure/trpc/client";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/components/ui/Button";
import { Input } from "@/shared/components/ui/Input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/shared/components/ui/Select";
import { StateView, EmptyState } from "@/shared/components/feedback";
import { PlanMyDay, CalibrationStats } from "@/features/intelligence/components/scheduler";

export default function AiPlanningPage() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [justPlanned, setJustPlanned] = useState(false);

  const tasksQuery = trpc.task.list.useQuery({});
  const tasks = useMemo(
    () => (tasksQuery.data ?? []).filter((t) => t.status !== "DONE" && t.status !== "CANCELLED"),
    [tasksQuery.data]
  );

  const suggestionsQuery = trpc.suggestion.list.useQuery({ limit: 10 });
  const focusBlocksQuery = trpc.aiScheduler.getFocusBlocks.useQuery({});

  const respond = trpc.suggestion.respond.useMutation({
    onSuccess: (_d, vars) => {
      utils.suggestion.list.invalidate();
      utils.aiScheduler.invalidate();
      toast.success(vars.action === "accept" ? "Suggestion acceptée" : "Suggestion écartée");
    },
    onError: (e) => toast.error("Action impossible", { description: e.message }),
  });

  return (
    <div className="flex h-full flex-col overflow-auto">
      <header className="border-b bg-card px-4 py-3 md:px-6">
        <h1 className="flex items-center gap-2 text-lg font-semibold">
          <Sparkles className="h-5 w-5 text-primary" />
          Planification intelligente
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Assistant de planification basé sur des heuristiques réelles (énergie,
          chronotype, charge) — pas de génération par IA.
        </p>
      </header>

      <div className="mx-auto w-full max-w-4xl flex-1 space-y-8 p-4 md:p-6">
        {/* Post-accept banner — honest recovery (no fake undo endpoint) */}
        {justPlanned && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/[0.05] p-3 anim-fade-in">
            <p className="text-sm">
              Planification appliquée. Pour annuler un créneau, gérez-le depuis le calendrier.
            </p>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => router.push("/calendar")}>
                Ouvrir le calendrier
              </Button>
              <button
                onClick={() => setJustPlanned(false)}
                className="rounded p-1 text-muted-foreground hover:text-foreground"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Main scenario — Plan my day */}
        <PlanMyDay
          onPlanAccepted={() => {
            utils.aiScheduler.invalidate();
            setJustPlanned(true);
          }}
        />

        {/* Reorganise after an unexpected shift — replan / applyReplan */}
        <ReorganiseSection blocks={focusBlocksQuery.data ?? []} onApplied={() => utils.aiScheduler.invalidate()} />

        {/* Best slots — getOptimalSlots */}
        <BestSlotsSection />

        {/* Calibrated estimate — getCalibratedEstimate */}
        <CalibratedEstimateSection tasks={tasks} />

        {/* Create focus block — createFocusBlock */}
        <CreateFocusBlockSection tasks={tasks} onCreated={() => focusBlocksQuery.refetch()} />

        {/* Suggestions */}
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Suggestions</h2>
          {suggestionsQuery.isPending ? (
            <StateView kind="loading" rows={3} className="[&_.skeleton]:h-16" />
          ) : suggestionsQuery.isError ? (
            <StateView kind="error" onRetry={() => suggestionsQuery.refetch()} />
          ) : (suggestionsQuery.data ?? []).length === 0 ? (
            <EmptyState icon={Sparkles} title="Aucune suggestion en attente" description="Lancez « Planifier ma journée » pour générer des propositions." />
          ) : (
            <ul className="space-y-2">
              {(suggestionsQuery.data ?? []).map((s) => {
                const pct = Math.round((s.confidence ?? 0) * 100);
                return (
                  <li key={s.id} className="rounded-xl border bg-card p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{s.title}</p>
                        {s.description && <p className="mt-0.5 text-xs text-muted-foreground">{s.description}</p>}
                        <div className="mt-2 flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn("h-full rounded-full", pct >= 70 ? "bg-green-500" : pct >= 40 ? "bg-yellow-500" : "bg-orange-500")}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-muted-foreground tabular-nums">Confiance {pct}%</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button size="sm" onClick={() => respond.mutate({ id: s.id, action: "accept" })} disabled={respond.isPending}>
                          <Check className="mr-1 h-4 w-4" /> Accepter
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => respond.mutate({ id: s.id, action: "dismiss" })} disabled={respond.isPending}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Focus blocks */}
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Blocs focus (aujourd&apos;hui)</h2>
          {focusBlocksQuery.isPending ? (
            <StateView kind="loading" rows={2} className="[&_.skeleton]:h-12" />
          ) : focusBlocksQuery.isError ? (
            <StateView kind="error" onRetry={() => focusBlocksQuery.refetch()} />
          ) : (focusBlocksQuery.data ?? []).length === 0 ? (
            <EmptyState icon={Target} title="Aucun bloc focus aujourd'hui" description="Créez-en un ci-dessus ou depuis le planner." />
          ) : (
            <ul className="divide-y rounded-xl border bg-card">
              {(focusBlocksQuery.data ?? []).map((fb) => (
                <li key={fb.id} className="flex items-center gap-3 px-3 py-2.5">
                  <Lock className="h-4 w-4 shrink-0 text-primary" />
                  <span className="flex-1 truncate text-sm font-medium">{fb.taskTitle}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {format(new Date(fb.startAt), "HH:mm", { locale: fr })} – {format(new Date(fb.endAt), "HH:mm", { locale: fr })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Calibration stats */}
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Précision de vos estimations</h2>
          <CalibrationStats />
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

type FocusBlock = { id: string; taskTitle: string; label: string };

function ReorganiseSection({ blocks, onApplied }: { blocks: FocusBlock[]; onApplied: () => void }) {
  const [blockId, setBlockId] = useState<string>("");
  const [delta, setDelta] = useState<number>(30);
  const [preview, setPreview] = useState<
    | { affected: { taskId: string; taskTitle: string; startAt: Date; endAt: Date }[]; hasConflicts: boolean; conflicts: unknown[] }
    | null
  >(null);

  const replan = trpc.aiScheduler.replan.useMutation({
    onSuccess: (data) => setPreview(data),
    onError: (e) => toast.error("Réorganisation impossible", { description: e.message }),
  });
  const applyReplan = trpc.aiScheduler.applyReplan.useMutation({
    onSuccess: (data) => {
      toast.success(`${data.count} bloc(s) replanifié(s)`);
      setPreview(null);
      onApplied();
    },
    onError: (e) => toast.error("Application impossible", { description: e.message }),
  });

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Shuffle className="h-4 w-4" /> Réorganiser après un imprévu
      </h2>
      <div className="rounded-xl border bg-card p-4">
        {blocks.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun bloc à réorganiser aujourd&apos;hui.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[12rem] flex-1">
                <label className="text-[11px] text-muted-foreground">Bloc décalé</label>
                <Select value={blockId} onValueChange={setBlockId}>
                  <SelectTrigger className="mt-0.5 h-9 text-sm">
                    <SelectValue placeholder="Choisir un bloc" />
                  </SelectTrigger>
                  <SelectContent>
                    {blocks.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.taskTitle} · {b.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground">Décalage</label>
                <Select value={String(delta)} onValueChange={(v) => setDelta(parseInt(v))}>
                  <SelectTrigger className="mt-0.5 h-9 w-32 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[-60, -30, -15, 15, 30, 60].map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {d > 0 ? `+${d}` : d} min
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={() => blockId && replan.mutate({ affectedBlockId: blockId, deltaMinutes: delta })}
                disabled={!blockId || replan.isPending}
              >
                Prévisualiser
              </Button>
            </div>

            {preview && (
              <div className="mt-4 space-y-2 border-t pt-3">
                {preview.hasConflicts && (
                  <p className="flex items-center gap-1.5 text-xs text-amber-500">
                    <AlertTriangle className="h-3.5 w-3.5" /> {preview.conflicts.length} conflit(s) potentiel(s)
                  </p>
                )}
                {preview.affected.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucun bloc à déplacer.</p>
                ) : (
                  <ul className="space-y-1">
                    {preview.affected.map((a) => (
                      <li key={a.taskId} className="flex items-center gap-2 text-sm">
                        <span className="flex-1 truncate">{a.taskTitle}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="tabular-nums text-muted-foreground">
                          {format(new Date(a.startAt), "HH:mm", { locale: fr })}–{format(new Date(a.endAt), "HH:mm", { locale: fr })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
                    Annuler
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      applyReplan.mutate({
                        updates: preview.affected.map((a) => ({ taskId: a.taskId, startAt: a.startAt, endAt: a.endAt })),
                      })
                    }
                    disabled={applyReplan.isPending || preview.affected.length === 0}
                  >
                    Appliquer
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function BestSlotsSection() {
  const [duration, setDuration] = useState(60);
  const [slotType, setSlotType] = useState<"event" | "task" | "focus">("focus");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH" | "URGENT">("MEDIUM");

  const slotsQuery = trpc.suggestion.getOptimalSlots.useQuery({
    duration,
    type: slotType,
    priority,
    searchDays: 7,
  });

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Search className="h-4 w-4" /> Meilleurs créneaux
      </h2>
      <div className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="text-[11px] text-muted-foreground">Durée</label>
            <Select value={String(duration)} onValueChange={(v) => setDuration(parseInt(v))}>
              <SelectTrigger className="mt-0.5 h-9 w-28 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[30, 45, 60, 90, 120].map((d) => (
                  <SelectItem key={d} value={String(d)}>{d} min</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">Type</label>
            <Select value={slotType} onValueChange={(v) => setSlotType(v as typeof slotType)}>
              <SelectTrigger className="mt-0.5 h-9 w-32 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="focus">Focus</SelectItem>
                <SelectItem value="task">Tâche</SelectItem>
                <SelectItem value="event">Événement</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">Priorité</label>
            <Select value={priority} onValueChange={(v) => setPriority(v as typeof priority)}>
              <SelectTrigger className="mt-0.5 h-9 w-32 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="LOW">Basse</SelectItem>
                <SelectItem value="MEDIUM">Moyenne</SelectItem>
                <SelectItem value="HIGH">Haute</SelectItem>
                <SelectItem value="URGENT">Urgente</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-3">
          {slotsQuery.isPending ? (
            <StateView kind="loading" rows={3} className="[&_.skeleton]:h-10" />
          ) : slotsQuery.isError ? (
            <StateView kind="error" onRetry={() => slotsQuery.refetch()} />
          ) : (slotsQuery.data ?? []).length === 0 ? (
            <p className="py-3 text-center text-sm text-muted-foreground">Aucun créneau disponible sur 7 jours.</p>
          ) : (
            <ul className="divide-y">
              {(slotsQuery.data ?? []).map((slot, i) => (
                <li key={i} className="flex items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium capitalize">{slot.label}</p>
                    <p className="truncate text-xs text-muted-foreground">{slot.reason}</p>
                  </div>
                  <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground tabular-nums">
                    score {Math.round(slot.score)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

type TaskLite = { id: string; title: string; plannedDuration: number | null };

function CalibratedEstimateSection({ tasks }: { tasks: TaskLite[] }) {
  const [taskId, setTaskId] = useState<string>("");
  const estimateQuery = trpc.aiScheduler.getCalibratedEstimate.useQuery(
    { taskId },
    { enabled: !!taskId }
  );

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Gauge className="h-4 w-4" /> Estimation calibrée
      </h2>
      <div className="rounded-xl border bg-card p-4">
        <Select value={taskId} onValueChange={setTaskId}>
          <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Choisir une tâche" /></SelectTrigger>
          <SelectContent>
            {tasks.map((t) => (
              <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {taskId && (
          <div className="mt-3">
            {estimateQuery.isPending ? (
              <StateView kind="loading" rows={1} className="[&_.skeleton]:h-16" />
            ) : estimateQuery.isError ? (
              <StateView kind="error" onRetry={() => estimateQuery.refetch()} />
            ) : estimateQuery.data ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border p-3 text-center">
                    <p className="text-2xl font-bold tabular-nums">{estimateQuery.data.plannedDuration} min</p>
                    <p className="text-xs text-muted-foreground">Votre estimation</p>
                  </div>
                  <div className="rounded-lg border border-primary/30 bg-primary/[0.04] p-3 text-center">
                    <p className="text-2xl font-bold tabular-nums text-primary">{estimateQuery.data.suggested} min</p>
                    <p className="text-xs text-muted-foreground">Estimation ajustée</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Fourchette p50 {estimateQuery.data.p50} min · p80 {estimateQuery.data.p80} min · {estimateQuery.data.sampleSize} tâche(s) analysée(s)
                </p>
                <p className="text-sm">{estimateQuery.data.recommendation}</p>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}

function CreateFocusBlockSection({ tasks, onCreated }: { tasks: TaskLite[]; onCreated: () => void }) {
  const [taskId, setTaskId] = useState<string>("");
  const [startLocal, setStartLocal] = useState<string>("");
  const [duration, setDuration] = useState(60);

  const createFocusBlock = trpc.aiScheduler.createFocusBlock.useMutation({
    onSuccess: () => {
      toast.success("Bloc focus créé");
      setTaskId("");
      setStartLocal("");
      onCreated();
    },
    onError: (e) => toast.error("Création impossible", { description: e.message }),
  });

  const submit = () => {
    if (!taskId || !startLocal) return;
    createFocusBlock.mutate({ taskId, startAt: new Date(startLocal), duration });
  };

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Plus className="h-4 w-4" /> Créer un bloc focus
      </h2>
      <div className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[10rem] flex-1">
            <label className="text-[11px] text-muted-foreground">Tâche</label>
            <Select value={taskId} onValueChange={setTaskId}>
              <SelectTrigger className="mt-0.5 h-9 text-sm"><SelectValue placeholder="Choisir" /></SelectTrigger>
              <SelectContent>
                {tasks.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">Début</label>
            <Input
              type="datetime-local"
              value={startLocal}
              onChange={(e) => setStartLocal(e.target.value)}
              className="mt-0.5 h-9 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">Durée</label>
            <Select value={String(duration)} onValueChange={(v) => setDuration(parseInt(v))}>
              <SelectTrigger className="mt-0.5 h-9 w-28 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[30, 45, 60, 90, 120].map((d) => (
                  <SelectItem key={d} value={String(d)}>{d} min</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={submit} disabled={!taskId || !startLocal || createFocusBlock.isPending}>
            Créer
          </Button>
        </div>
      </div>
    </section>
  );
}
