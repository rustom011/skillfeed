"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Code2,
  ExternalLink,
  CheckCircle2,
  Sparkles,
  Calendar,
  Users,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DifficultyPill, Pill } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { PostComposer } from "@/components/feed/post-composer";
import { markPotdSolvedAction } from "@/actions/potd";
import { useToast } from "@/components/providers/toast-provider";
import { formatLocalDate, formatPrettyDate } from "@/lib/dates";
import { badgeMap } from "@/config/site";
import type { PotdWithStats, Profile } from "@/types/database";

export function PotdClient({
  profile,
  initialTodayPotd,
  initialArchive,
}: {
  profile: Profile;
  initialTodayPotd: PotdWithStats | null;
  initialArchive: PotdWithStats[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [todayPotd, setTodayPotd] = useState<PotdWithStats | null>(
    initialTodayPotd
  );
  const [archive, setArchive] = useState<PotdWithStats[]>(initialArchive);
  const [solvingId, setSolvingId] = useState<string | null>(null);
  const [composerModal, setComposerModal] = useState<{
    potdId: string;
    potdTitle: string;
    prefillText: string;
  } | null>(null);

  const handleSolve = async (potd: PotdWithStats) => {
    setSolvingId(potd.id);
    try {
      const res = await markPotdSolvedAction(potd.id, formatLocalDate());
      if (!res.success || !res.data) {
        toast({
          title: "Could not mark POTD as solved",
          description: res.error,
          variant: "error",
        });
        return;
      }

      if (!res.data.alreadySolved) {
        const updateItem = (item: PotdWithStats): PotdWithStats => {
          if (item.id !== potd.id) return item;
          const alreadyListed = item.solvers.some((s) => s.id === profile.id);
          return {
            ...item,
            solved_by_me: true,
            solve_count: item.solve_count + 1,
            solvers: alreadyListed
              ? item.solvers
              : [
                  ...item.solvers,
                  {
                    id: profile.id,
                    username: profile.username,
                    full_name: profile.full_name,
                    avatar_url: profile.avatar_url,
                  },
                ],
          };
        };

        setTodayPotd((cur) => (cur ? updateItem(cur) : cur));
        setArchive((list) => list.map(updateItem));
        toast({
          title: "POTD Marked as Solved!",
          description: "+1 question added to your streak, goals, and active challenges.",
          variant: "success",
        });
        for (const ch of res.data.newlyCompletedChallenges) {
          toast({
            title: `Challenge Completed! +${ch.points} pts`,
            description: `You finished "${ch.title}"!`,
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
      }

      setComposerModal({
        potdId: potd.id,
        potdTitle: res.data.potdTitle,
        prefillText: res.data.prefillText,
      });
      router.refresh();
    } finally {
      setSolvingId(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-text flex items-center gap-2">
            <Code2 className="h-6 w-6 text-primary" />
            Program of the Day
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            One curated problem every day to sharpen problem solving together.
          </p>
        </div>
        {profile.role === "admin" && (
          <Link href="/admin?tab=potd">
            <Button variant="outline" size="sm">
              <ShieldCheck className="h-4 w-4" />
              Manage POTDs
            </Button>
          </Link>
        )}
      </div>

      {/* Featured Today's POTD */}
      {todayPotd ? (
        <div className="sf-card overflow-hidden border-primary/30">
          <div className="bg-gradient-to-r from-[#0a66c2] via-[#1b75d0] to-[#378fe9] dark:from-[#163457] dark:via-[#1e4e82] dark:to-[#24619f] px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-white">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              Featured Problem • {formatPrettyDate(todayPotd.potd_date)}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium opacity-95">
              <Users className="h-3.5 w-3.5" />
              {todayPotd.solve_count}{" "}
              {todayPotd.solve_count === 1 ? "friend" : "friends"} solved
            </span>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 className="text-xl sm:text-2xl font-extrabold text-text leading-snug">
                {todayPotd.title}
              </h2>
              <DifficultyPill difficulty={todayPotd.difficulty} />
            </div>

            {todayPotd.description && (
              <p className="text-sm text-text-secondary leading-relaxed whitespace-pre-wrap">
                {todayPotd.description}
              </p>
            )}

            {todayPotd.topic_tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {todayPotd.topic_tags.map((tag) => (
                  <Pill key={tag} variant="primary">
                    #{tag}
                  </Pill>
                ))}
              </div>
            )}

            {todayPotd.solvers.length > 0 && (
              <div className="flex items-center gap-2.5 pt-1">
                <div className="flex -space-x-2">
                  {todayPotd.solvers.slice(0, 6).map((s) => (
                    <Link
                      key={s.id}
                      href={`/profile/${s.username}`}
                      title={s.full_name}
                    >
                      <Avatar
                        src={s.avatar_url}
                        name={s.full_name}
                        size="sm"
                        className="ring-2 ring-surface"
                      />
                    </Link>
                  ))}
                </div>
                <span className="text-xs text-text-secondary">
                  Solved by{" "}
                  <strong className="text-text">
                    {todayPotd.solvers
                      .slice(0, 2)
                      .map((s) => s.full_name.split(" ")[0])
                      .join(", ")}
                  </strong>
                  {todayPotd.solvers.length > 2
                    ? ` and ${todayPotd.solvers.length - 2} more`
                    : ""}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-border-subtle">
              <a
                href={todayPotd.problem_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-border bg-surface-muted px-5 text-sm font-semibold text-text hover:bg-surface-hover transition-colors"
              >
                <ExternalLink className="h-4 w-4" />
                Open Problem
              </a>

              <Button
                size="lg"
                variant={todayPotd.solved_by_me ? "secondary" : "primary"}
                loading={solvingId === todayPotd.id}
                onClick={() => handleSolve(todayPotd)}
              >
                <CheckCircle2
                  className={`h-4 w-4 ${todayPotd.solved_by_me ? "text-success" : ""}`}
                />
                {todayPotd.solved_by_me
                  ? "Solved! Share Approach"
                  : "Mark as Solved & Post"}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={<Code2 className="h-6 w-6" />}
          title="No Program of the Day yet"
          description={
            profile.role === "admin"
              ? "Head to the Admin Panel to publish today's coding problem for the group."
              : "Your admin hasn't published today's problem yet. Check back shortly!"
          }
          action={
            profile.role === "admin" ? (
              <Link href="/admin?tab=potd">
                <Button>Post Today&apos;s POTD</Button>
              </Link>
            ) : undefined
          }
        />
      )}

      {/* Archive */}
      {archive.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-text flex items-center gap-2">
            <Calendar className="h-4 w-4 text-text-muted" />
            Past POTD Archive ({archive.length})
          </h3>
          <div className="sf-card divide-y divide-border-subtle overflow-hidden">
            {archive.map((item) => (
              <div
                key={item.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-muted/40 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-text-muted tabular-nums">
                      {formatPrettyDate(item.potd_date)}
                    </span>
                    <DifficultyPill difficulty={item.difficulty} />
                    {item.solved_by_me && (
                      <Pill variant="success">
                        <CheckCircle2 className="h-3 w-3" />
                        Solved
                      </Pill>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-text truncate">
                    {item.title}
                  </h4>
                  <p className="text-xs text-text-muted">
                    {item.solve_count}{" "}
                    {item.solve_count === 1 ? "friend" : "friends"} solved
                    {item.topic_tags.length > 0
                      ? ` • ${item.topic_tags.map((t) => `#${t}`).join(" ")}`
                      : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={item.problem_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-text-secondary hover:bg-surface-hover hover:text-text transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Problem
                  </a>
                  <Button
                    size="sm"
                    variant={item.solved_by_me ? "secondary" : "outline"}
                    loading={solvingId === item.id}
                    onClick={() => handleSolve(item)}
                  >
                    {item.solved_by_me ? "Share Post" : "Mark Solved"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pre-filled Post Composer Modal after Marking Solved */}
      <Modal
        open={Boolean(composerModal)}
        onClose={() => setComposerModal(null)}
        title="Share Your Solution!"
        description="Optionally add your intuition, code snippet, or screenshot before publishing to the feed."
        maxWidth="lg"
      >
        {composerModal && (
          <PostComposer
            profile={profile}
            initialContent={composerModal.prefillText}
            potdId={composerModal.potdId}
            potdLabel={composerModal.potdTitle}
            autoExpand
            onPosted={() => {
              setComposerModal(null);
              router.push("/");
            }}
          />
        )}
      </Modal>
    </div>
  );
}
