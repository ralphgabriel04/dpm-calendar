/**
 * Focus Music — REAL preferences only (no simulated OAuth connection).
 * Stored in UserPreferences.music. `connected` flips only when a real provider
 * connection exists; until OAuth is configured the UI shows honest limitations.
 */
import { z } from "zod";
import { createTRPCRouter } from "@/infrastructure/trpc/context";
import { protectedProcedure, protectedMutationProcedure } from "@/infrastructure/trpc/procedures";

export const MUSIC_PROVIDERS = ["none", "spotify", "apple", "youtube"] as const;

const musicPrefsSchema = z.object({
  provider: z.enum(MUSIC_PROVIDERS).default("none"),
  connected: z.boolean().default(false),
  selectedPlaylistId: z.string().nullable().default(null),
  showVignette: z.boolean().default(true),
  startWithSession: z.boolean().default(false),
  muteOnBreak: z.boolean().default(true),
  volume: z.number().int().min(0).max(100).default(60),
});
export type MusicPrefs = z.infer<typeof musicPrefsSchema>;

const DEFAULT_PREFS: MusicPrefs = musicPrefsSchema.parse({});

export const musicRouter = createTRPCRouter({
  getPreferences: protectedProcedure.query(async ({ ctx }) => {
    const prefs = await ctx.db.userPreferences.findUnique({
      where: { userId: ctx.session.user.id },
      select: { music: true },
    });
    const parsed = musicPrefsSchema.safeParse(prefs?.music ?? {});
    return {
      prefs: parsed.success ? parsed.data : DEFAULT_PREFS,
      // Honest capability flags — connection/playback need provider OAuth that
      // is not configured in this environment.
      capabilities: {
        spotify: { connect: false, playback: false, scoring: false, note: "requires_spotify_api" },
        apple: { connect: false, playback: false, scoring: false, note: "limited" },
        youtube: { connect: false, playback: false, scoring: false, note: "limited_or_unavailable" },
      },
    };
  }),

  setPreferences: protectedMutationProcedure
    .input(musicPrefsSchema.partial())
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const current = await ctx.db.userPreferences.findUnique({ where: { userId }, select: { music: true } });
      const merged = musicPrefsSchema.parse({
        ...(musicPrefsSchema.safeParse(current?.music ?? {}).success
          ? musicPrefsSchema.parse(current?.music ?? {})
          : DEFAULT_PREFS),
        ...input,
      });
      await ctx.db.userPreferences.upsert({
        where: { userId },
        update: { music: merged, updatedAt: new Date() },
        create: { userId, music: merged },
      });
      return merged;
    }),
});
