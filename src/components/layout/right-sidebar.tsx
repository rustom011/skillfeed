import Link from "next/link";
import {
  Code2,
  Trophy,
  FileText,
  ExternalLink,
  CheckCircle2,
  ArrowRight,
  Clock,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { DifficultyPill, Pill } from "@/components/ui/badge";
import { formatBytes } from "@/lib/utils";
import { parseDateUTC } from "@/lib/dates";
import type {
  ChallengeWithStats,
  PdfWithAuthor,
  PotdWithStats,
  ProfileSummary,
} from "@/types/database";

function daysUntil(dateStr: string): string {
  const target = parseDateUTC(dateStr).getTime();
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diff = Math.ceil((target - todayUtc) / (1000 * 60 * 60 * 24));
  if (diff <= 0) return "Ends today";
  if (diff === 1) return "1 day left";
  return `${diff} days left`;
}

export function RightSidebar({
  todayPotd,
  activeChallenges,
  miniLeaderboard,
  latestPdfs,
}: {
  todayPotd: PotdWithStats | null;
  activeChallenges: ChallengeWithStats[];
  miniLeaderboard: ProfileSummary[];
  latestPdfs: PdfWithAuthor[];
}) {
  return (
    <aside className="hidden xl:block w-[300px] shrink-0">
      <div className="sticky top-[72px] space-y-4">
        {/* Today's POTD */}
        <div className="sf-card p-4">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-text">
              <Code2 className="h-4 w-4 text-primary" />
              Program of the Day
            </h3>
            <Link
              href="/potd"
              className="text-[11px] font-medium text-primary hover:underline"
            >
              View
            </Link>
          </div>

          {todayPotd ? (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-text leading-snug">
                  {todayPotd.title}
                </p>
                <DifficultyPill difficulty={todayPotd.difficulty} />
              </div>
              <p className="text-xs text-text-secondary">
                {todayPotd.solve_count}{" "}
                {todayPotd.solve_count === 1 ? "friend" : "friends"} solved
              </p>
              <div className="flex items-center gap-2 pt-1">
                <Link
                  href="/potd"
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    todayPotd.solved_by_me
                      ? "bg-success-soft text-success border border-success/25"
                      : "bg-primary text-primary-foreground hover:bg-primary-hover"
                  }`}
                >
                  {todayPotd.solved_by_me ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Solved
                    </>
                  ) : (
                    <>Solve & Post</>
                  )}
                </Link>
                <a
                  href={todayPotd.problem_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center h-8 w-8 rounded-full border border-border text-text-secondary hover:bg-surface-hover hover:text-text transition-colors"
                  title="Open problem link"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <p className="text-xs text-text-muted">
              No POTD posted yet today. Check back soon!
            </p>
          )}
        </div>

        {/* Active Admin Challenges */}
        <div className="sf-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-text">
              <Trophy className="h-4 w-4 text-amber-500" />
              Active Challenges
            </h3>
            <Link
              href="/challenges"
              className="text-[11px] font-medium text-primary hover:underline"
            >
              See all
            </Link>
          </div>

          {activeChallenges.length > 0 ? (
            <div className="space-y-3">
              {activeChallenges.map((ch) => {
                const pct = Math.min(
                  100,
                  Math.round(
                    (ch.my_progress / Math.max(1, ch.target_questions)) * 100
                  )
                );
                return (
                  <Link
                    key={ch.id}
                    href="/challenges"
                    className="block rounded-xl border border-border-subtle bg-surface-muted/60 p-3 hover:border-primary/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-text leading-snug line-clamp-1">
                        {ch.title}
                      </p>
                      <Pill variant="warning" className="shrink-0">
                        +{ch.reward_points} pts
                      </Pill>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-border-subtle overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          ch.my_completed ? "bg-success" : "bg-primary"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-text-muted">
                      <span className="tabular-nums font-medium text-text-secondary">
                        {ch.my_progress}/{ch.target_questions} questions
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {daysUntil(ch.end_date)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-text-muted">
              No active group challenges right now.
            </p>
          )}
        </div>

        {/* Mini Leaderboard */}
        <div className="sf-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-text">Top Coders</h3>
            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
            >
              Leaderboard
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {miniLeaderboard.length > 0 ? (
            <ul className="space-y-2.5">
              {miniLeaderboard.map((member, index) => (
                <li key={member.id}>
                  <Link
                    href={`/profile/${member.username}`}
                    className="flex items-center gap-2.5 rounded-lg p-1 -mx-1 hover:bg-surface-hover transition-colors"
                  >
                    <span
                      className={`w-5 text-center text-xs font-bold tabular-nums ${
                        index === 0
                          ? "text-amber-500"
                          : index === 1
                            ? "text-slate-400"
                            : index === 2
                              ? "text-orange-500"
                              : "text-text-muted"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <Avatar
                      src={member.avatar_url}
                      name={member.full_name}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-text truncate">
                        {member.full_name}
                      </p>
                      <p className="text-[10px] text-text-muted tabular-nums">
                        {member.current_streak}d streak
                      </p>
                    </div>
                    <span className="text-xs font-bold text-primary tabular-nums">
                      {member.reward_points}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-text-muted">No members yet.</p>
          )}
        </div>

        {/* Latest Shared PDFs */}
        <div className="sf-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-text">
              <FileText className="h-4 w-4 text-indigo-500" />
              Latest PDFs
            </h3>
            <Link
              href="/pdfs"
              className="text-[11px] font-medium text-primary hover:underline"
            >
              Browse
            </Link>
          </div>
          {latestPdfs.length > 0 ? (
            <ul className="space-y-2">
              {latestPdfs.map((pdf) => (
                <li key={pdf.id}>
                  <Link
                    href="/pdfs"
                    className="flex items-start gap-2.5 rounded-lg p-1.5 -mx-1.5 hover:bg-surface-hover transition-colors"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-text truncate">
                        {pdf.title}
                      </p>
                      <p className="text-[10px] text-text-muted truncate">
                        by {pdf.author.full_name} • {formatBytes(pdf.file_size)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-text-muted">
              No PDFs shared yet. Be the first!
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
