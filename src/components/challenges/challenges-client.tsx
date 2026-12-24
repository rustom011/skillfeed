"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Trophy,
  Plus,
  Clock,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  History,
  Flame,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { PersonalGoalCard } from "@/components/profile/personal-goal-card";
import { logSolvedQuestionsAction } from "@/actions/challenges";
import { useToast } from "@/components/providers/toast-provider";
import { formatLocalDate, formatPrettyDate, parseDateUTC } from "@/lib/dates";
import { badgeMap } from "@/config/site";
import type {
  ChallengeWithStats,
  PersonalGoal,
  Profile,
  QuestionLog,
} from "@/types/database";

function CountdownLabel({ endDate }: { endDate: string }) {
  const [label, setLabel] = useState<string>("");

  useEffect(() => {
    const compute = () => {
      // Deadline is end of endDate (23:59:59 UTC-adjusted local)
      const end = parseDateUTC(endDate);
      end.setUTCHours(23, 59, 59, 999);
      const diffMs = end.getTime() - Date.now();
      if (diffMs <= 0) {
        setLabel("Ended");
        return;
      }
      const totalHrs = Math.floor(diffMs / (1000 * 60 * 60));
      const days = Math.floor(totalHrs / 24);
      const hrs = totalHrs % 24;
      const mins = Math.floor((diffMs / (1000 * 60)) % 60);
      if (days > 0) setLabel(`${days}d ${hrs}h left`);
      else if (hrs > 0) setLabel(`${hrs}h ${mins}m left`);
      else setLabel(`${Math.max(1, mins)}m left`);
    };

    compute();
    const timer = window.setInterval(compute, 60000);
    return () => window.clearInterval(timer);
  }, [endDate]);

  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-text-secondary tabular-nums">
      <Clock className="h-3.5 w-3.5 text-warning" />
      {label || `Until ${formatPrettyDate(endDate)}`}
    </span>
  );
}

export function ChallengesClient({
  profile,
  activeChallenges,
  pastChallenges,
  personalGoal,
  recentLogs,
}: {
  profile: Profile;
  activeChallenges: ChallengeWithStats[];
  pastChallenges: ChallengeWithStats[];
  personalGoal: PersonalGoal | null;
  recentLogs: QuestionLog[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [logOpen, setLogOpen] = useState(false);
  const [count, setCount] = useState(1);
  const [problemTitle, setProblemTitle] = useState("");
  const [problemUrl, setProblemUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleQuickLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await logSolvedQuestionsAction({
        count,
        problem_title: problemTitle,
        problem_url: problemUrl,
        client_date: formatLocalDate(),
      });
      if (!res.success || !res.data) {
        toast({
          title: "Could not log question",
          description: res.error,
          variant: "error",
        });
        return;
      }

      toast({
        title: res.message ?? "Question logged!",
        description: "Progress updated across your goals, heatmap, and challenges.",
        variant: "success",
      });

      for (const ch of res.data.newlyCompletedChallenges) {
        toast({
          title: `Challenge Completed! +${ch.points} pts`,
          description: `You finished "${ch.title}" and earned reward points!`,
          variant: "reward",
        });
      }
      for (const bk of res.data.newlyAwardedBadges) {
        const badge = badgeMap[bk];
        toast({
          title: `Badge Unlocked: ${badge.label}`,
          description: badge.description,
          variant: "reward",
        });
      }

      setCount(1);
      setProblemTitle("");
      setProblemUrl("");
      setLogOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="sf-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-text flex items-center gap-2">
            <Trophy className="h-6 w-6 text-amber-500" />
            Challenges & Goals
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Complete admin challenges before the deadline to automatically earn Reward Points.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {profile.role === "admin" && (
            <Link href="/admin?tab=challenges">
              <Button variant="outline" size="sm">
                <ShieldCheck className="h-4 w-4" />
                Manage Challenges
              </Button>
            </Link>
          )}
          <Button onClick={() => setLogOpen(true)}>
            <Plus className="h-4 w-4" />
            Log Solved Question
          </Button>
        </div>
      </div>

      {/* Personal Goal */}
      <PersonalGoalCard initialGoal={personalGoal} />

      {/* Active Challenges */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-text flex items-center gap-2">
            <Flame className="h-4 w-4 text-streak" />
            Active Group Challenges ({activeChallenges.length})
          </h2>
        </div>

        {activeChallenges.length === 0 ? (
          <EmptyState
            icon={<Trophy className="h-6 w-6" />}
            title="No active challenges right now"
            description="Check back when your admin launches the next group point challenge!"
          />
        ) : (
          <div className="grid gap-4">
            {activeChallenges.map((ch) => {
              const pct = Math.min(
                100,
                Math.round(
                  (ch.my_progress / Math.max(1, ch.target_questions)) * 100
                )
              );
              return (
                <article
                  key={ch.id}
                  className={`sf-card p-5 space-y-4 ${
                    ch.my_completed ? "border-success/40" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-extrabold text-text">
                          {ch.title}
                        </h3>
                        {ch.my_completed && (
                          <Pill variant="success">
                            <CheckCircle2 className="h-3 w-3" />
                            Completed • +{ch.reward_points} pts awarded
                          </Pill>
                        )}
                      </div>
                      {ch.reward_note && (
                        <p className="text-sm font-medium text-primary">
                          {ch.reward_note}
                        </p>
                      )}
                      {ch.description && (
                        <p className="text-xs text-text-secondary leading-relaxed">
                          {ch.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <Pill variant="warning" className="text-xs px-2.5 py-1 font-bold">
                        <Trophy className="h-3.5 w-3.5" />+{ch.reward_points} Points
                      </Pill>
                      <CountdownLabel endDate={ch.end_date} />
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-text tabular-nums">
                        Your progress: {ch.my_progress} / {ch.target_questions}{" "}
                        questions
                      </span>
                      <span className="font-bold text-primary tabular-nums">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          ch.my_completed ? "bg-success" : "bg-primary"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-text-muted">
                      Window: {formatPrettyDate(ch.start_date)} –{" "}
                      {formatPrettyDate(ch.end_date)}
                    </p>
                  </div>

                  {/* Friends who completed */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border-subtle">
                    <div className="flex items-center gap-2.5">
                      {ch.completers.length > 0 ? (
                        <>
                          <div className="flex -space-x-2">
                            {ch.completers.slice(0, 6).map((c) => (
                              <Link
                                key={c.id}
                                href={`/profile/${c.username}`}
                                title={c.full_name}
                              >
                                <Avatar
                                  src={c.avatar_url}
                                  name={c.full_name}
                                  size="sm"
                                  className="ring-2 ring-surface"
                                />
                              </Link>
                            ))}
                          </div>
                          <span className="text-xs text-text-secondary">
                            <strong className="text-text">
                              {ch.completed_count}
                            </strong>{" "}
                            {ch.completed_count === 1 ? "friend" : "friends"}{" "}
                            completed
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-text-muted">
                          Be the first to complete this challenge!
                        </span>
                      )}
                    </div>

                    {!ch.my_completed && (
                      <Button size="sm" onClick={() => setLogOpen(true)}>
                        <Plus className="h-3.5 w-3.5" />
                        Log Progress
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Past Challenges */}
      {pastChallenges.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-text flex items-center gap-2">
            <History className="h-4 w-4 text-text-muted" />
            Past Challenges ({pastChallenges.length})
          </h2>
          <div className="sf-card divide-y divide-border-subtle overflow-hidden">
            {pastChallenges.map((ch) => (
              <div
                key={ch.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-text">{ch.title}</h3>
                    {ch.my_completed ? (
                      <Pill variant="success">Completed (+{ch.reward_points})</Pill>
                    ) : (
                      <Pill variant="default">Ended</Pill>
                    )}
                  </div>
                  <p className="text-xs text-text-muted">
                    {formatPrettyDate(ch.start_date)} – {formatPrettyDate(ch.end_date)} •{" "}
                    Target: {ch.target_questions} questions • {ch.completed_count}{" "}
                    completed
                  </p>
                </div>
                <span className="text-xs font-semibold text-text-secondary tabular-nums">
                  Your count: {ch.my_progress}/{ch.target_questions}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent Question Logs */}
      {recentLogs.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-text">
            Your Recent Solved Logs
          </h2>
          <div className="sf-card divide-y divide-border-subtle overflow-hidden">
            {recentLogs.map((log) => (
              <div
                key={log.id}
                className="px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <Pill variant="primary" className="tabular-nums font-bold shrink-0">
                    +{log.count}
                  </Pill>
                  <div className="min-w-0">
                    <p className="font-medium text-text truncate">
                      {log.problem_title || "Solved coding problem"}
                    </p>
                    <p className="text-[11px] text-text-muted capitalize">
                      {log.source} • {formatPrettyDate(log.logged_date)}
                    </p>
                  </div>
                </div>
                {log.problem_url && (
                  <a
                    href={log.problem_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-primary hover:underline inline-flex items-center gap-1 text-xs"
                  >
                    Link <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Log Modal */}
      <Modal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        title="Log Solved Questions"
        description="Counts automatically toward your streak, heatmap, personal goal, and active challenges."
      >
        <form onSubmit={handleQuickLog} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Number of questions solved
            </label>
            <input
              type="number"
              required
              min={1}
              max={100}
              value={count}
              onChange={(e) =>
                setCount(
                  Math.max(1, Math.min(100, Number.parseInt(e.target.value, 10) || 1))
                )
              }
              className="sf-input tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Problem name / note (optional)
            </label>
            <input
              type="text"
              maxLength={180}
              value={problemTitle}
              onChange={(e) => setProblemTitle(e.target.value)}
              placeholder="e.g., Coin Change II (DP)"
              className="sf-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Problem URL (optional)
            </label>
            <input
              type="text"
              value={problemUrl}
              onChange={(e) => setProblemUrl(e.target.value)}
              placeholder="https://leetcode.com/problems/..."
              className="sf-input"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setLogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Log Questions
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
