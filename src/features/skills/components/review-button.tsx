"use client";

import { log } from "@/lib/logger";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { localFetchFor, playHref } from "@/features/offline/lib/local-store";
import { useLocalStore } from "@/features/auth/components/viewer-provider";
import { loadSettings } from "@/features/settings/lib/settings";
import { Button } from "@/components/ui/button";

import type { Skill } from "@/features/skills/lib/types";

/** Where the mistakes come from: one session, or the last few days (optionally narrowed to a skill and exercise type). */
type ReviewSource =
  | { reviewSessionId: number }
  | { reviewRecentDays: number; skill?: Skill; exerciseType?: string };

interface ReviewButtonProps {
  source: ReviewSource;
  label: string;
  variant?: "primary" | "outline";
  className?: string;
  /** Mistakes of a session that lives on the server (an older, already uploaded one): the review is started there instead. */
  remote?: boolean;
  /** Open the review in this page's place (from a session's summary), so back from it skips the summary it came from. */
  replace?: boolean;
}

/** Starts a review session made of the questions answered wrong in the given source. */
export default function ReviewButton({ source, label, variant = "primary", className, remote = false, replace = false }: ReviewButtonProps) {
  const router = useRouter();
  const store = useLocalStore();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    if (!remote && !store) return;
    setStarting(true);
    setError(null);
    try {
      const { weakFocusPercent, recentWindow, questionTimeLimit } = loadSettings();
      const res = await (remote ? fetch : localFetchFor(store!))("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "review",
          weakFocusPercent,
          recentWindow,
          questionTimeLimitSeconds: questionTimeLimit,
          ...source,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error === "No mistakes to review" ? "No mistakes to review yet." : "Could not start the review.");
        setStarting(false);
        return;
      }
      const href = remote ? `/practice/${data.id}` : playHref(data.id);
      if (replace) router.replace(href);
      else router.push(href);
    } catch (err) {
      log.error("Could not start a mistake review", err);
      setError("Could not start the review.");
      setStarting(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant={variant === "primary" ? "default" : "outline"}
        onClick={start}
        disabled={starting || (!remote && !store)}
        className={className}
      >
        <RotateCcw />
        {starting ? "Starting…" : label}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
