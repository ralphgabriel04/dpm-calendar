"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import { useUIStore } from "@/stores/ui.store";
import { trpc } from "@/infrastructure/trpc/client";
import {
  TaskModal,
  type TaskFormData,
} from "@/features/tasks/components/tasks";
import {
  EventModal,
  type EventFormData,
} from "@/features/calendar/components/events";

/**
 * Single global creation surface (Wave 1). Mounted once in the dashboard shell,
 * driven by `ui.store` quick-create flags. Every global "create" trigger
 * (⌘K palette, sidebar "+", mobile FAB, right sidebar) routes here, so creating
 * a task/event works on ANY page — not only pages that mount their own editor.
 *
 * Wired to the REAL backend (`task.create` / `event.create`) with broad cache
 * invalidation so new items appear immediately in every live view. No mock.
 *
 * Page-owned modals (calendar slot → event, task detail edit) remain for their
 * in-context flows; they hit the same mutations. This is one backend, several
 * entry points — not a competing create system.
 */
export function CreateModalHost() {
  const {
    quickCreateOpen,
    quickCreateType,
    quickCreateDefaultDate,
    closeQuickCreate,
  } = useUIStore();

  const utils = trpc.useUtils();

  const isEvent = quickCreateType === "event";

  const calendarsQuery = trpc.calendar.list.useQuery(undefined, {
    enabled: quickCreateOpen && isEvent,
  });

  const calendarOptions = useMemo(
    () =>
      (calendarsQuery.data ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
      })),
    [calendarsQuery.data]
  );

  const createTask = trpc.task.create.useMutation({
    onSuccess: () => {
      // Broad invalidation: task lives in many views.
      utils.task.invalidate();
      utils.dashboard.invalidate();
      toast.success("Tâche créée");
      closeQuickCreate();
    },
    onError: (e) => toast.error("Échec de la création", { description: e.message }),
  });

  const createEvent = trpc.event.create.useMutation({
    onSuccess: () => {
      utils.event.invalidate();
      utils.task.invalidate(); // unscheduled count can change
      utils.dashboard.invalidate();
      toast.success("Événement créé");
      closeQuickCreate();
    },
    onError: (e) => toast.error("Échec de la création", { description: e.message }),
  });

  const handleSubmitTask = (data: TaskFormData) => {
    createTask.mutate({
      title: data.title,
      description: data.description,
      dueAt: data.dueAt,
      plannedStartAt: data.plannedStartAt,
      priority: data.priority,
      tags: data.tags,
      plannedDuration: data.plannedDuration,
      estimatedEnergy: data.estimatedEnergy,
    });
  };

  const handleSubmitEvent = (data: EventFormData) => {
    createEvent.mutate({
      title: data.title,
      description: data.description,
      location: data.location,
      startAt: data.startAt,
      endAt: data.endAt,
      isAllDay: data.isAllDay,
      calendarId: data.calendarId,
      color: data.color,
      reminderMinutes: data.reminderMinutes,
      rrule: data.rrule,
    });
  };

  // Default an event to the requested slot (1h block) when a date was supplied.
  const eventInitialData = useMemo<Partial<EventFormData> | undefined>(() => {
    if (!isEvent) return undefined;
    const start = quickCreateDefaultDate ?? undefined;
    if (!start) return undefined;
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    return { startAt: start, endAt: end };
  }, [isEvent, quickCreateDefaultDate]);

  if (isEvent) {
    return (
      <EventModal
        open={quickCreateOpen}
        onOpenChange={(open) => {
          if (!open) closeQuickCreate();
        }}
        initialData={eventInitialData}
        calendars={calendarOptions}
        onSubmit={handleSubmitEvent}
        isLoading={createEvent.isPending}
        mode="create"
      />
    );
  }

  return (
    <TaskModal
      open={quickCreateOpen}
      onOpenChange={(open) => {
        if (!open) closeQuickCreate();
      }}
      onSubmit={handleSubmitTask}
      isLoading={createTask.isPending}
      mode="create"
    />
  );
}
