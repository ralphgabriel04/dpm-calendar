"use client";

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus, List, PanelLeftClose, PanelLeft, PanelRightClose, PanelRight, Clock, BarChart3, Eye, Loader2, CalendarX } from "lucide-react";
import { format, addHours, setHours, setMinutes, addMinutes } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import {
  DndContext,
  DragEndEvent,
  DragMoveEvent,
  DragOverlay,
  DragStartEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  pointerWithin,
} from "@dnd-kit/core";
import { Panel, Group } from "react-resizable-panels";
import { useCalendarStore } from "@/stores/calendar.store";
import { useUIStore } from "@/stores/ui.store";
import { useLayoutStore } from "@/stores/layout.store";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/components/ui/Button";
import { ResizableHandle } from "@/shared/components/layout/ResizableHandle";
import { ErrorState, EmptyState } from "@/shared/components/feedback";
import { Modal } from "@/shared/components/ui/Modal";

// Calendar components
import { WeekView, DayView, MonthView, AgendaView, TimelineView, WorkloadView, CalendarSidebar, UnscheduledTasksSidebar } from "@/features/calendar/components/calendar";
import { EventModal, type EventFormData } from "@/features/calendar/components/events";
import { TaskDetailModal } from "@/features/tasks/components/tasks";
import type { CalendarEvent } from "@/lib/calendar/utils";
import { addDays, addWeeks } from "date-fns";

// tRPC hooks
import { trpc } from "@/infrastructure/trpc/client";

interface CalendarSection {
  id: string;
  name: string;
  color?: string | null;
  icon?: string | null;
  position: number;
  isExpanded: boolean;
}

interface Task {
  id: string;
  title: string;
  plannedDuration?: number | null;
}

export default function CalendarPage() {
  const {
    currentDate,
    viewType,
    hoursViewMode,
    setCurrentDate,
    setViewType,
    setHoursViewMode,
    navigatePrev,
    navigateNext,
    navigateToday,
    getViewRange,
  } = useCalendarStore();

  const { eventModalOpen, eventModalMode, openEventModal, closeEventModal } = useUIStore();

  // Layout store for resizable panels
  const {
    panelSizes,
    calendarSidebarCollapsed,
    calendarTasksSidebarCollapsed,
    setPanelSize,
    toggleCalendarSidebar,
    toggleCalendarTasksSidebar,
  } = useLayoutStore();

  // State for new event
  const [newEventData, setNewEventData] = useState<Partial<EventFormData>>({});
  // editingEventId holds the MASTER event id (real DB id). editingOccurrence is
  // non-null only when editing a recurring INSTANCE (its start = occurrence date).
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingOccurrence, setEditingOccurrence] = useState<Date | null>(null);
  // Pending recurring action awaiting a scope choice (this / following / all).
  const [pendingScope, setPendingScope] = useState<
    | {
        kind: "update" | "delete" | "move";
        masterId: string;
        occurrenceDate: Date;
        payload?: {
          title?: string;
          description?: string;
          location?: string;
          startAt?: Date;
          endAt?: Date;
          isAllDay?: boolean;
          calendarId?: string;
          color?: string;
          reminderMinutes?: number[];
          rrule?: string;
        };
      }
    | null
  >(null);

  // State for task detail modal (Focus/Pomodoro mode)
  const [detailTask, setDetailTask] = useState<{
    id: string;
    title: string;
    description?: string;
    channel?: string;
    plannedDuration?: number;
    actualDuration?: number;
    dueAt?: Date;
    startAt?: Date;
  } | null>(null);

  // State for drag overlay
  const [draggedTask, setDraggedTask] = useState<Task | null>(null);

  // Track pointer position during drag for precise hour calculation
  const lastPointerPositionRef = useRef<{ x: number; y: number } | null>(null);

  // Fetch calendars
  const { data: calendarsData, refetch: refetchCalendars } = trpc.calendar.list.useQuery();

  // Fetch user preferences for work hours
  const { data: userPreferences } = trpc.user.getPreferences.useQuery();

  // State for hours view dropdown
  const [hoursDropdownOpen, setHoursDropdownOpen] = useState(false);

  // Fetch sections
  const { data: sectionsData, refetch: refetchSections } = trpc.calendarSection.list.useQuery();

  // Calendar mutations
  const createCalendarMutation = trpc.calendar.create.useMutation({
    onSuccess: () => {
      refetchCalendars();
      toast.success("Calendrier cree avec succes");
    },
    onError: (error) => {
      toast.error("Erreur lors de la creation du calendrier", {
        description: error.message,
      });
    },
  });

  const updateCalendarMutation = trpc.calendar.update.useMutation({
    onSuccess: () => {
      refetchCalendars();
      toast.success("Calendrier modifie");
    },
    onError: (error) => {
      toast.error("Erreur lors de la modification", {
        description: error.message,
      });
    },
  });

  const deleteCalendarMutation = trpc.calendar.delete.useMutation({
    onSuccess: () => {
      refetchCalendars();
      toast.success("Calendrier supprime");
    },
    onError: (error) => {
      toast.error("Erreur lors de la suppression", {
        description: error.message,
      });
    },
  });

  // Section mutations
  const createSectionMutation = trpc.calendarSection.create.useMutation({
    onSuccess: () => {
      refetchSections();
      toast.success("Section creee");
    },
    onError: (error) => {
      toast.error("Erreur lors de la creation de la section", {
        description: error.message,
      });
    },
  });

  const updateSectionMutation = trpc.calendarSection.update.useMutation({
    onSuccess: () => {
      refetchSections();
      toast.success("Section modifiee");
    },
    onError: (error) => {
      toast.error("Erreur lors de la modification", {
        description: error.message,
      });
    },
  });

  const deleteSectionMutation = trpc.calendarSection.delete.useMutation({
    onSuccess: () => {
      refetchSections();
      refetchCalendars();
      toast.success("Section supprimee");
    },
    onError: (error) => {
      toast.error("Erreur lors de la suppression", {
        description: error.message,
      });
    },
  });

  const moveCalendarMutation = trpc.calendarSection.moveCalendar.useMutation({
    onSuccess: () => {
      refetchCalendars();
      toast.success("Calendrier deplace");
    },
    onError: (error) => {
      toast.error("Erreur lors du deplacement", {
        description: error.message,
      });
    },
  });

  // Get date range for fetching events
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const viewRange = useMemo(() => getViewRange(), [currentDate, viewType]);
  const utils = trpc.useUtils();

  // Query input shared by the events query AND the optimistic move/resize cache
  // writes (they must target the exact same cache entry).
  const eventQueryInput = useMemo(
    () => ({
      startDate: viewRange.start,
      endDate: viewRange.end,
      // Visibility is server-persisted (calendar.isVisible via toggleVisibility);
      // filter events to the currently-visible calendars.
      calendarIds: calendarsData
        ? calendarsData.filter((c) => c.isVisible).map((c) => c.id)
        : undefined,
    }),
    [viewRange, calendarsData]
  );

  // Fetch events. placeholderData keeps the previous range visible while a new
  // range loads, so navigating dates/views never flashes an empty grid.
  const {
    data: eventsData,
    refetch: refetchEvents,
    isError: eventsError,
    isLoading: eventsLoading,
    isFetching: eventsFetching,
  } = trpc.event.list.useQuery(eventQueryInput, {
    placeholderData: (prev) => prev,
  });

  // Fetch unscheduled tasks
  const { refetch: refetchTasks } = trpc.task.getUnscheduled.useQuery();

  // Persist calendar visibility server-side.
  const toggleVisibilityMutation = trpc.calendar.toggleVisibility.useMutation({
    onSuccess: () => refetchCalendars(),
  });

  // Create event mutation
  const createEventMutation = trpc.event.create.useMutation({
    onSuccess: () => {
      refetchEvents();
      closeEventModal();
      toast.success("Evenement cree");
    },
    onError: (error) => {
      toast.error("Erreur lors de la creation de l'evenement", {
        description: error.message,
      });
    },
  });

  // Update event mutation
  const updateEventMutation = trpc.event.update.useMutation({
    onSuccess: () => {
      refetchEvents();
      closeEventModal();
      setEditingEventId(null);
      setEditingOccurrence(null);
    },
    onError: (error) => {
      toast.error("Erreur lors de la modification", {
        description: error.message,
      });
    },
  });

  // Delete event mutation
  const deleteEventMutation = trpc.event.delete.useMutation({
    onSuccess: () => {
      refetchEvents();
      closeEventModal();
      setEditingEventId(null);
      setEditingOccurrence(null);
      toast.success("Événement supprimé");
    },
    onError: (error) => {
      toast.error("Erreur lors de la suppression", { description: error.message });
    },
  });

  // Full event for edit — supplies fields absent from the list payload
  // (reminderMinutes) so editing never silently drops reminders.
  const editingEventQuery = trpc.event.get.useQuery(
    { id: editingEventId ?? "" },
    { enabled: !!editingEventId }
  );
  useEffect(() => {
    const full = editingEventQuery.data;
    if (!full || full.id !== editingEventId) return;
    setNewEventData((prev) => ({
      ...prev,
      reminderMinutes: full.reminderMinutes ?? [15],
    }));
  }, [editingEventQuery.data, editingEventId]);

  // Schedule task mutation (time blocking)
  const scheduleTaskMutation = trpc.task.scheduleTask.useMutation({
    onSuccess: () => {
      refetchEvents();
      refetchTasks();
      // Broad invalidation so task.list / getUnscheduled refresh everywhere.
      utils.task.invalidate();
      toast.success("Tache planifiee");
    },
    onError: (error) => {
      toast.error("Erreur lors de la planification", {
        description: error.message,
      });
    },
  });

  // Update task mutation (for detail modal actions)
  const updateTaskMutation = trpc.task.update.useMutation({
    onSuccess: () => {
      refetchEvents();
      refetchTasks();
      setDetailTask(null);
    },
    onError: (error) => {
      toast.error("Erreur lors de la mise a jour", {
        description: error.message,
      });
    },
  });

  // DnD Sensors
  const mouseSensor = useSensor(MouseSensor, {
    activationConstraint: { distance: 5 },
  });
  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: { delay: 250, tolerance: 5 },
  });
  const sensors = useSensors(mouseSensor, touchSensor);

  // Transform events to CalendarEvent format
  const events: CalendarEvent[] = useMemo(() => {
    if (!eventsData) return [];
    return eventsData.map((event) => ({
      id: event.id,
      title: event.title,
      startAt: new Date(event.startAt),
      endAt: new Date(event.endAt),
      isAllDay: event.isAllDay,
      color: event.color || undefined,
      calendarId: event.calendarId,
      calendar: event.calendar
        ? { color: event.calendar.color, name: event.calendar.name }
        : undefined,
    }));
  }, [eventsData]);

  // Transform calendars for sidebar
  const calendars = useMemo(() => {
    if (!calendarsData) return [];
    return calendarsData.map((cal) => ({
      id: cal.id,
      name: cal.name,
      color: cal.color,
      isVisible: cal.isVisible,
      provider: cal.provider,
      isDefault: cal.isDefault,
      sectionId: cal.sectionId,
    }));
  }, [calendarsData]);

  // Transform sections for sidebar
  const sections: CalendarSection[] = useMemo(() => {
    if (!sectionsData) return [];
    return sectionsData.map((section) => ({
      id: section.id,
      name: section.name,
      color: section.color,
      icon: section.icon,
      position: section.position,
      isExpanded: section.isExpanded,
    }));
  }, [sectionsData]);

  // Calculate start/end hours based on view mode and user preferences
  const { calendarStartHour, calendarEndHour } = useMemo(() => {
    switch (hoursViewMode) {
      case "full":
        return { calendarStartHour: 0, calendarEndHour: 24 };
      case "work-hours":
        if (userPreferences?.weeklyWorkHours) {
          // Parse weekly work hours to find earliest start and latest end
          const weeklyHours = userPreferences.weeklyWorkHours as Record<string, { enabled: boolean; slots: { start: string; end: string }[] }>;
          let earliestStart = 24;
          let latestEnd = 0;

          Object.values(weeklyHours).forEach((day) => {
            if (day.enabled && day.slots) {
              day.slots.forEach((slot) => {
                const startParts = slot.start.split(":");
                const endParts = slot.end.split(":");
                const startHour = parseInt(startParts[0] || "0", 10);
                const endHour = parseInt(endParts[0] || "0", 10);
                const endMinutes = parseInt(endParts[1] || "0", 10);

                if (startHour < earliestStart) earliestStart = startHour;
                // Round up if there are minutes
                const adjustedEndHour = endMinutes > 0 ? endHour + 1 : endHour;
                if (adjustedEndHour > latestEnd) latestEnd = adjustedEndHour;
              });
            }
          });

          // If no valid hours found, fall back to business hours
          if (earliestStart === 24 || latestEnd === 0) {
            return { calendarStartHour: 6, calendarEndHour: 22 };
          }

          // Add some padding (1 hour before and after)
          return {
            calendarStartHour: Math.max(0, earliestStart - 1),
            calendarEndHour: Math.min(24, latestEnd + 1),
          };
        } else if (userPreferences?.workingHoursStart && userPreferences?.workingHoursEnd) {
          // Fall back to simple working hours
          const startParts = userPreferences.workingHoursStart.split(":");
          const endParts = userPreferences.workingHoursEnd.split(":");
          const startHour = parseInt(startParts[0] || "9", 10);
          const endHour = parseInt(endParts[0] || "17", 10);
          return {
            calendarStartHour: Math.max(0, startHour - 1),
            calendarEndHour: Math.min(24, endHour + 1),
          };
        }
        return { calendarStartHour: 6, calendarEndHour: 22 };
      case "business":
      default:
        return { calendarStartHour: 6, calendarEndHour: 22 };
    }
  }, [hoursViewMode, userPreferences]);

  // Hours view mode options
  const hoursViewModeLabels: Record<string, string> = {
    full: "24 heures",
    business: "Heures bureau",
    "work-hours": "Mes heures",
  };

  // Calendar CRUD handlers
  const handleCreateCalendar = useCallback((name: string, color: string, sectionId?: string) => {
    createCalendarMutation.mutate({ name, color, sectionId });
  }, [createCalendarMutation]);

  const handleUpdateCalendar = useCallback((id: string, name: string, color: string) => {
    updateCalendarMutation.mutate({ id, name, color });
  }, [updateCalendarMutation]);

  const handleDeleteCalendar = useCallback((id: string) => {
    deleteCalendarMutation.mutate({ id });
  }, [deleteCalendarMutation]);

  // Section CRUD handlers
  const handleCreateSection = useCallback((name: string, color?: string) => {
    createSectionMutation.mutate({ name, color });
  }, [createSectionMutation]);

  const handleUpdateSection = useCallback((id: string, name: string, color?: string) => {
    updateSectionMutation.mutate({ id, name, color });
  }, [updateSectionMutation]);

  const handleDeleteSection = useCallback((id: string) => {
    deleteSectionMutation.mutate({ id });
  }, [deleteSectionMutation]);

  const handleMoveCalendarToSection = useCallback((calendarId: string, sectionId: string | null) => {
    moveCalendarMutation.mutate({ calendarId, sectionId });
  }, [moveCalendarMutation]);

  const handleToggleSectionExpanded = useCallback((id: string, isExpanded: boolean) => {
    updateSectionMutation.mutate({ id, isExpanded });
  }, [updateSectionMutation]);

  // Calendar selector for event form
  const calendarOptions = useMemo(() => {
    if (!calendarsData) return [];
    return calendarsData.map((cal) => ({
      id: cal.id,
      name: cal.name,
      color: cal.color,
    }));
  }, [calendarsData]);

  const viewLabels: Record<string, string> = {
    day: "Jour",
    week: "Semaine",
    month: "Mois",
    agenda: "Agenda",
    timeline: "Timeline",
    workload: "Charge",
  };

  const formatTitle = () => {
    if (viewType === "day") {
      return format(currentDate, "EEEE d MMMM yyyy", { locale: fr });
    } else if (viewType === "week") {
      return format(currentDate, "MMMM yyyy", { locale: fr });
    } else {
      return format(currentDate, "MMMM yyyy", { locale: fr });
    }
  };

  // Handle slot click (create new event)
  const handleSlotClick = (date: Date, time: Date) => {
    const startAt = new Date(date);
    startAt.setHours(time.getHours(), time.getMinutes(), 0, 0);

    setNewEventData({
      startAt,
      endAt: addHours(startAt, 1),
      calendarId: calendarOptions[0]?.id,
    });
    openEventModal("create");
  };

  // Handle event click — open the EventModal in edit mode, prefilled from the
  // real event (found in the already-loaded event list). event.update on submit.
  const handleEventClick = (event: CalendarEvent) => {
    const raw = eventsData?.find((e) => e.id === event.id);
    if (!raw) return;
    setNewEventData({
      title: raw.title,
      description: raw.description ?? "",
      location: raw.location ?? "",
      startAt: new Date(raw.startAt),
      endAt: new Date(raw.endAt),
      isAllDay: raw.isAllDay,
      calendarId: raw.calendarId,
      color: raw.color ?? undefined,
      rrule: raw.rrule ?? undefined,
    });
    // Operate on the master id; track the occurrence date for recurring instances.
    setEditingEventId(raw.originalEventId ?? raw.id);
    setEditingOccurrence(raw.isRecurrenceInstance ? new Date(raw.startAt) : null);
    openEventModal("edit");
  };

  // Task detail modal handlers
  const handleTaskSnooze = (taskId: string) => {
    const task = detailTask;
    if (task) {
      updateTaskMutation.mutate({
        id: taskId,
        dueAt: addDays(task.dueAt || new Date(), 1),
      });
    }
  };

  const handleTaskMoveToNextWeek = (taskId: string) => {
    const task = detailTask;
    if (task) {
      updateTaskMutation.mutate({
        id: taskId,
        dueAt: addWeeks(task.dueAt || new Date(), 1),
      });
    }
  };

  const handleTaskMoveToBacklog = (taskId: string) => {
    updateTaskMutation.mutate({
      id: taskId,
      dueAt: null,
    });
  };

  // Handle day click in month view
  const handleDayClick = (date: Date) => {
    setCurrentDate(date);
    setViewType("day");
  };

  // --- Conflict detection (client-side, non-blocking warning) ---
  const findConflict = useCallback(
    (startAt: Date, endAt: Date, ignoreId?: string) =>
      events.find(
        (e) =>
          e.id !== ignoreId &&
          !e.isAllDay &&
          startAt < e.endAt &&
          endAt > e.startAt
      ),
    [events]
  );
  const warnOverlap = useCallback(
    (startAt: Date, endAt: Date, ignoreId?: string) => {
      const c = findConflict(startAt, endAt, ignoreId);
      if (c) toast.warning(`Chevauchement avec « ${c.title} »`);
    },
    [findConflict]
  );

  // Apply new times to an event with an OPTIMISTIC cache write + rollback on
  // error. The block stays at the dropped/resized position instantly; the shared
  // updateEventMutation.onSuccess refetch then reconciles with server truth.
  const MIN_EVENT_MINUTES = 15;
  const applyEventTimes = useCallback(
    (event: CalendarEvent, startAt: Date, endAt: Date) => {
      utils.event.list.cancel(eventQueryInput);
      const previous = utils.event.list.getData(eventQueryInput);
      utils.event.list.setData(eventQueryInput, (old) =>
        old?.map((e) =>
          e.id === event.id ? { ...e, startAt, endAt } : e
        )
      );
      updateEventMutation.mutate(
        { id: event.id, startAt, endAt },
        {
          onError: () => {
            // Roll back the optimistic write (hook onError shows the toast).
            if (previous) utils.event.list.setData(eventQueryInput, previous);
          },
        }
      );
    },
    [utils, eventQueryInput, updateEventMutation]
  );

  // A recurring instance drag/resize must ask for scope, never silently change
  // the whole series. Returns true if the action was intercepted.
  const promptScopeForRecurring = (
    event: CalendarEvent,
    startAt: Date,
    endAt: Date
  ): boolean => {
    const raw = eventsData?.find((e) => e.id === event.id);
    if (raw?.isRecurrenceInstance && raw.originalEventId) {
      setPendingScope({
        kind: "move",
        masterId: raw.originalEventId,
        occurrenceDate: new Date(raw.startAt),
        payload: { startAt, endAt },
      });
      return true;
    }
    return false;
  };

  // Handle event move (drag & drop)
  const handleEventMove = (event: CalendarEvent, newStart: Date, newEnd: Date) => {
    if (promptScopeForRecurring(event, newStart, newEnd)) return;
    if (!event.isAllDay) warnOverlap(newStart, newEnd, event.id);
    applyEventTimes(event, newStart, newEnd);
  };

  // Handle event resize — enforce a minimum duration.
  const handleEventResize = (event: CalendarEvent, newStart: Date, newEnd: Date) => {
    let end = newEnd;
    if (end.getTime() - newStart.getTime() < MIN_EVENT_MINUTES * 60_000) {
      end = new Date(newStart.getTime() + MIN_EVENT_MINUTES * 60_000);
    }
    if (promptScopeForRecurring(event, newStart, end)) return;
    if (!event.isAllDay) warnOverlap(newStart, end, event.id);
    applyEventTimes(event, newStart, end);
  };

  // Handle task drop on calendar (time blocking)
  const handleTaskDrop = useCallback((task: Task, startAt: Date, endAt: Date) => {
    scheduleTaskMutation.mutate({
      taskId: task.id,
      startAt,
      endAt,
      calendarId: calendarOptions[0]?.id,
      createEvent: true,
    });
  }, [scheduleTaskMutation, calendarOptions]);

  // Handle create event
  const handleCreateEvent = () => {
    const now = new Date();
    const startAt = setMinutes(setHours(now, now.getHours() + 1), 0);

    setNewEventData({
      startAt,
      endAt: addHours(startAt, 1),
      calendarId: calendarOptions[0]?.id,
    });
    openEventModal("create");
  };

  // Handle submit event form (create or edit)
  const handleSubmitEvent = (data: EventFormData) => {
    const payload = {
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
    };
    if (!payload.isAllDay && !editingOccurrence) {
      warnOverlap(payload.startAt, payload.endAt, editingEventId ?? undefined);
    }

    if (eventModalMode === "edit" && editingEventId) {
      if (editingOccurrence) {
        // Recurring instance → choose scope before applying.
        setPendingScope({
          kind: "update",
          masterId: editingEventId,
          occurrenceDate: editingOccurrence,
          payload,
        });
      } else {
        updateEventMutation.mutate({ id: editingEventId, ...payload });
      }
    } else {
      createEventMutation.mutate(payload);
    }
  };

  // Delete the event currently being edited (recurring instance → scope prompt)
  const handleDeleteEvent = () => {
    if (!editingEventId) return;
    if (editingOccurrence) {
      setPendingScope({
        kind: "delete",
        masterId: editingEventId,
        occurrenceDate: editingOccurrence,
      });
      closeEventModal();
    } else {
      deleteEventMutation.mutate({ id: editingEventId });
    }
  };

  // Execute a pending recurring action with the chosen scope.
  const executeScope = (scope: "single" | "this_and_future" | "all") => {
    const p = pendingScope;
    setPendingScope(null);
    if (!p) return;
    if (p.kind === "delete") {
      deleteEventMutation.mutate({
        id: p.masterId,
        deleteType: scope,
        occurrenceDate: p.occurrenceDate,
      });
    } else {
      // "update" and "move" both apply through event.update with a scope.
      updateEventMutation.mutate({
        id: p.masterId,
        updateScope: scope,
        occurrenceDate: p.occurrenceDate,
        ...(p.payload ?? {}),
      });
    }
  };

  // Handle toggle calendar visibility
  const handleToggleCalendar = (calendarId: string) => {
    toggleVisibilityMutation.mutate({ id: calendarId });
  };

  // Show only this calendar (or, if it's already the only visible one, show all).
  // Implemented via server toggles since there is no "set visibility" procedure.
  const handleShowOnlyThisCalendar = (calendarId: string) => {
    const visible = calendars.filter((c) => c.isVisible);
    const isOnlyThis = visible.length === 1 && visible[0].id === calendarId;
    for (const cal of calendars) {
      const shouldBeVisible = isOnlyThis ? true : cal.id === calendarId;
      if (cal.isVisible !== shouldBeVisible) {
        toggleVisibilityMutation.mutate({ id: cal.id });
      }
    }
  };

  // Global drag start handler
  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { active } = event;
    if (active.data.current?.type === "task") {
      setDraggedTask(active.data.current.task as Task);
    }
  }, []);

  // Track pointer position during drag
  const handleDragMove = useCallback((event: DragMoveEvent) => {
    // Store the current pointer position from the activator event
    const activatorEvent = event.activatorEvent as PointerEvent | MouseEvent | TouchEvent;
    if (activatorEvent) {
      if ('clientX' in activatorEvent) {
        lastPointerPositionRef.current = {
          x: activatorEvent.clientX + (event.delta?.x || 0),
          y: activatorEvent.clientY + (event.delta?.y || 0),
        };
      } else if ('touches' in activatorEvent && activatorEvent.touches[0]) {
        lastPointerPositionRef.current = {
          x: activatorEvent.touches[0].clientX + (event.delta?.x || 0),
          y: activatorEvent.touches[0].clientY + (event.delta?.y || 0),
        };
      }
    }
  }, []);

  // Global drag end handler
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    setDraggedTask(null);

    if (!over) {
      lastPointerPositionRef.current = null;
      return;
    }

    const dragData = active.data.current;
    const dropData = over.data.current as {
      type: string;
      date: Date;
      startHour?: number;
      hourHeight?: number;
    } | undefined;

    if (!dropData) {
      lastPointerPositionRef.current = null;
      return;
    }

    // Handle task drop on calendar
    if (dragData?.type === "task" && dropData.type === "dayColumn") {
      const task = dragData.task as Task;
      const duration = task.plannedDuration || 60;

      const newStart = new Date(dropData.date);

      // Calculate the hour from pointer position if available
      if (lastPointerPositionRef.current && over.rect && dropData.hourHeight) {
        const startHour = dropData.startHour || 0;
        const relativeY = lastPointerPositionRef.current.y - over.rect.top;
        const totalMinutes = (relativeY / dropData.hourHeight) * 60 + startHour * 60;
        const roundedMinutes = Math.round(totalMinutes / 15) * 15; // Round to 15-min intervals

        const hours = Math.floor(roundedMinutes / 60);
        const minutes = roundedMinutes % 60;

        // Clamp hours to valid range
        const clampedHours = Math.max(0, Math.min(23, hours));
        const clampedMinutes = clampedHours === 23 ? Math.min(45, minutes) : minutes;

        newStart.setHours(clampedHours, clampedMinutes, 0, 0);
      } else {
        newStart.setHours(9, 0, 0, 0); // Default to 9 AM
      }

      const newEnd = addMinutes(newStart, duration);
      handleTaskDrop(task, newStart, newEnd);
    }

    lastPointerPositionRef.current = null;
  }, [handleTaskDrop]);

  // Render the appropriate view
  const renderView = () => {
    const commonProps = {
      events,
      onEventClick: handleEventClick,
      onSlotClick: handleSlotClick,
      onEventMove: handleEventMove,
      onEventResize: handleEventResize,
      onTaskDrop: handleTaskDrop,
    };

    switch (viewType) {
      case "day":
        return <DayView date={currentDate} startHour={calendarStartHour} endHour={calendarEndHour} {...commonProps} />;
      case "week":
        return <WeekView date={currentDate} startHour={calendarStartHour} endHour={calendarEndHour} {...commonProps} />;
      case "month":
        return (
          <MonthView
            date={currentDate}
            events={events}
            onEventClick={handleEventClick}
            onDayClick={handleDayClick}
          />
        );
      case "agenda":
        return (
          <AgendaView
            date={currentDate}
            events={events}
            onEventClick={handleEventClick}
          />
        );
      case "timeline":
        return (
          <TimelineView
            currentDate={currentDate}
            onDateChange={setCurrentDate}
            events={events}
            onEventClick={handleEventClick}
          />
        );
      case "workload":
        return (
          <WorkloadView
            currentDate={currentDate}
            onDateChange={setCurrentDate}
            events={events}
            onDayClick={handleDayClick}
          />
        );
      default:
        return null;
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
    >
      <Group
        orientation="horizontal"
        id="calendar-layout"
        className="h-full"
      >
        {/* Left Sidebar Panel */}
        <Panel
          id="calendar-sidebar"
          defaultSize={calendarSidebarCollapsed ? "3%" : `${panelSizes.calendarSidebar}%`}
          minSize="3%"
          maxSize="30%"
          collapsible
          collapsedSize="3%"
          className="hidden lg:block"
          onResize={(panelSize) => {
            if (!calendarSidebarCollapsed && panelSize.asPercentage > 3) {
              setPanelSize("calendarSidebar", panelSize.asPercentage);
            }
          }}
        >
          <CalendarSidebar
            currentDate={currentDate}
            viewType={viewType}
            onDateChange={setCurrentDate}
            calendars={calendars}
            sections={sections}
            events={events}
            onToggleCalendar={handleToggleCalendar}
            onShowOnlyThisCalendar={handleShowOnlyThisCalendar}
            onCreateEvent={handleCreateEvent}
            onEventClick={handleEventClick}
            onCreateCalendar={handleCreateCalendar}
            onUpdateCalendar={handleUpdateCalendar}
            onDeleteCalendar={handleDeleteCalendar}
            onMoveCalendarToSection={handleMoveCalendarToSection}
            onCreateSection={handleCreateSection}
            onUpdateSection={handleUpdateSection}
            onDeleteSection={handleDeleteSection}
            onToggleSectionExpanded={handleToggleSectionExpanded}
            isCollapsed={calendarSidebarCollapsed}
            onToggleCollapse={toggleCalendarSidebar}
            className="flex flex-col border-r h-full w-full"
          />
        </Panel>

        <ResizableHandle disabled={calendarSidebarCollapsed} className="hidden lg:flex" />

        {/* Main calendar area */}
        <Panel id="calendar-main" minSize="30%">
          <div className="flex flex-col min-w-0 h-full overflow-hidden">
          {/* Calendar Header */}
          <header className="flex items-center justify-between border-b bg-card px-3 py-2 md:px-4 md:py-3">
            <div className="flex items-center gap-2 md:gap-4">
              {/* Left panel toggle */}
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleCalendarSidebar}
                className="h-8 w-8 p-0 hidden lg:flex"
              >
                {calendarSidebarCollapsed ? (
                  <PanelLeft className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </Button>

              {/* Navigation */}
              <div className="flex items-center gap-1">
                <button
                  onClick={navigatePrev}
                  className="p-1.5 md:p-2 rounded-md hover:bg-accent"
                >
                  <ChevronLeft className="h-4 w-4 md:h-5 md:w-5" />
                </button>
                <button
                  onClick={navigateToday}
                  className="px-2 py-1 md:px-3 md:py-1.5 text-xs md:text-sm font-medium rounded-md hover:bg-accent"
                >
                  Aujourd&apos;hui
                </button>
                <button
                  onClick={navigateNext}
                  className="p-1.5 md:p-2 rounded-md hover:bg-accent"
                >
                  <ChevronRight className="h-4 w-4 md:h-5 md:w-5" />
                </button>
              </div>

              {/* Current date */}
              <h2 className="text-sm md:text-lg font-semibold capitalize hidden sm:block">{formatTitle()}</h2>
            </div>

            <div className="flex items-center gap-2 md:gap-4">
              {/* View toggle */}
              <div className="flex rounded-lg border bg-muted p-0.5">
                {(["day", "week", "month", "agenda", "timeline", "workload"] as const).map((view) => (
                  <button
                    key={view}
                    onClick={() => setViewType(view)}
                    className={cn(
                      "px-2 py-1 md:px-3 md:py-1 text-xs md:text-sm font-medium rounded-md transition-colors",
                      viewType === view
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                    title={viewLabels[view]}
                  >
                    {view === "agenda" ? (
                      <List className="h-4 w-4" />
                    ) : view === "timeline" ? (
                      <Clock className="h-4 w-4" />
                    ) : view === "workload" ? (
                      <BarChart3 className="h-4 w-4" />
                    ) : (
                      viewLabels[view]
                    )}
                  </button>
                ))}
              </div>

              {/* Hours view mode dropdown - only for day/week views */}
              {(viewType === "day" || viewType === "week") && (
                <div className="relative hidden md:block">
                  <button
                    onClick={() => setHoursDropdownOpen(!hoursDropdownOpen)}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors",
                      hoursDropdownOpen
                        ? "bg-accent border-accent"
                        : "bg-background hover:bg-accent"
                    )}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{hoursViewModeLabels[hoursViewMode]}</span>
                  </button>
                  {hoursDropdownOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setHoursDropdownOpen(false)}
                      />
                      <div className="absolute right-0 top-full mt-1 z-50 bg-popover border rounded-lg shadow-lg overflow-hidden min-w-[140px]">
                        {(["business", "work-hours", "full"] as const).map((mode) => (
                          <button
                            key={mode}
                            onClick={() => {
                              setHoursViewMode(mode);
                              setHoursDropdownOpen(false);
                            }}
                            className={cn(
                              "w-full px-3 py-2 text-left text-sm transition-colors flex items-center justify-between",
                              hoursViewMode === mode
                                ? "bg-accent text-accent-foreground"
                                : "hover:bg-accent/50"
                            )}
                          >
                            <span>{hoursViewModeLabels[mode]}</span>
                            {hoursViewMode === mode && (
                              <span className="text-primary">✓</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Right panel toggle */}
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleCalendarTasksSidebar}
                className="h-8 w-8 p-0 hidden lg:flex"
              >
                {calendarTasksSidebarCollapsed ? (
                  <PanelRight className="h-4 w-4" />
                ) : (
                  <PanelRightClose className="h-4 w-4" />
                )}
              </Button>

              {/* Add event button (mobile) */}
              <button
                onClick={handleCreateEvent}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 lg:hidden"
              >
                <Plus className="h-4 w-4" />
                Nouvel événement
              </button>
            </div>
          </header>

          {/* Calendar Grid — with loading / empty / error states */}
          <div className="relative flex-1 overflow-hidden min-h-0">
            {/* Subtle background-refresh indicator (never hides the grid) */}
            {eventsFetching && !eventsError && (
              <div className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-primary/50" />
            )}
            {eventsError ? (
              <div className="flex h-full items-center justify-center">
                <ErrorState
                  onRetry={() => refetchEvents()}
                  description="Impossible de charger les événements du calendrier."
                />
              </div>
            ) : eventsLoading && !eventsData ? (
              <div className="flex h-full items-center justify-center">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Chargement du calendrier…
                </div>
              </div>
            ) : events.length === 0 &&
              (viewType === "agenda" || viewType === "timeline" || viewType === "workload") ? (
              <div className="flex h-full items-center justify-center">
                <EmptyState
                  icon={CalendarX}
                  title="Aucun événement"
                  description="Aucun événement planifié sur cette période."
                  action={{ label: "Nouvel événement", onClick: handleCreateEvent, icon: Plus }}
                />
              </div>
            ) : (
              renderView()
            )}
          </div>
          </div>
        </Panel>

        <ResizableHandle disabled={calendarTasksSidebarCollapsed} className="hidden lg:flex" />

        {/* Right Sidebar Panel - Unscheduled Tasks */}
        <Panel
          id="calendar-tasks-sidebar"
          defaultSize={calendarTasksSidebarCollapsed ? "3%" : `${panelSizes.calendarTasksSidebar}%`}
          minSize="3%"
          maxSize="30%"
          collapsible
          collapsedSize="3%"
          className="hidden lg:block"
          onResize={(panelSize) => {
            if (!calendarTasksSidebarCollapsed && panelSize.asPercentage > 3) {
              setPanelSize("calendarTasksSidebar", panelSize.asPercentage);
            }
          }}
        >
          <UnscheduledTasksSidebar
            isCollapsed={calendarTasksSidebarCollapsed}
            className="flex flex-col h-full w-full"
          />
        </Panel>
      </Group>

      {/* Event Modal */}
      <EventModal
        open={eventModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            closeEventModal();
            setEditingEventId(null);
            setEditingOccurrence(null);
          }
        }}
        initialData={newEventData}
        calendars={calendarOptions}
        onSubmit={handleSubmitEvent}
        onDelete={eventModalMode === "edit" ? handleDeleteEvent : undefined}
        isLoading={
          createEventMutation.isPending ||
          updateEventMutation.isPending ||
          deleteEventMutation.isPending
        }
        mode={eventModalMode}
      />

      {/* Recurring-event scope prompt (this / following / all) */}
      <Modal
        open={!!pendingScope}
        onOpenChange={(open) => {
          if (!open) setPendingScope(null);
        }}
        title={
          pendingScope?.kind === "delete"
            ? "Supprimer l'événement récurrent"
            : "Modifier l'événement récurrent"
        }
        className="max-w-sm"
      >
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Cette action concerne un événement récurrent. Que souhaitez-vous
            appliquer&nbsp;?
          </p>
          <div className="flex flex-col gap-2">
            <Button variant="outline" onClick={() => executeScope("single")}>
              Cet événement
            </Button>
            <Button
              variant="outline"
              onClick={() => executeScope("this_and_future")}
            >
              Cet événement et les suivants
            </Button>
            <Button variant="outline" onClick={() => executeScope("all")}>
              Toute la série
            </Button>
            <Button variant="ghost" onClick={() => setPendingScope(null)}>
              Annuler
            </Button>
          </div>
        </div>
      </Modal>

      {/* Task Detail Modal (Focus/Pomodoro mode) */}
      {detailTask && (
        <TaskDetailModal
          isOpen={!!detailTask}
          onClose={() => setDetailTask(null)}
          task={detailTask}
          events={events}
          onSnooze={handleTaskSnooze}
          onMoveToNextWeek={handleTaskMoveToNextWeek}
          onMoveToBacklog={handleTaskMoveToBacklog}
          onUpdate={(taskId, data) => {
            updateTaskMutation.mutate({
              id: taskId,
              ...data,
            });
          }}
        />
      )}

      {/* Global Drag Overlay */}
      <DragOverlay dropAnimation={null}>
        {draggedTask && (
          <div
            className="rounded-md px-3 py-2 shadow-xl bg-primary text-primary-foreground"
            style={{ width: 180 }}
          >
            <div className="font-medium text-sm truncate">{draggedTask.title}</div>
            <div className="text-xs opacity-80">
              {draggedTask.plannedDuration || 60} min
            </div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
