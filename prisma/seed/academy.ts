/**
 * Seed the DPM Academy curriculum into `AcademyModule` (idempotent, by slug).
 * This is REFERENCE CONTENT only — it never creates user progress or badges.
 *
 * Run:  npx tsx prisma/seed/academy.ts
 * (or `npm run db:seed:academy` once tsx is installed)
 */
import { PrismaClient } from "@prisma/client";
import { ACADEMY_MODULES, XP_BY_LEVEL } from "../../src/features/academy/curriculum";

const prisma = new PrismaClient();

async function main() {
  let created = 0;
  let updated = 0;

  for (const mod of ACADEMY_MODULES) {
    const data = {
      path: mod.path,
      level: mod.level,
      titleKey: `academy.modules.${mod.slug}.title`,
      summaryKey: `academy.modules.${mod.slug}.summary`,
      durationMinutes: mod.durationMinutes,
      xp: XP_BY_LEVEL[mod.level],
      badgeId: mod.badgeId,
      requiredActionType: mod.requiredActionType,
      actionRoute: mod.actionRoute,
      order: mod.order,
      isActive: true,
    };
    const existing = await prisma.academyModule.findUnique({ where: { slug: mod.slug } });
    if (existing) {
      await prisma.academyModule.update({ where: { slug: mod.slug }, data });
      updated++;
    } else {
      await prisma.academyModule.create({ data: { slug: mod.slug, ...data } });
      created++;
    }
  }

  // Deactivate any module no longer in the curriculum (never delete → keeps
  // historical progress rows valid).
  const slugs = ACADEMY_MODULES.map((m) => m.slug);
  const orphaned = await prisma.academyModule.updateMany({
    where: { slug: { notIn: slugs }, isActive: true },
    data: { isActive: false },
  });

  console.log(`[academy seed] created=${created} updated=${updated} deactivated=${orphaned.count} total=${ACADEMY_MODULES.length}`);
}

main()
  .catch((e) => {
    console.error("[academy seed] failed:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
