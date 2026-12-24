"use client";

import { useEffect, useState } from "react";
import { Flame, X } from "lucide-react";
import { formatLocalDate } from "@/lib/dates";

export function StreakWarningBanner({
  lastActiveDate,
  currentStreak,
  hasActivityTodayServer,
}: {
  lastActiveDate: string | null;
  currentStreak: number;
  hasActivityTodayServer: boolean;
}) {
  const [dismissed, setDismissed] = useState(false);
  const [isInactiveToday, setIsInactiveToday] = useState(
    !hasActivityTodayServer
  );

  useEffect(() => {
    const today = formatLocalDate();
    if (lastActiveDate === today || hasActivityTodayServer) {
      const id = window.requestAnimationFrame(() => setIsInactiveToday(false));
      return () => window.cancelAnimationFrame(id);
    }
    const storedKey = `skillfeed-streak-dismissed-${today}`;
    if (window.sessionStorage.getItem(storedKey) === "1") {
      const id = window.requestAnimationFrame(() => setDismissed(true));
      return () => window.cancelAnimationFrame(id);
    }
  }, [lastActiveDate, hasActivityTodayServer]);

  if (!isInactiveToday || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(
        `skillfeed-streak-dismissed-${formatLocalDate()}`,
        "1"
      );
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="animate-sf-in flex items-start gap-3 rounded-xl border border-orange-500/35 bg-streak-soft px-4 py-3 text-sm">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-streak">
        <Flame className="h-4 w-4 fill-current" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-text leading-snug">
          You haven&apos;t logged today&apos;s update yet!
        </p>
        <p className="mt-0.5 text-xs text-text-secondary">
          {currentStreak > 0
            ? `Post your progress or solve today's POTD to protect your ${currentStreak}-day streak.`
            : "Post your progress or solve a coding problem to start your streak today."}
        </p>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        className="shrink-0 rounded-full p-1 text-text-muted hover:text-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        aria-label="Dismiss reminder"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
