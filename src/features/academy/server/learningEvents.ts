/**
 * DPM Academy — the real validation engine.
 *
 * `emitLearningEvent` is called by real mutations across the app (task/habit/
 * goal/event/journal/automation/sync/device/music/tour/resource). It logs a
 * `LearningEvent` and then validates any ARMED module whose `requiredActionType`
 * matches — completing it, awarding XP + badge idempotently.
 *
 * This is the correction over the prototype: validation comes from the event
 * log, never from `count > baseline`. A module completes because the user did a
 * real action AFTER arming it (ActionValidation created).
 */
import type { PrismaClient, Prisma } from "@prisma/client";
import { ACADEMY_MODULES, ACADEMY_MODULE_BY_SLUG } from "../curriculum";

// Accept the Prisma client OR a transaction client.
type Db = PrismaClient | Prisma.TransactionClient;

export interface EmitOptions {
  entityType?: string;
  entityId?: string;
  moduleId?: string;
  metadata?: unknown;
}

/**
 * Log a real action and validate any armed module waiting for it.
 * Never throws into the caller's happy path — learning is a side-effect.
 */
export async function emitLearningEvent(
  db: Db,
  userId: string,
  type: string,
  opts: EmitOptions = {},
): Promise<void> {
  try {
    const event = await db.learningEvent.create({
      data: {
        userId,
        type,
        entityType: opts.entityType ?? null,
        entityId: opts.entityId ?? null,
        moduleId: opts.moduleId ?? null,
        metadata: (opts.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });

    // Which armed modules does this event satisfy?
    const pending = await db.actionValidation.findMany({
      where: { userId, requiredActionType: type, status: "PENDING" },
    });
    if (pending.length === 0) return;

    for (const av of pending) {
      const mod = ACADEMY_MODULES.find((mm) => mm.slug === av.moduleId);
      if (!mod) continue;
      await db.actionValidation.update({
        where: { id: av.id },
        data: { status: "VALIDATED", validatedByEventId: event.id, validatedAt: new Date() },
      });
      await completeModule(db, userId, av.moduleId, event.id);
    }
  } catch {
    // learning is best-effort; never break the caller's mutation
  }
}

/**
 * Idempotently mark a module COMPLETED for a user: award XP once, grant its
 * badge (and the dpm-master badge when everything is done).
 */
export async function completeModule(
  db: Db,
  userId: string,
  moduleSlug: string,
  viaEventId?: string,
): Promise<{ completed: boolean; newBadgeIds: string[] }> {
  const def = ACADEMY_MODULE_BY_SLUG[moduleSlug];
  if (!def) return { completed: false, newBadgeIds: [] };

  const moduleRow = await db.academyModule.findUnique({ where: { slug: moduleSlug } });
  if (!moduleRow) return { completed: false, newBadgeIds: [] };

  const existing = await db.userAcademyProgress.findUnique({
    where: { userId_moduleId: { userId, moduleId: moduleRow.id } },
  });
  if (existing?.status === "COMPLETED") return { completed: false, newBadgeIds: [] };

  const now = new Date();
  await db.userAcademyProgress.upsert({
    where: { userId_moduleId: { userId, moduleId: moduleRow.id } },
    update: { status: "COMPLETED", completedAt: now, xpAwarded: moduleRow.xp, updatedAt: now },
    create: {
      userId, moduleId: moduleRow.id, status: "COMPLETED",
      completedAt: now, xpAwarded: moduleRow.xp,
    },
  });

  const newBadgeIds: string[] = [];
  if (moduleRow.badgeId) {
    const granted = await grantBadge(db, userId, moduleRow.badgeId, moduleRow.id);
    if (granted) newBadgeIds.push(moduleRow.badgeId);
  }

  // dpm-master when every active module is completed.
  const activeModules = await db.academyModule.count({ where: { isActive: true } });
  const completedCount = await db.userAcademyProgress.count({
    where: { userId, status: "COMPLETED" },
  });
  if (activeModules > 0 && completedCount >= activeModules) {
    const granted = await grantBadge(db, userId, "dpm-master", moduleRow.id);
    if (granted) newBadgeIds.push("dpm-master");
  }

  void viaEventId;
  return { completed: true, newBadgeIds };
}

/** Grant a badge once. Returns true if it was newly granted. */
async function grantBadge(db: Db, userId: string, badgeId: string, sourceModuleId?: string): Promise<boolean> {
  const existing = await db.userBadge.findUnique({
    where: { userId_badgeId: { userId, badgeId } },
  });
  if (existing) return false;
  await db.userBadge.create({ data: { userId, badgeId, sourceModuleId: sourceModuleId ?? null } });
  return true;
}
