import { z } from "zod";
import { createTRPCRouter } from "@/infrastructure/trpc/context";
import { protectedProcedure } from "@/infrastructure/trpc/procedures";
import { emitLearningEvent } from "@/features/academy/server/learningEvents";
import { TRPCError } from "@trpc/server";
import { expandRecurringEvents, type RecurringEvent } from "@/lib/calendar/recurrence";
import { rruleWithUntil, instantBefore } from "@/lib/calendar/recurrence-ops";

const eventCreateSchema = z.object({
  calendarId: z.string(),
  title: z.string().min(1),
  description: z.string().optional(),
  location: z.string().optional(),
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  isAllDay: z.boolean().default(false),
  timezone: z.string().default("UTC"),
  rrule: z.string().optional(),
  color: z.string().optional(),
  reminderMinutes: z.array(z.number()).default([15]),
});

const eventUpdateSchema = eventCreateSchema.partial().extend({
  id: z.string(),
});

const eventQuerySchema = z.object({
  calendarIds: z.array(z.string()).optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
});

export const eventRouter = createTRPCRouter({
  // Get events for date range
  list: protectedProcedure
    .input(eventQuerySchema)
    .query(async ({ ctx, input }) => {
      const { calendarIds, startDate, endDate } = input;

      // Get user's visible calendars if not specified
      const calendars = calendarIds
        ? await ctx.db.calendar.findMany({
            where: { id: { in: calendarIds }, userId: ctx.session.user.id },
          })
        : await ctx.db.calendar.findMany({
            where: { userId: ctx.session.user.id, isVisible: true },
          });

      const calIds = calendars.map((c) => c.id);

      if (calIds.length === 0) {
        return [];
      }

      // Fetch events in range
      const events = await ctx.db.event.findMany({
        where: {
          calendarId: { in: calIds },
          status: { not: "CANCELLED" },
          OR: [
            // Non-recurring events in range
            {
              parentEventId: null,
              rrule: null,
              startAt: { lte: endDate },
              endAt: { gte: startDate },
            },
            // Recurring parent events (fetch all to expand)
            {
              rrule: { not: null },
              parentEventId: null,
            },
            // Recurring instances in range (pre-generated exceptions)
            {
              parentEventId: { not: null },
              startAt: { lte: endDate },
              endAt: { gte: startDate },
            },
          ],
        },
        include: {
          calendar: { select: { color: true, name: true } },
        },
        orderBy: { startAt: "asc" },
      });

      // Convert events to RecurringEvent format and expand recurrences
      const eventsForExpansion: RecurringEvent[] = events.map((e) => ({
        id: e.id,
        title: e.title,
        description: e.description,
        location: e.location,
        startAt: e.startAt,
        endAt: e.endAt,
        isAllDay: e.isAllDay,
        color: e.color,
        calendarId: e.calendarId,
        rrule: e.rrule,
        parentEventId: e.parentEventId,
        duration: e.duration,
        calendar: e.calendar,
      }));

      // Expand recurring events into individual instances
      const expandedEvents = expandRecurringEvents(
        eventsForExpansion,
        startDate,
        endDate
      );

      // Return expanded events with original format
      return expandedEvents.map((e) => ({
        id: e.id,
        title: e.title,
        description: e.description,
        location: e.location,
        startAt: e.startAt,
        endAt: e.endAt,
        isAllDay: e.isAllDay,
        color: e.color,
        calendarId: e.calendarId,
        rrule: "rrule" in e ? e.rrule : undefined,
        parentEventId: e.parentEventId,
        duration: "duration" in e ? e.duration : undefined,
        calendar: e.calendar,
        // Add recurrence metadata for UI
        isRecurrenceInstance: "isRecurrenceInstance" in e ? e.isRecurrenceInstance : false,
        originalEventId: "originalEventId" in e ? e.originalEventId : undefined,
      }));
    }),

  // Get single event
  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const event = await ctx.db.event.findFirst({
        where: { id: input.id, userId: ctx.session.user.id },
        include: {
          calendar: true,
          tasks: true,
          parentEvent: true,
        },
      });

      if (!event) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return event;
    }),

  // Create event
  create: protectedProcedure
    .input(eventCreateSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate calendar ownership
      const calendar = await ctx.db.calendar.findFirst({
        where: { id: input.calendarId, userId: ctx.session.user.id },
      });

      if (!calendar) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Calendar not found" });
      }

      // Calculate duration in minutes
      const duration = Math.round(
        (input.endAt.getTime() - input.startAt.getTime()) / 60000
      );

      const event = await ctx.db.event.create({
        data: {
          ...input,
          userId: ctx.session.user.id,
          duration,
          provider: calendar.provider,
          syncStatus: calendar.provider === "LOCAL" ? "SYNCED" : "PENDING_PUSH",
        },
      });

      await emitLearningEvent(ctx.db, ctx.session.user.id, "calendar.event_created", { entityType: "event", entityId: event.id });

      return event;
    }),

  // Update event
  update: protectedProcedure
    .input(
      eventUpdateSchema.extend({
        // Recurring scope (id must be the MASTER event id + occurrenceDate).
        updateScope: z.enum(["single", "this_and_future", "all"]).optional(),
        occurrenceDate: z.coerce.date().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, updateScope, occurrenceDate, ...data } = input;

      const existing = await ctx.db.event.findFirst({
        where: { id, userId: ctx.session.user.id },
        include: { calendar: true },
      });

      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const syncStatus: "SYNCED" | "PENDING_PUSH" =
        existing.calendar.provider === "LOCAL" ? "SYNCED" : "PENDING_PUSH";

      // Recurring-instance edits: exception (single) or split (this_and_future).
      // "all" (or a non-recurring event) falls through to the plain master update.
      if (
        occurrenceDate &&
        existing.rrule &&
        (updateScope === "single" || updateScope === "this_and_future")
      ) {
        const startAt = data.startAt ?? occurrenceDate;
        const endAt =
          data.endAt ??
          new Date(occurrenceDate.getTime() + existing.duration * 60_000);
        const dur = Math.round((endAt.getTime() - startAt.getTime()) / 60_000);

        const newData = {
          userId: ctx.session.user.id,
          calendarId: data.calendarId ?? existing.calendarId,
          title: data.title ?? existing.title,
          description: data.description ?? existing.description,
          location: data.location ?? existing.location,
          startAt,
          endAt,
          duration: dur,
          isAllDay: data.isAllDay ?? existing.isAllDay,
          timezone: data.timezone ?? existing.timezone,
          color: data.color ?? existing.color,
          reminderMinutes: data.reminderMinutes ?? existing.reminderMinutes,
          provider: existing.calendar.provider,
          syncStatus,
        };

        if (updateScope === "single") {
          // Exclude this occurrence from the master; create a detached event.
          await ctx.db.event.update({
            where: { id },
            data: { excludeDates: { push: occurrenceDate }, syncStatus },
          });
          return ctx.db.event.create({
            data: { ...newData, rrule: null, parentEventId: id },
          });
        }

        // this_and_future: truncate the master before this occurrence; start a
        // new series carrying the recurrence pattern from here.
        await ctx.db.event.update({
          where: { id },
          data: {
            rrule: rruleWithUntil(existing.rrule, instantBefore(occurrenceDate)),
            syncStatus,
          },
        });
        return ctx.db.event.create({
          data: { ...newData, rrule: existing.rrule },
        });
      }

      // Recalculate duration if times changed
      let duration = existing.duration;
      if (data.startAt || data.endAt) {
        const startAt = data.startAt || existing.startAt;
        const endAt = data.endAt || existing.endAt;
        duration = Math.round((endAt.getTime() - startAt.getTime()) / 60000);
      }

      const event = await ctx.db.event.update({
        where: { id },
        data: {
          ...data,
          duration,
          syncStatus:
            existing.calendar.provider === "LOCAL" ? "SYNCED" : "PENDING_PUSH",
          updatedAt: new Date(),
        },
      });

      return event;
    }),

  // Delete event (with recurring scope). For a recurring occurrence, `id` is the
  // MASTER event id and `occurrenceDate` identifies the instance.
  delete: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        deleteType: z.enum(["single", "this_and_future", "all"]).default("single"),
        occurrenceDate: z.coerce.date().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const event = await ctx.db.event.findFirst({
        where: { id: input.id, userId: ctx.session.user.id },
        include: { calendar: true },
      });

      if (!event) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const syncStatus: "SYNCED" | "PENDING_PUSH" =
        event.calendar.provider === "LOCAL" ? "SYNCED" : "PENDING_PUSH";

      // Single occurrence of a recurring series → exclude that date.
      if (input.deleteType === "single" && input.occurrenceDate && event.rrule) {
        await ctx.db.event.update({
          where: { id: input.id },
          data: { excludeDates: { push: input.occurrenceDate }, syncStatus },
        });
        return { success: true };
      }

      // This occurrence and the following → truncate the series here.
      if (
        input.deleteType === "this_and_future" &&
        input.occurrenceDate &&
        event.rrule
      ) {
        await ctx.db.event.update({
          where: { id: input.id },
          data: {
            rrule: rruleWithUntil(event.rrule, instantBefore(input.occurrenceDate)),
            syncStatus,
          },
        });
        return { success: true };
      }

      // Whole event / entire series → soft-delete master + detached exceptions.
      await ctx.db.event.update({
        where: { id: input.id },
        data: { status: "CANCELLED", syncStatus },
      });
      await ctx.db.event.updateMany({
        where: { parentEventId: input.id, userId: ctx.session.user.id },
        data: { status: "CANCELLED" },
      });

      return { success: true };
    }),

  // Move event (drag & drop)
  move: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        startAt: z.coerce.date(),
        endAt: z.coerce.date(),
        calendarId: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, startAt, endAt, calendarId } = input;

      const event = await ctx.db.event.findFirst({
        where: { id, userId: ctx.session.user.id },
      });

      if (!event) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const duration = Math.round((endAt.getTime() - startAt.getTime()) / 60000);

      return ctx.db.event.update({
        where: { id },
        data: {
          startAt,
          endAt,
          duration,
          ...(calendarId && { calendarId }),
          syncStatus: "PENDING_PUSH",
        },
      });
    }),
});
