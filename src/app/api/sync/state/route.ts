import { NextResponse } from "next/server";
import { serverFailure } from "@/lib/http";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { questionStats } from "@/db/schema";
import { getCurrentUser, unauthorized } from "@/features/auth/server/auth";

export const dynamic = "force-dynamic";

/** Caps the snapshot so a huge history cannot make the first load heavy. The most recently practised come first. */
const MAX_STATS = 20000;

/** The reply must never be stored by a shared cache, and a browser must ask again before reusing it. */
const CACHE_CONTROL = "private, no-cache";

/**
 * The user's per-question statistics, so the device can pick adaptive questions and schedule reviews from
 * the same history the account has, even with no connection. Dates are epoch milliseconds.
 *
 * The reply carries an ETag built from one aggregate over the user's rows. Every write to `question_stats` is an
 * upsert that adds an attempt, so a new answer always changes the row count or the attempt total. A device that
 * sends the ETag it holds (`If-None-Match`) gets a 304 with no rows read or sent while nothing has changed.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    const [version] = await db
      .select({
        count: sql<number>`COUNT(*)::int`,
        attempts: sql<string>`COALESCE(SUM(${questionStats.totalAttempts}), 0)::text`,
        latest: sql<string>`COALESCE(FLOOR(EXTRACT(EPOCH FROM MAX(${questionStats.updatedAt})) * 1000), 0)::bigint::text`,
      })
      .from(questionStats)
      .where(eq(questionStats.userId, user.id));
    const etag = `"${user.id}-${version.count}-${version.attempts}-${version.latest}"`;
    if (request.headers.get("If-None-Match") === etag) {
      return new Response(null, { status: 304, headers: { ETag: etag, "Cache-Control": CACHE_CONTROL } });
    }

    const rows = await db
      .select()
      .from(questionStats)
      .where(eq(questionStats.userId, user.id))
      .orderBy(desc(questionStats.lastAttemptedAt))
      .limit(MAX_STATS);
    const stats = rows.map((r) => ({
      questionId: r.questionId,
      skill: r.skill,
      exerciseType: r.exerciseType,
      concept: r.concept,
      difficulty: r.difficulty,
      prompt: r.prompt,
      totalAttempts: r.totalAttempts,
      correctAttempts: r.correctAttempts,
      incorrectAttempts: r.incorrectAttempts,
      hintedAttempts: r.hintedAttempts,
      accuracy: r.accuracy,
      averageResponseTimeMs: r.averageResponseTimeMs,
      fastestResponseTimeMs: r.fastestResponseTimeMs,
      slowestResponseTimeMs: r.slowestResponseTimeMs,
      currentCorrectStreak: r.currentCorrectStreak,
      currentIncorrectStreak: r.currentIncorrectStreak,
      bestCorrectStreak: r.bestCorrectStreak,
      weaknessScore: r.weaknessScore,
      box: r.box,
      dueAt: r.dueAt?.getTime() ?? null,
      lastAttemptedAt: r.lastAttemptedAt?.getTime() ?? null,
    }));
    return NextResponse.json({ userId: user.id, stats }, { headers: { ETag: etag, "Cache-Control": CACHE_CONTROL } });
  } catch (error) {
    return serverFailure("Failed to load sync state", error, { route: "/api/sync/state", method: "GET" });
  }
}
