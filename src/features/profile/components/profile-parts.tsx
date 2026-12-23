import Link from "next/link";
import { CalendarDays, ChevronRight, KeyRound, LogOut, MapPin, Pencil, Settings, Target, UserRound, type LucideIcon } from "lucide-react";
import { AccentTile } from "@/components/common/accent-tile";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { logoutAction } from "@/features/auth/server/auth-actions";
import { Avatar } from "@/features/profile/components/avatar";
import { SKILL_META, SKILL_ORDER } from "@/features/skills/lib/meta";
import { skillHref } from "@/features/skills/lib/routes";
import type { Skill } from "@/features/skills/lib/types";
import { cn } from "@/lib/utils";

/**
 * The pieces of the profile page. Plain props in, so the page only loads data and lays them out.
 */

/** A soft band of the brand colour behind the top of the profile card. */
const BANNER = {
  background:
    "radial-gradient(120% 140% at 0% 0%, color-mix(in oklab, var(--brand) 38%, transparent), transparent 60%), linear-gradient(135deg, color-mix(in oklab, var(--brand) 18%, var(--card)), var(--card))",
};

function Fact({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <li className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs text-muted-foreground">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">{children}</span>
    </li>
  );
}

export interface ProfileHeroProps {
  name: string;
  /** The account's handle, shown as @username under a display name. */
  username: string | null;
  avatar: string | null;
  bio: string | null;
  memberSince: string;
  location: string | null;
  goal: string | null;
}

/** Who this is: picture, name, handle, bio and a few facts, with the way to edit them. */
export function ProfileHero({ name, username, avatar, bio, memberSince, location, goal }: ProfileHeroProps) {
  return (
    <Card className="gap-0 py-0">
      <div aria-hidden className="h-20 sm:h-28" style={BANNER} />
      <div className="px-5 pb-5 sm:px-7 sm:pb-6">
        <div className="-mt-10 flex items-end justify-between gap-3 sm:-mt-12">
          {avatar ? (
            <Avatar id={avatar} className="size-20 ring-4 ring-card sm:size-24" />
          ) : (
            <span aria-hidden className="grid size-20 place-items-center rounded-full bg-secondary text-muted-foreground ring-4 ring-card sm:size-24">
              <UserRound className="size-1/2" />
            </span>
          )}
          <Link href="/profile/edit" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Pencil /> Edit profile
          </Link>
        </div>
        <div className="mt-3 min-w-0 space-y-1">
          <h1 className="truncate font-display text-3xl font-normal uppercase tracking-wide sm:text-4xl" title={name}>
            {name}
          </h1>
          {username && username !== name && <p className="truncate text-sm text-muted-foreground">@{username}</p>}
        </div>
        {bio && <p className="mt-3 max-w-prose whitespace-pre-line text-sm leading-relaxed">{bio}</p>}
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="About">
          <Fact icon={CalendarDays}>Joined {memberSince}</Fact>
          {location && <Fact icon={MapPin}>{location}</Fact>}
          {goal && <Fact icon={Target}>{goal}</Fact>}
        </ul>
      </div>
    </Card>
  );
}

/** A guest's card: no account yet, so the way to make one sits where the details would be. */
export function GuestHero() {
  return (
    <Card className="gap-0 py-0">
      <div aria-hidden className="h-20 sm:h-28" style={BANNER} />
      <div className="px-5 pb-5 sm:px-7 sm:pb-6">
        <span aria-hidden className="-mt-10 grid size-20 place-items-center rounded-full bg-secondary text-muted-foreground ring-4 ring-card sm:-mt-12 sm:size-24">
          <UserRound className="size-1/2" />
        </span>
        <h1 className="mt-3 font-display text-3xl font-normal uppercase tracking-wide sm:text-4xl">Guest</h1>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">
          Your progress is saved in this browser only, and does not move to a new account. Create one to keep your practice and streak on every device.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/signup" className={buttonVariants({})}>
            Create an account
          </Link>
          <Link href="/login" className={buttonVariants({ variant: "outline" })}>
            Log in
          </Link>
        </div>
      </div>
    </Card>
  );
}

/** Shown until the account has a username. */
export function FinishProfileBanner() {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-brand/50 bg-brand/5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="space-y-0.5">
        <p className="font-semibold">Finish your profile</p>
        <p className="text-sm text-muted-foreground">Pick a username and a picture.</p>
      </div>
      <Link href="/profile/edit" className={buttonVariants({ className: "shrink-0" })}>
        Choose a username
      </Link>
    </div>
  );
}

export interface SkillRow {
  skill: Skill;
  attempts: number;
  /** 0-100. */
  accuracy: number;
  mastered: number;
  due: number;
}

const accuracyBar = (accuracy: number) => (accuracy >= 85 ? "bg-success" : accuracy >= 60 ? "bg-warning" : "bg-destructive");

/** The skills practised, most answered first, each with its accuracy; the rest as a row of quick starts. */
export function SkillList({ rows }: { rows: Record<Skill, SkillRow> }) {
  const practised = SKILL_ORDER.map((skill) => rows[skill])
    .filter((r) => r.attempts > 0)
    .sort((a, b) => b.attempts - a.attempts);
  const fresh = SKILL_ORDER.filter((skill) => rows[skill].attempts === 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Skills</CardTitle>
        <CardDescription>{practised.length === 0 ? "Answer a few questions and each skill shows up here." : "Accuracy per skill, most practised first."}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {practised.length > 0 && (
          <ul className="-mx-2 space-y-1">
            {practised.map((r) => (
              <li key={r.skill}>
                <Link
                  href={`/progress?skill=${r.skill}`}
                  data-accent-host
                  className="flex items-center gap-3 rounded-xl px-2 py-2.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:bg-secondary/70"
                >
                  <AccentTile id={r.skill} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-medium">{SKILL_META[r.skill].title}</span>
                      <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">{r.accuracy}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
                      <div className={cn("h-full rounded-full", accuracyBar(r.accuracy))} style={{ width: `${Math.max(r.accuracy, 2)}%` }} />
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      <span className="tabular-nums">{r.attempts.toLocaleString()}</span> answered · <span className="tabular-nums">{r.mastered}</span> mastered
                      {r.due > 0 && (
                        <>
                          {" "}
                          · <span className="whitespace-nowrap font-medium text-warning tabular-nums">{r.due} due</span>
                        </>
                      )}
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {fresh.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">{practised.length === 0 ? "Start with one" : "Not started yet"}</p>
            <ul className="flex flex-wrap gap-2">
              {fresh.map((skill) => (
                <li key={skill}>
                  <Link href={skillHref(skill)} className="inline-flex h-8 items-center rounded-full border border-border px-3 text-xs font-medium transition-colors [@media(hover:hover)]:hover:bg-secondary">
                    {SKILL_META[skill].title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Link href="/progress" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Full progress <ChevronRight />
        </Link>
      </CardContent>
    </Card>
  );
}

const rowClass =
  "flex h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:bg-secondary/70";

function AccountLink({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className={rowClass}>
        <Icon className="size-4 text-muted-foreground" aria-hidden />
        <span className="flex-1">{children}</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

/** Account housekeeping, out of the way at the end of the page; logging out sits last, apart from the rest. */
export function AccountCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Account</CardTitle>
      </CardHeader>
      <CardContent className="px-3">
        <ul className="space-y-0.5">
          <AccountLink href="/profile/edit" icon={Pencil}>
            Edit profile
          </AccountLink>
          <AccountLink href="/profile/recovery" icon={KeyRound}>
            Recovery code
          </AccountLink>
          <AccountLink href="/settings" icon={Settings}>
            Settings
          </AccountLink>
        </ul>
        <form action={logoutAction} className="mt-2 border-t border-border pt-2">
          <button type="submit" className={cn(rowClass, "text-destructive")}>
            <LogOut className="size-4" aria-hidden />
            Log out
          </button>
        </form>
      </CardContent>
    </Card>
  );
}
