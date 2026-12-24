"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Trophy,
  Flame,
  CalendarCheck,
  HelpCircle,
  Medal,
  UserPlus,
  UserCheck,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { AdminBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toggleFollowAction } from "@/actions/social";
import { useToast } from "@/components/providers/toast-provider";
import { cn } from "@/lib/utils";
import type { ProfileSummary } from "@/types/database";

type SortKey = "points" | "streak" | "days" | "questions";

const TABS: Array<{ key: SortKey; label: string; icon: React.ReactNode }> = [
  { key: "points", label: "Reward Points", icon: <Trophy className="h-4 w-4" /> },
  { key: "streak", label: "Current Streak", icon: <Flame className="h-4 w-4" /> },
  {
    key: "days",
    label: "Total Active Days",
    icon: <CalendarCheck className="h-4 w-4" />,
  },
  {
    key: "questions",
    label: "Questions Solved",
    icon: <HelpCircle className="h-4 w-4" />,
  },
];

function RankMedal({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-extrabold">
        <Medal className="h-5 w-5" />
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-400/20 text-slate-600 dark:text-slate-300 font-extrabold">
        <Medal className="h-5 w-5" />
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-orange-500/20 text-orange-600 dark:text-orange-400 font-extrabold">
        <Medal className="h-5 w-5" />
      </span>
    );
  }
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center text-sm font-bold text-text-muted tabular-nums">
      {rank}
    </span>
  );
}

export function LeaderboardClient({
  viewerId,
  members,
  initialFollowingIds,
}: {
  viewerId: string;
  members: ProfileSummary[];
  initialFollowingIds: string[];
}) {
  const { toast } = useToast();
  const [sortBy, setSortBy] = useState<SortKey>("points");
  const [followingSet, setFollowingSet] = useState<Set<string>>(
    new Set(initialFollowingIds)
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const sorted = useMemo(() => {
    const copy = [...members];
    copy.sort((a, b) => {
      switch (sortBy) {
        case "streak":
          return (
            b.current_streak - a.current_streak ||
            b.total_active_days - a.total_active_days
          );
        case "days":
          return (
            b.total_active_days - a.total_active_days ||
            b.current_streak - a.current_streak
          );
        case "questions":
          return (
            b.total_questions_solved - a.total_questions_solved ||
            b.reward_points - a.reward_points
          );
        default:
          return (
            b.reward_points - a.reward_points ||
            b.current_streak - a.current_streak
          );
      }
    });
    return copy;
  }, [members, sortBy]);

  const handleFollow = async (targetId: string) => {
    setBusyId(targetId);
    try {
      const res = await toggleFollowAction(targetId);
      if (!res.success || !res.data) {
        toast({ title: res.error ?? "Failed to update follow.", variant: "error" });
        return;
      }
      setFollowingSet((prev) => {
        const next = new Set(prev);
        if (res.data?.following) next.add(targetId);
        else next.delete(targetId);
        return next;
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="sf-card p-5">
        <h1 className="text-2xl font-extrabold tracking-tight text-text flex items-center gap-2">
          <Trophy className="h-6 w-6 text-amber-500" />
          Leaderboard
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Rankings across your entire friend group. Consistency wins!
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setSortBy(t.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer",
                sortBy === t.key
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-surface-muted text-text-secondary border-border hover:border-primary/40 hover:text-text"
              )}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="sf-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-muted/70 text-[11px] uppercase tracking-wider text-text-muted">
                <th className="py-3 px-4 font-semibold w-16">Rank</th>
                <th className="py-3 px-4 font-semibold">Member</th>
                <th className="py-3 px-3 font-semibold text-right">Points</th>
                <th className="py-3 px-3 font-semibold text-right">Streak</th>
                <th className="py-3 px-3 font-semibold text-right hidden sm:table-cell">
                  Active Days
                </th>
                <th className="py-3 px-3 font-semibold text-right hidden md:table-cell">
                  Questions
                </th>
                <th className="py-3 px-4 font-semibold text-right w-28">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {sorted.map((member, index) => {
                const rank = index + 1;
                const isMe = member.id === viewerId;
                const isFollowing = followingSet.has(member.id);
                return (
                  <tr
                    key={member.id}
                    className={cn(
                      "transition-colors hover:bg-surface-muted/50",
                      rank === 1 && "bg-amber-500/[0.06]",
                      rank === 2 && "bg-slate-400/[0.06]",
                      rank === 3 && "bg-orange-500/[0.05]",
                      isMe && "ring-1 ring-inset ring-primary/30"
                    )}
                  >
                    <td className="py-3 px-4">
                      <RankMedal rank={rank} />
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        href={`/profile/${member.username}`}
                        className="flex items-center gap-3 group min-w-[160px]"
                      >
                        <Avatar
                          src={member.avatar_url}
                          name={member.full_name}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-bold text-text group-hover:text-primary truncate">
                              {member.full_name}
                            </p>
                            {member.role === "admin" && (
                              <AdminBadge className="scale-90 origin-left" />
                            )}
                            {isMe && (
                              <span className="text-[10px] font-semibold text-primary">
                                (You)
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-text-muted truncate">
                            @{member.username}
                          </p>
                        </div>
                      </Link>
                    </td>
                    <td
                      className={cn(
                        "py-3 px-3 text-right text-sm tabular-nums",
                        sortBy === "points"
                          ? "font-extrabold text-primary"
                          : "font-semibold text-text"
                      )}
                    >
                      {member.reward_points}
                    </td>
                    <td
                      className={cn(
                        "py-3 px-3 text-right text-sm tabular-nums",
                        sortBy === "streak"
                          ? "font-extrabold text-streak"
                          : "font-semibold text-text"
                      )}
                    >
                      {member.current_streak}d
                    </td>
                    <td
                      className={cn(
                        "py-3 px-3 text-right text-sm tabular-nums hidden sm:table-cell",
                        sortBy === "days"
                          ? "font-extrabold text-success"
                          : "text-text-secondary"
                      )}
                    >
                      {member.total_active_days}
                    </td>
                    <td
                      className={cn(
                        "py-3 px-3 text-right text-sm tabular-nums hidden md:table-cell",
                        sortBy === "questions"
                          ? "font-extrabold text-indigo-500"
                          : "text-text-secondary"
                      )}
                    >
                      {member.total_questions_solved}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isMe ? (
                        <Link href={`/profile/${member.username}`}>
                          <Button size="sm" variant="ghost">
                            Profile
                          </Button>
                        </Link>
                      ) : (
                        <Button
                          size="sm"
                          variant={isFollowing ? "secondary" : "outline"}
                          loading={busyId === member.id}
                          onClick={() => handleFollow(member.id)}
                        >
                          {isFollowing ? (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Following</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Follow</span>
                            </>
                          )}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
