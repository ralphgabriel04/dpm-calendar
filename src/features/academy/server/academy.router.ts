/**
 * DPM Academy — tRPC router. All queries/mutations scoped to ctx.session.user.id.
 * Progress + rewards are backend-owned; validation reads the LearningEvent log.
 */
import { z } from "zod";
import { createTRPCRouter } from "@/infrastructure/trpc/context";
import { protectedProcedure, protectedMutationProcedure } from "@/infrastructure/trpc/procedures";
import { TRPCError } from "@trpc/server";
import { subDays, startOfDay, format } from "date-fns";
import {
  ACADEMY_MODULES,
  ACADEMY_MODULE_BY_SLUG,
  ACADEMY_BADGES,
  ACADEMY_PATHS,
  XP_BY_LEVEL,
  TOTAL_XP,
} from "../curriculum";
import { emitLearningEvent, completeModule } from "./learningEvents";

// XP thresholds per level (mirrors the prototype).
const LEVEL_THRESHOLDS = [
  { id: "BEGINNER", minXP: 0 },
  { id: "INTERMEDIATE", minXP: 300 },
  { id: "ADVANCED", minXP: 720 },
] as const;

function levelForXp(xp: number) {
  let lvl = LEVEL_THRESHOLDS[0];
  for (const l of LEVEL_THRESHOLDS) if (xp >= l.minXP) lvl = l;
  const idx = LEVEL_THRESHOLDS.findIndex((l) => l.id === lvl.id);
  return { level: lvl.id, minXP: lvl.minXP, nextMinXP: LEVEL_THRESHOLDS[idx + 1]?.minXP ?? null };
}

const FACETS = ["video", "transcript", "checklist", "question"] as const;

export const academyRouter = createTRPCRouter({
  /** Modules + this user's progress (merged). Curriculum text comes from the client (i18n). */
  listModules: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const [modules, progress] = await Promise.all([
      ctx.db.academyModule.findMany({ where: { isActive: true }, orderBy: [{ level: "asc" }, { order: "asc" }] }),
      ctx.db.userAcademyProgress.findMany({ where: { userId } }),
    ]);
    const byModuleId = new Map(progress.map((p) => [p.moduleId, p]));
    return modules.map((mod) => ({
      id: mod.id,
      slug: mod.slug,
      path: mod.path,
      level: mod.level,
      durationMinutes: mod.durationMinutes,
      xp: mod.xp,
      badgeId: mod.badgeId,
      requiredActionType: mod.requiredActionType,
      actionRoute: mod.actionRoute,
      order: mod.order,
      status: byModuleId.get(mod.id)?.status ?? "NOT_STARTED",
      videoSeenAt: byModuleId.get(mod.id)?.videoSeenAt ?? null,
      transcriptReadAt: byModuleId.get(mod.id)?.transcriptReadAt ?? null,
      checklistCompletedAt: byModuleId.get(mod.id)?.checklistCompletedAt ?? null,
      questionAnsweredAt: byModuleId.get(mod.id)?.questionAnsweredAt ?? null,
      completedAt: byModuleId.get(mod.id)?.completedAt ?? null,
    }));
  }),

  /** Mastery %, level, XP, streak, counts. */
  getProgress: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const [completed, events] = await Promise.all([
      ctx.db.userAcademyProgress.findMany({ where: { userId, status: "COMPLETED" }, select: { xpAwarded: true } }),
      ctx.db.learningEvent.findMany({
        where: { userId, createdAt: { gte: subDays(new Date(), 60) } },
        select: { createdAt: true },
      }),
    ]);
    const xp = completed.reduce((s, p) => s + p.xpAwarded, 0);
    const lvl = levelForXp(xp);
    // Learning streak from distinct active days (LearningEvent).
    const days = new Set(events.map((e) => format(startOfDay(e.createdAt), "yyyy-MM-dd")));
    let streak = 0;
    for (let n = days.has(format(startOfDay(new Date()), "yyyy-MM-dd")) ? 0 : 1; n < 400; n++) {
      if (days.has(format(startOfDay(subDays(new Date(), n)), "yyyy-MM-dd"))) streak++;
      else break;
    }
    return {
      xp,
      totalXp: TOTAL_XP,
      mastery: TOTAL_XP ? Math.round((xp / TOTAL_XP) * 100) : 0,
      level: lvl.level,
      nextLevelXp: lvl.nextMinXP,
      streak,
      completedCount: completed.length,
      totalCount: ACADEMY_MODULES.length,
    };
  }),

  getBadges: protectedProcedure.query(async ({ ctx }) => {
    const earned = await ctx.db.userBadge.findMany({
      where: { userId: ctx.session.user.id },
      orderBy: { earnedAt: "desc" },
    });
    const earnedIds = new Set(earned.map((b) => b.badgeId));
    return {
      earned: earned.map((b) => ({ badgeId: b.badgeId, earnedAt: b.earnedAt, sourceModuleId: b.sourceModuleId })),
      catalogue: ACADEMY_BADGES.map((b) => ({ ...b, earned: earnedIds.has(b.id) })),
    };
  }),

  startModule: protectedMutationProcedure
    .input(z.object({ slug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const mod = await requireModule(ctx.db, input.slug);
      const userId = ctx.session.user.id;
      const existing = await ctx.db.userAcademyProgress.findUnique({
        where: { userId_moduleId: { userId, moduleId: mod.id } },
      });
      if (existing?.status === "COMPLETED" || existing?.status === "ACTION_REQUIRED") return { status: existing.status };
      await ctx.db.userAcademyProgress.upsert({
        where: { userId_moduleId: { userId, moduleId: mod.id } },
        update: { status: "IN_PROGRESS", updatedAt: new Date() },
        create: { userId, moduleId: mod.id, status: "IN_PROGRESS" },
      });
      return { status: "IN_PROGRESS" as const };
    }),

  markFacet: protectedMutationProcedure
    .input(z.object({ slug: z.string(), facet: z.enum(FACETS) }))
    .mutation(async ({ ctx, input }) => {
      const mod = await requireModule(ctx.db, input.slug);
      const userId = ctx.session.user.id;
      const now = new Date();
      const stamp =
        input.facet === "video" ? { videoSeenAt: now }
        : input.facet === "transcript" ? { transcriptReadAt: now }
        : input.facet === "checklist" ? { checklistCompletedAt: now }
        : { questionAnsweredAt: now };
      await ctx.db.userAcademyProgress.upsert({
        where: { userId_moduleId: { userId, moduleId: mod.id } },
        update: { ...stamp, updatedAt: now },
        create: { userId, moduleId: mod.id, status: "IN_PROGRESS", ...stamp },
      });
      return { ok: true };
    }),

  /** Arm a store-verified action: create a PENDING validation + set ACTION_REQUIRED. */
  armAction: protectedMutationProcedure
    .input(z.object({ slug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const def = ACADEMY_MODULE_BY_SLUG[input.slug];
      if (!def || def.actionKind !== "store" || !def.requiredActionType) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Module has no store-verified action" });
      }
      const mod = await requireModule(ctx.db, input.slug);
      const userId = ctx.session.user.id;
      await ctx.db.actionValidation.create({
        data: { userId, moduleId: input.slug, requiredActionType: def.requiredActionType, status: "PENDING" },
      });
      await ctx.db.userAcademyProgress.upsert({
        where: { userId_moduleId: { userId, moduleId: mod.id } },
        update: { status: "ACTION_REQUIRED", updatedAt: new Date() },
        create: { userId, moduleId: mod.id, status: "ACTION_REQUIRED" },
      });
      return { armed: true };
    }),

  /** Re-check: has a matching real LearningEvent been logged since the module was armed? */
  validateAction: protectedMutationProcedure
    .input(z.object({ slug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const def = ACADEMY_MODULE_BY_SLUG[input.slug];
      if (!def?.requiredActionType) return { completed: false };
      const userId = ctx.session.user.id;
      const av = await ctx.db.actionValidation.findFirst({
        where: { userId, moduleId: input.slug, status: "PENDING" },
        orderBy: { createdAt: "desc" },
      });
      if (!av) return { completed: false };
      const evt = await ctx.db.learningEvent.findFirst({
        where: { userId, type: def.requiredActionType, createdAt: { gte: av.createdAt } },
        orderBy: { createdAt: "desc" },
      });
      if (!evt) return { completed: false };
      await ctx.db.actionValidation.update({
        where: { id: av.id },
        data: { status: "VALIDATED", validatedByEventId: evt.id, validatedAt: new Date() },
      });
      const res = await completeModule(ctx.db, userId, input.slug, evt.id);
      return { completed: res.completed, newBadgeIds: res.newBadgeIds };
    }),

  /** Complete a soft/leah module (no store action) — an explicit "understood" ack. */
  completeSoft: protectedMutationProcedure
    .input(z.object({ slug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const def = ACADEMY_MODULE_BY_SLUG[input.slug];
      if (!def || def.actionKind === "store") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "This module requires a real action" });
      }
      const userId = ctx.session.user.id;
      await emitLearningEvent(ctx.db, userId, `academy.module_ack`, { moduleId: input.slug });
      const res = await completeModule(ctx.db, userId, input.slug);
      return { completed: res.completed, newBadgeIds: res.newBadgeIds };
    }),

  /** Generic event log endpoint (tours, resources, music/device connect, etc.). */
  logLearningEvent: protectedMutationProcedure
    .input(z.object({ type: z.string().min(1).max(64), metadata: z.record(z.unknown()).optional() }))
    .mutation(async ({ ctx, input }) => {
      await emitLearningEvent(ctx.db, ctx.session.user.id, input.type, {
        metadata: input.metadata,
      });
      return { ok: true };
    }),

  /** Leah's next-best-module, from REAL store state. */
  getRecommendations: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const [tasks, goals, habits, rules, events, journal, done] = await Promise.all([
      ctx.db.task.count({ where: { userId } }),
      ctx.db.goal.count({ where: { userId } }),
      ctx.db.habit.count({ where: { userId } }),
      ctx.db.rule.count({ where: { userId } }),
      ctx.db.event.count({ where: { userId } }),
      ctx.db.journalEntry.count({ where: { userId } }),
      ctx.db.userAcademyProgress.findMany({ where: { userId, status: "COMPLETED" }, select: { moduleId: true } }),
    ]);
    const doneModuleIds = new Set(done.map((d) => d.moduleId));
    const modRows = await ctx.db.academyModule.findMany({ where: { isActive: true }, select: { id: true, slug: true } });
    const slugDone = new Set(modRows.filter((r) => doneModuleIds.has(r.id)).map((r) => r.slug));
    const notDone = (slug: string) => !slugDone.has(slug);

    let pick: { slug: string; reason: string } | null = null;
    if (goals === 0 && tasks > 0 && notDone("goal-create")) pick = { slug: "goal-create", reason: "tasks_without_goal" };
    else if (journal <= 1 && notDone("journal-quick")) pick = { slug: "journal-quick", reason: "no_journal" };
    else if (events === 0 && tasks > 0 && notDone("calendar-effective")) pick = { slug: "calendar-effective", reason: "tasks_without_time" };
    else if (rules === 0 && notDone("automations")) pick = { slug: "automations", reason: "no_automation" };
    else if (habits === 0 && notDone("habit-create")) pick = { slug: "habit-create", reason: "no_habit" };
    else {
      const next = ACADEMY_MODULES.find((mm) => notDone(mm.slug));
      if (next) pick = { slug: next.slug, reason: "next_step" };
    }
    return pick;
  }),

  // Convenience: expose the static catalogue shape the client renders.
  meta: protectedProcedure.query(() => ({
    paths: ACADEMY_PATHS,
    badges: ACADEMY_BADGES,
    xpByLevel: XP_BY_LEVEL,
    totalXp: TOTAL_XP,
  })),

  /** Guided-tour completion — persisted to the backend (UserPreferences.toursSeen),
   *  never localStorage. Also logs a tour.completed LearningEvent. */
  getToursSeen: protectedProcedure.query(async ({ ctx }) => {
    const p = await ctx.db.userPreferences.findUnique({
      where: { userId: ctx.session.user.id },
      select: { toursSeen: true },
    });
    return p?.toursSeen ?? [];
  }),

  markTourSeen: protectedMutationProcedure
    .input(z.object({ tourId: z.string().min(1).max(64) }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const p = await ctx.db.userPreferences.findUnique({ where: { userId }, select: { toursSeen: true } });
      const seen = new Set(p?.toursSeen ?? []);
      if (!seen.has(input.tourId)) {
        seen.add(input.tourId);
        await ctx.db.userPreferences.upsert({
          where: { userId },
          update: { toursSeen: Array.from(seen), updatedAt: new Date() },
          create: { userId, toursSeen: Array.from(seen) },
        });
        await emitLearningEvent(ctx.db, userId, "tour.completed", { metadata: { tourId: input.tourId } });
      }
      return { ok: true };
    }),
});

async function requireModule(db: Parameters<typeof completeModule>[0], slug: string) {
  const mod = await db.academyModule.findUnique({ where: { slug } });
  if (!mod) throw new TRPCError({ code: "NOT_FOUND", message: `Academy module '${slug}' not seeded` });
  return mod;
}
