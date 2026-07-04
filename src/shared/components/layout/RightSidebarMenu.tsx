"use client";

import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ListTodo,
  StickyNote,
  Pin,
  PinOff,
  Plus,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  addMonths,
  subMonths,
} from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import { cn } from "@/shared/lib/utils";
import { trpc } from "@/infrastructure/trpc/client";
import { useUIStore } from "@/stores/ui.store";
import { StateView } from "@/shared/components/feedback";

const PRIORITY_DOT: Record<string, string> = {
  URGENT: "bg-red-500",
  HIGH: "bg-orange-500",
  MEDIUM: "bg-yellow-500",
  LOW: "bg-green-500",
};

/**
 * Claude Design right sidebar (Wave 1): MiniCalendar + Upcoming (today's
 * priorities) + Quick Notes. Every section is branched to the REAL backend
 * (`event.list`, `task.getTodayPriorities`, `notes.*`) with loading / empty /
 * error states. No mock data.
 */
export function RightSidebarMenu() {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const openQuickCreate = useUIStore((s) => s.openQuickCreate);

  if (isCollapsed) {
    return (
      <div className="flex h-full w-full flex-col items-center gap-2 border-l bg-card py-4">
        <button
          onClick={() => setIsCollapsed(false)}
          className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
          title="Ouvrir le panneau"
          aria-label="Ouvrir le panneau latéral"
        >
          <PanelRightOpen className="h-4 w-4" />
        </button>
        <div className="mt-2 flex flex-col items-center gap-3 text-muted-foreground">
          <CalendarDays className="h-4 w-4" />
          <ListTodo className="h-4 w-4" />
          <StickyNote className="h-4 w-4" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden border-l bg-card">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Aperçu
        </span>
        <button
          onClick={() => setIsCollapsed(true)}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          title="Réduire le panneau"
          aria-label="Réduire le panneau latéral"
        >
          <PanelRightClose className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-auto p-3">
        {/* MiniCalendar — hidden on the calendar route (redundant there). */}
        {!pathname.startsWith("/calendar") && <MiniCalendar />}
        <UpcomingTasks onAdd={() => openQuickCreate("task")} />
        <QuickNotes />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function MiniCalendar() {
  const [month, setMonth] = useState(() => new Date());

  const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  const eventsQuery = trpc.event.list.useQuery({
    startDate: gridStart,
    endDate: gridEnd,
  });

  const eventDays = useMemo(() => {
    const set = new Set<string>();
    for (const e of eventsQuery.data ?? []) {
      const d = (e as { startAt?: string | Date }).startAt;
      if (d) set.add(format(new Date(d), "yyyy-MM-dd"));
    }
    return set;
  }, [eventsQuery.data]);

  const weekdays = ["L", "M", "M", "J", "V", "S", "D"];

  return (
    <section className="rounded-xl border bg-card p-3">
      <header className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium capitalize">
          {format(month, "MMMM yyyy", { locale: fr })}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setMonth((m) => subMonths(m, 1))}
            className="rounded p-1 text-muted-foreground hover:bg-accent"
            aria-label="Mois précédent"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => setMonth((m) => addMonths(m, 1))}
            className="rounded p-1 text-muted-foreground hover:bg-accent"
            aria-label="Mois suivant"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </header>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {weekdays.map((d, i) => (
          <span key={i} className="py-1 text-[10px] font-medium text-muted-foreground">
            {d}
          </span>
        ))}
        {days.map((day) => {
          const inMonth = isSameMonth(day, month);
          const today = isToday(day);
          const hasEvent = eventDays.has(format(day, "yyyy-MM-dd"));
          return (
            <div
              key={day.toISOString()}
              className={cn(
                "relative flex h-7 items-center justify-center rounded-md text-xs tabular-nums",
                today
                  ? "bg-primary font-semibold text-primary-foreground"
                  : inMonth
                    ? "text-foreground hover:bg-accent"
                    : "text-muted-foreground/40"
              )}
            >
              {format(day, "d")}
              {hasEvent && !today && (
                <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-primary" />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function UpcomingTasks({ onAdd }: { onAdd: () => void }) {
  const query = trpc.task.getTodayPriorities.useQuery();

  return (
    <section className="rounded-xl border bg-card p-3">
      <header className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium">Priorités du jour</span>
        <button
          onClick={onAdd}
          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Ajouter une tâche"
        >
          <Plus className="h-4 w-4" />
        </button>
      </header>

      {query.isPending ? (
        <StateView kind="loading" rows={3} />
      ) : query.isError ? (
        <StateView kind="error" onRetry={() => query.refetch()} />
      ) : query.data.tasks.length === 0 ? (
        <StateView
          kind="empty"
          empty={{
            icon: ListTodo,
            title: "Aucune priorité",
            description: "Rien d'urgent pour aujourd'hui.",
            action: { label: "Ajouter", onClick: onAdd, icon: Plus },
          }}
        />
      ) : (
        <ul className="space-y-1.5">
          {query.data.tasks.map((task) => (
            <li
              key={task.id}
              className="flex items-center gap-2 rounded-md p-1.5 hover:bg-accent"
            >
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  PRIORITY_DOT[task.priority] ?? "bg-muted-foreground"
                )}
              />
              <span className="flex-1 truncate text-sm">{task.title}</span>
              {task.dueAt && (
                <span className="text-[10px] text-muted-foreground tabular-nums">
                  {format(new Date(task.dueAt), "HH:mm")}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */

function QuickNotes() {
  const [draft, setDraft] = useState("");
  const utils = trpc.useUtils();
  const query = trpc.notes.list.useQuery({});

  const createNote = trpc.notes.create.useMutation({
    onSuccess: () => {
      setDraft("");
      utils.notes.list.invalidate();
    },
    onError: (e) => toast.error("Note non enregistrée", { description: e.message }),
  });

  const togglePin = trpc.notes.togglePin.useMutation({
    onSuccess: () => utils.notes.list.invalidate(),
  });

  const submit = () => {
    const content = draft.trim();
    if (!content) return;
    createNote.mutate({ content });
  };

  const notes = useMemo(() => {
    const list = [...(query.data ?? [])];
    list.sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
    return list.slice(0, 6);
  }, [query.data]);

  return (
    <section className="rounded-xl border bg-card p-3">
      <header className="mb-2 flex items-center gap-2">
        <StickyNote className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium">Notes rapides</span>
      </header>

      <div className="mb-2 flex items-center gap-1.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          placeholder="Une note rapide…"
          className="h-8 flex-1 rounded-md border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button
          onClick={submit}
          disabled={createNote.isPending || !draft.trim()}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
          aria-label="Ajouter la note"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {query.isPending ? (
        <StateView kind="loading" rows={2} />
      ) : query.isError ? (
        <StateView kind="error" onRetry={() => query.refetch()} />
      ) : notes.length === 0 ? (
        <p className="py-2 text-center text-xs text-muted-foreground">
          Aucune note pour l&apos;instant.
        </p>
      ) : (
        <ul className="space-y-1">
          {notes.map((note) => (
            <li
              key={note.id}
              className="group flex items-start gap-2 rounded-md p-1.5 hover:bg-accent"
            >
              <span className="flex-1 whitespace-pre-wrap break-words text-sm">
                {note.title ? (
                  <span className="font-medium">{note.title}: </span>
                ) : null}
                {note.content}
              </span>
              <button
                onClick={() => togglePin.mutate({ id: note.id })}
                className="text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
                aria-label={note.isPinned ? "Désépingler" : "Épingler"}
                title={note.isPinned ? "Désépingler" : "Épingler"}
              >
                {note.isPinned ? (
                  <Pin className="h-3.5 w-3.5 fill-current text-primary opacity-100" />
                ) : (
                  <PinOff className="h-3.5 w-3.5" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
