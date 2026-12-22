import { NextResponse } from "next/server";
import { serverFailure } from "@/lib/http";
import { readJson } from "@/lib/validation";
import { getCurrentUser, unauthorized } from "@/features/auth/server/auth";
import { dbRun } from "@/features/rewards/server/db-run";
import { parseTimeRecord } from "@/features/screentime/lib/records";
import type { TimeRecord } from "@/features/screentime/lib/types";
import { MAX_UPLOAD_RECORDS, upsertTimeRecords } from "@/features/screentime/server/screen-time";

/**
 * Body: { records: [{ clientId, activity, hourStart, activeMs, startedAt, endedAt }] }
 *
 * Screen time counted on the user's device. Each record is checked on its own (its time must fit in its hour and the
 * session); a record the account already has keeps the larger active time, so retries and repeated uploads of a
 * record that grew are harmless.
 *
 * Reply: { synced: [{ clientId, hourStart, activeMs }], rejected: [{ clientId, hourStart, reason }] }. A rejected record can
 * never be accepted, so the device stops sending it.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const body = await readJson(request);
  if (!body || !Array.isArray(body.records)) return NextResponse.json({ error: "Expected { records: [...] }" }, { status: 400 });
  if (body.records.length > MAX_UPLOAD_RECORDS) return NextResponse.json({ error: `At most ${MAX_UPLOAD_RECORDS} records per request` }, { status: 400 });

  const now = Date.now();
  const valid: TimeRecord[] = [];
  const rejected: { clientId: string | null; hourStart: number | null; reason: string }[] = [];
  for (const raw of body.records as unknown[]) {
    const parsed = parseTimeRecord(raw, now);
    if (parsed.ok) valid.push(parsed.data);
    else {
      const hourStart = raw && typeof raw === "object" && typeof (raw as { hourStart?: unknown }).hourStart === "number" ? (raw as { hourStart: number }).hourStart : null;
      rejected.push({ clientId: parsed.clientId, hourStart, reason: parsed.reason });
    }
  }

  try {
    await upsertTimeRecords(dbRun, user.id, valid);
  } catch (error) {
    return serverFailure("Failed to sync screen time", error, { userId: user.id, records: valid.length }, { synced: [], rejected });
  }
  return NextResponse.json({ synced: valid.map(({ clientId, hourStart, activeMs }) => ({ clientId, hourStart, activeMs })), rejected });
}
