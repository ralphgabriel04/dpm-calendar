import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter } from "@/infrastructure/trpc/context";
import { protectedProcedure } from "@/infrastructure/trpc/procedures";

/**
 * Privacy / account-security surface (Wave 6.2).
 *
 * Every procedure reads REAL rows scoped to the caller — no mock data:
 *  - connected OAuth sign-in accounts (`Account`, with their granted scopes),
 *  - the access/audit history (`AuditLog`),
 *  - active sessions (`Session`, only populated under the database session
 *    strategy — i.e. when an OAuth provider is configured; empty under JWT).
 *
 * Tokens/credentials are never selected. Export/delete live on `user.*`.
 */

/**
 * Extract the current session token from the request cookies so we can flag /
 * preserve the caller's own session. NextAuth v5 (authjs) names the cookie
 * `authjs.session-token` (or a `__Secure-`/`__Host-` prefixed variant on HTTPS);
 * under the database strategy the cookie value IS the `Session.sessionToken`.
 */
function currentSessionToken(req: Request): string | null {
  const cookie = req.headers.get("cookie");
  if (!cookie) return null;
  for (const part of cookie.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name.endsWith("session-token")) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export const privacyRouter = createTRPCRouter({
  // Connected OAuth sign-in accounts + their granted scopes (real, no tokens).
  getConnectedAccounts: protectedProcedure.query(async ({ ctx }) => {
    const accounts = await ctx.db.account.findMany({
      where: { userId: ctx.session.user.id },
      select: { id: true, provider: true, type: true, scope: true },
    });
    return accounts.map((a) => ({
      id: a.id,
      provider: a.provider,
      type: a.type,
      scopes: a.scope ? a.scope.split(/[\s,]+/).filter(Boolean) : [],
    }));
  }),

  // Unlink an OAuth account. Guarded so the caller can never remove their last
  // sign-in method (which would lock them out).
  unlinkAccount: protectedProcedure
    .input(z.object({ accountId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const uid = ctx.session.user.id;
      const account = await ctx.db.account.findFirst({
        where: { id: input.accountId, userId: uid },
        select: { id: true, provider: true },
      });
      if (!account) throw new TRPCError({ code: "NOT_FOUND" });

      const count = await ctx.db.account.count({ where: { userId: uid } });
      if (count <= 1) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "LAST_LOGIN_METHOD",
        });
      }

      await ctx.db.account.delete({ where: { id: account.id } });
      await ctx.db.auditLog.create({
        data: {
          userId: uid,
          userEmail: ctx.session.user.email ?? "",
          action: "ACCOUNT_UNLINKED",
          metadata: { provider: account.provider },
        },
      });
      return { ok: true };
    }),

  // Access/audit history for the caller (most recent first).
  getAccessLog: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.auditLog.findMany({
      where: { userId: ctx.session.user.id },
      select: {
        id: true,
        action: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }),

  // Active sessions (database strategy only). Flags the caller's own session.
  getSessions: protectedProcedure.query(async ({ ctx }) => {
    const current = currentSessionToken(ctx.req);
    const sessions = await ctx.db.session.findMany({
      where: { userId: ctx.session.user.id },
      select: { id: true, sessionToken: true, expires: true },
      orderBy: { expires: "desc" },
    });
    return sessions.map((s) => ({
      id: s.id,
      expires: s.expires,
      isCurrent: current != null && s.sessionToken === current,
    }));
  }),

  // Sign out every session except the caller's own.
  revokeOtherSessions: protectedProcedure.mutation(async ({ ctx }) => {
    const uid = ctx.session.user.id;
    const current = currentSessionToken(ctx.req);
    if (!current) {
      // Without a resolvable current token we refuse rather than risk logging
      // the caller out of their own session.
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "NO_CURRENT_SESSION",
      });
    }
    const result = await ctx.db.session.deleteMany({
      where: { userId: uid, sessionToken: { not: current } },
    });
    if (result.count > 0) {
      await ctx.db.auditLog.create({
        data: {
          userId: uid,
          userEmail: ctx.session.user.email ?? "",
          action: "SESSIONS_REVOKED",
          metadata: { count: result.count },
        },
      });
    }
    return { revoked: result.count };
  }),
});
