import Link from "next/link";
import {
  CalendarCheck,
  Flame,
  Trophy,
  Target,
  Bookmark,
  ChevronRight,
  HelpCircle,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { AdminBadge } from "@/components/ui/badge";
import type { PersonalGoal, Profile } from "@/types/database";

export function LeftSidebar({
  profile,
  personalGoal,
}: {
  profile: Profile;
  personalGoal: PersonalGoal | null;
}) {
  const progressPct = personalGoal
    ? Math.min(
        100,
        Math.round((personalGoal.current_count / Math.max(1, personalGoal.target_count)) * 100)
      )
    : 0;

  return (
    <aside className="hidden lg:block w-[264px] shrink-0">
      <div className="sticky top-[72px] space-y-4">
        {/* Mini Profile Card */}
        <div className="sf-card overflow-hidden">
          <div className="h-16 bg-gradient-to-r from-[#0a66c2] via-[#1b75d0] to-[#378fe9] dark:from-[#1d3f66] dark:via-[#1e4e82] dark:to-[#24619f]" />
          <div className="px-4 pb-4">
            <Link
              href={`/profile/${profile.username}`}
              className="flex flex-col items-center -mt-9 text-center group"
            >
              <Avatar
                src={profile.avatar_url}
                name={profile.full_name}
                size="lg"
                className="ring-4 ring-surface h-[68px] w-[68px] text-lg"
              />
              <h2 className="mt-2.5 text-base font-bold text-text group-hover:text-primary transition-colors">
                {profile.full_name}
              </h2>
              <p className="text-xs text-text-muted">@{profile.username}</p>
              {profile.role === "admin" && <AdminBadge className="mt-1.5" />}
            </Link>

            {profile.bio && (
              <p className="mt-2.5 text-center text-xs text-text-secondary line-clamp-2">
                {profile.bio}
              </p>
            )}

            <div className="mt-4 pt-3 border-t border-border-subtle space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-text-secondary">
                  <CalendarCheck className="h-3.5 w-3.5 text-success" />
                  Total Active Days
                </span>
                <span className="font-bold text-text tabular-nums">
                  {profile.total_active_days}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-text-secondary">
                  <Flame className="h-3.5 w-3.5 text-streak" />
                  Current Streak
                </span>
                <span className="font-bold text-streak tabular-nums">
                  {profile.current_streak} {profile.current_streak === 1 ? "day" : "days"}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-text-secondary">
                  <Trophy className="h-3.5 w-3.5 text-amber-500" />
                  Reward Points
                </span>
                <span className="font-bold text-primary tabular-nums">
                  {profile.reward_points}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-text-secondary">
                  <HelpCircle className="h-3.5 w-3.5 text-indigo-500" />
                  Questions Solved
                </span>
                <span className="font-bold text-text tabular-nums">
                  {profile.total_questions_solved}
                </span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border-subtle">
              <Link
                href="/saved"
                className="flex items-center justify-between text-xs font-medium text-text-secondary hover:text-text transition-colors"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Bookmark className="h-3.5 w-3.5" />
                  Saved Posts & PDFs
                </span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Personal Goal Card */}
        <div className="sf-card p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-text">
              <Target className="h-4 w-4 text-primary" />
              Personal Goal
            </span>
            <Link
              href="/challenges#personal-goal"
              className="text-[11px] font-medium text-primary hover:underline"
            >
              {personalGoal ? "Edit" : "Set goal"}
            </Link>
          </div>

          {personalGoal ? (
            <>
              <p className="text-xs font-medium text-text-secondary truncate">
                {personalGoal.title}
              </p>
              <div className="mt-2.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-text tabular-nums">
                  {personalGoal.current_count} / {personalGoal.target_count} solved
                </span>
                <span className="text-[11px] font-semibold text-primary tabular-nums">
                  {progressPct}%
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full rounded-full bg-surface-muted overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    progressPct >= 100 ? "bg-success" : "bg-primary"
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="mt-2 text-[10px] uppercase tracking-wider text-text-muted font-medium">
                {personalGoal.period_type} target
                {progressPct >= 100 ? " • Achieved!" : ""}
              </p>
            </>
          ) : (
            <p className="text-xs text-text-muted leading-relaxed">
              Set a daily or weekly coding target to track your momentum right here.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
