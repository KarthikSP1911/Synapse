import { Skeleton } from "@/components/ui/skeleton";

/**
 * Loading screens in the shape of the page being opened, so a slow tap shows the right outline at once (the root
 * `loading.tsx` has the home hub's shape and would otherwise stand in for every page). Used by the route `loading.tsx` files.
 */

function Frame({ narrow, children }: { narrow?: boolean; children: React.ReactNode }) {
  return (
    <div className={narrow ? "container max-w-3xl py-4 sm:py-6" : "container py-4 sm:py-6"} role="status" aria-label="Loading">
      <div className="space-y-5 sm:space-y-8">{children}</div>
    </div>
  );
}

function Heading() {
  return (
    <div className="space-y-2.5">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="h-9 w-56 max-w-full rounded-lg" />
      <Skeleton className="h-3 w-72 max-w-full" />
    </div>
  );
}

function Card({ className = "h-56" }: { className?: string }) {
  return (
    <div className="rounded-2xl bg-card p-5 shadow-card sm:p-6">
      <Skeleton className="h-6 w-32" />
      <Skeleton className={`mt-5 w-full rounded-xl ${className}`} />
    </div>
  );
}

/** Progress: heading, a row of stat tiles, then chart cards. */
export function DashboardSkeleton() {
  return (
    <Frame>
      <Heading />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-2xl bg-card p-4 shadow-card">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="mt-3 h-8 w-20 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card />
        <Card />
      </div>
    </Frame>
  );
}

/** Tables: heading, then one large heatmap card. */
export function HeatmapSkeleton() {
  return (
    <Frame>
      <Heading />
      <Card className="aspect-square max-h-[32rem]" />
    </Frame>
  );
}

/** Profile: the avatar and name, then cards. */
export function ProfileSkeleton() {
  return (
    <Frame>
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 shrink-0 rounded-full sm:size-20" />
        <div className="min-w-0 flex-1 space-y-2.5">
          <Skeleton className="h-7 w-44 max-w-full rounded-lg" />
          <Skeleton className="h-3 w-28" />
        </div>
      </div>
      <Card className="h-36" />
      <Card className="h-44" />
    </Frame>
  );
}

/** A skill's or a game's setup screen: title, the quick-start card with its Start button, and the Customize row. */
export function SetupSkeleton() {
  return (
    <Frame narrow>
      <Skeleton className="h-10 w-48 max-w-full rounded-lg" />
      <div className="rounded-2xl bg-card p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-9 w-20 rounded-full" />
          ))}
        </div>
        <Skeleton className="mt-5 h-3 w-64 max-w-full" />
        <Skeleton className="mt-6 h-12 w-full rounded-xl" />
      </div>
      <Skeleton className="h-14 w-full rounded-2xl" />
    </Frame>
  );
}
