import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a page loads: the shape of the home hub, four category tiles over a grid of cards. */
export default function Loading() {
  return (
    <div className="container py-4 sm:py-6" role="status" aria-label="Loading">
      <HubSkeleton />
    </div>
  );
}

/** The hub's outline on its own, for a page that already has the container around it. */
export function HubSkeleton() {
  return (
    <div>
      <div className="mx-auto max-w-3xl space-y-6 pt-1">
        <div className="grid grid-cols-4 gap-3 sm:gap-5">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex flex-col items-center gap-2.5">
              <Skeleton className="h-[4.25rem] w-full rounded-2xl sm:h-20" />
              <Skeleton className="h-2.5 w-12" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="rounded-2xl bg-card p-5 shadow-card">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="mt-6 h-10 w-40 rounded-lg" />
              <Skeleton className="mt-3 h-3 w-48 max-w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
