import { NextResponse } from "next/server";
import { serverFailure } from "@/lib/http";
import { getCurrentUser, unauthorized } from "@/features/auth/server/auth";
import { dbRun } from "@/features/rewards/server/db-run";
import { MAX_RANGE_DAYS, MAX_RANGE_MS, loadTimeRecords, loadTimeTotals } from "@/features/screentime/server/screen-time";

/** Never stored by a shared cache; the browser asks again before reusing it. */
const CACHE_CONTROL = "private, no-cache";

/**
 * GET ?from=<epoch ms>&to=<epoch ms>
 *
 * The account's screen time records whose hour begins in [from, to), plus the all-time total per activity and when
 * tracking began. The Screen time page adds the device's unsent records and works out every figure itself.
 *
 * Reply: { records: [...], allTime: { [activity]: ms }, since: number | null }.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const params = new URL(request.url).searchParams;
  const from = Number(params.get("from"));
  const to = Number(params.get("to"));
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from <= 0 || to <= from || to - from > MAX_RANGE_MS) {
    return NextResponse.json({ error: `Expected from < to, at most ${MAX_RANGE_DAYS} days apart` }, { status: 400 });
  }

  try {
    const [records, { totals, since }] = await Promise.all([loadTimeRecords(dbRun, user.id, from, to), loadTimeTotals(dbRun, user.id)]);
    return NextResponse.json({ records, allTime: totals, since }, { headers: { "Cache-Control": CACHE_CONTROL } });
  } catch (error) {
    return serverFailure("Failed to load screen time", error, { userId: user.id });
  }
}
