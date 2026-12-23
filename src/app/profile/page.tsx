import { log } from "@/lib/logger";
import { ActivityHeatmap } from "@/features/progress/components/activity-heatmap";
import { Page, StatTile } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StreakTiles } from "@/features/progress/components/streak-tiles";
import { ShieldPanel } from "@/features/rewards/components/shield-panel";
import { dbRun } from "@/features/rewards/server/db-run";
import { getSnapshot } from "@/features/rewards/server/wallet";
import { buildHeatmap, dayKey, streaks } from "@/features/progress/lib/activity";
import { AccountCard, FinishProfileBanner, GuestHero, ProfileHero, SkillList } from "@/features/profile/components/profile-parts";
import { GOALS } from "@/features/profile/lib/profile";
import { requireViewer } from "@/features/auth/server/auth";
import { getActivityByDay, getActivityDays, getSkillSummaries, getTotalAnswered } from "@/features/progress/server/progress-queries";
import { BackButton } from "@/features/analysis/components/back-button";

export const metadata = { title: "Profile" };

const WEEKS = 53;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** On phones, where the header has no tabs for this page, a way back and the page's name. */
function PhoneBar() {
  return (
    <div className="flex items-center gap-4 sm:hidden">
      <BackButton label="Back to practice" href="/" />
      <p className="text-lg font-semibold">Profile</p>
    </div>
  );
}

/** A guest has no account to read from: the streak comes from this browser (see StreakTiles). */
function GuestProfile() {
  return (
    <Page>
      <PhoneBar />
      <GuestHero />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <StreakTiles />
      </div>
      <ShieldPanel />
    </Page>
  );
}

export default async function ProfilePage() {
  const viewer = await requireViewer();
  if (viewer.kind === "guest") return <GuestProfile />;
  const user = viewer.user;
  const today = dayKey(new Date(), user.timezone);
  const name = user.displayName ?? user.username ?? user.email;
  const goal = GOALS.find((g) => g.id === user.goal)?.label ?? null;

  const [counts, activityDays, summaries, totalAnswered, protectedDays] = await Promise.all([
    getActivityByDay(user.id, user.timezone, WEEKS * 7),
    getActivityDays(user.id, user.timezone),
    getSkillSummaries(user.id),
    getTotalAnswered(user.id),
    // The days shields protected. If the wallet tables are not there yet (the migration has not been run), the profile still opens.
    getSnapshot(dbRun, user.id).then(
      (snapshot) => snapshot.uses.map((use) => use.date),
      (error) => {
        log.error("Could not read the wallet for the profile (the profile opens without it)", error, { page: "/profile" });
        return [] as string[];
      }
    ),
  ]);

  const heatmap = buildHeatmap(counts, today, WEEKS);
  const { activeDays } = streaks(counts, today);
  const yearTotal = heatmap.weeks.flat().reduce((sum, d) => sum + d.count, 0);
  const summary = `Practice activity over the last year: ${plural(yearTotal, "question")} answered on ${plural(activeDays, "day")}.`;

  return (
    <Page>
      <PhoneBar />
      <ProfileHero
        name={name}
        username={user.displayName ? user.username : null}
        avatar={user.avatar}
        banner={user.banner}
        bio={user.bio}
        memberSince={user.createdAt.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}
        location={user.location}
        goal={goal}
      />

      {!user.username && <FinishProfileBanner />}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StreakTiles serverDays={activityDays} serverProtectedDays={protectedDays} timeZone={user.timezone} initialToday={today} />
        <StatTile label="Questions answered" value={totalAnswered.toLocaleString()} hint="all time" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Practice calendar</CardTitle>
          <CardDescription>
            {yearTotal === 0
              ? "Your practice will fill in here, one square per day."
              : `${plural(yearTotal, "question")} answered in the last year. Darker squares are busier days. Days follow your time zone (${user.timezone}).`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ActivityHeatmap heatmap={heatmap} summary={summary} />
        </CardContent>
      </Card>

      <div className="grid items-start gap-5 sm:gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SkillList rows={summaries} />
        <div className="space-y-5 sm:space-y-8">
          <ShieldPanel />
          <AccountCard />
        </div>
      </div>
    </Page>
  );
}
