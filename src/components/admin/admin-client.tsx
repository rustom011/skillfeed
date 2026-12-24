"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Users,
  Code2,
  Trophy,
  Trash2,
  Pencil,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Plus,
  FileText,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { AdminBadge, DifficultyPill, Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/providers/toast-provider";
import { deletePotdAction, upsertPotdAction } from "@/actions/potd";
import {
  deleteChallengeAction,
  upsertChallengeAction,
} from "@/actions/challenges";
import { deletePostAction } from "@/actions/posts";
import { deletePdfAction } from "@/actions/pdfs";
import { formatLocalDate, formatPrettyDate, shiftDateString } from "@/lib/dates";
import { cn, formatBytes, formatRelativeTime } from "@/lib/utils";
import type {
  AdminMemberActivity,
  ChallengeWithStats,
  PdfWithAuthor,
  PostWithAuthor,
  PotdWithStats,
} from "@/types/database";

type AdminTab = "activity" | "potd" | "challenges" | "moderation";

export function AdminClient({
  initialTab,
  todayStr,
  memberActivities,
  initialPotds,
  initialChallenges,
  initialPosts,
  initialPdfs,
}: {
  initialTab: AdminTab;
  todayStr: string;
  memberActivities: AdminMemberActivity[];
  initialPotds: PotdWithStats[];
  initialChallenges: ChallengeWithStats[];
  initialPosts: PostWithAuthor[];
  initialPdfs: PdfWithAuthor[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<AdminTab>(initialTab);

  // POTD state
  const [potds, setPotds] = useState(initialPotds);
  const [editingPotdId, setEditingPotdId] = useState<string | undefined>(undefined);
  const [potdTitle, setPotdTitle] = useState("");
  const [potdDesc, setPotdDesc] = useState("");
  const [potdUrl, setPotdUrl] = useState("");
  const [potdDifficulty, setPotdDifficulty] = useState<"Easy" | "Medium" | "Hard">("Medium");
  const [potdTags, setPotdTags] = useState("");
  const [potdDate, setPotdDate] = useState(todayStr);
  const [potdSaving, setPotdSaving] = useState(false);

  // Challenge state
  const [challenges, setChallenges] = useState(initialChallenges);
  const [editingChId, setEditingChId] = useState<string | undefined>(undefined);
  const [chTitle, setChTitle] = useState("");
  const [chRewardNote, setChRewardNote] = useState("");
  const [chDesc, setChDesc] = useState("");
  const [chTarget, setChTarget] = useState(10);
  const [chPoints, setChPoints] = useState(100);
  const [chStart, setChStart] = useState(todayStr);
  const [chEnd, setChEnd] = useState(shiftDateString(todayStr, 5));
  const [chSaving, setChSaving] = useState(false);

  // Moderation state
  const [posts, setPosts] = useState(initialPosts);
  const [pdfs, setPdfs] = useState(initialPdfs);

  const activeToday = memberActivities.filter((m) => m.active_today);
  const inactiveToday = memberActivities.filter((m) => !m.active_today);

  const resetPotdForm = () => {
    setEditingPotdId(undefined);
    setPotdTitle("");
    setPotdDesc("");
    setPotdUrl("");
    setPotdDifficulty("Medium");
    setPotdTags("");
    setPotdDate(todayStr);
  };

  const handlePotdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPotdSaving(true);
    try {
      const res = await upsertPotdAction({
        id: editingPotdId,
        title: potdTitle,
        description: potdDesc,
        problem_url: potdUrl,
        difficulty: potdDifficulty,
        topic_tags: potdTags,
        potd_date: potdDate,
      });
      if (!res.success || !res.data) {
        toast({ title: res.error ?? "Failed to save POTD.", variant: "error" });
        return;
      }
      toast({ title: res.message ?? "POTD saved!", variant: "success" });
      resetPotdForm();
      router.refresh();
      // Optimistically update local list
      const saved = res.data.potd;
      setPotds((prev) => {
        const idx = prev.findIndex(
          (p) => p.id === saved.id || p.potd_date === saved.potd_date
        );
        const enriched: PotdWithStats = {
          ...saved,
          solve_count: idx >= 0 ? prev[idx].solve_count : 0,
          solved_by_me: idx >= 0 ? prev[idx].solved_by_me : false,
          solvers: idx >= 0 ? prev[idx].solvers : [],
        };
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = enriched;
          return copy;
        }
        return [enriched, ...prev].sort((a, b) =>
          b.potd_date.localeCompare(a.potd_date)
        );
      });
    } finally {
      setPotdSaving(false);
    }
  };

  const startEditPotd = (p: PotdWithStats) => {
    setEditingPotdId(p.id);
    setPotdTitle(p.title);
    setPotdDesc(p.description);
    setPotdUrl(p.problem_url);
    setPotdDifficulty(p.difficulty);
    setPotdTags(p.topic_tags.join(", "));
    setPotdDate(p.potd_date);
    setTab("potd");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeletePotd = async (id: string) => {
    if (!window.confirm("Delete this POTD entry?")) return;
    const res = await deletePotdAction(id);
    if (!res.success) {
      toast({ title: res.error ?? "Delete failed.", variant: "error" });
      return;
    }
    setPotds((prev) => prev.filter((p) => p.id !== id));
    toast({ title: "POTD deleted", variant: "info" });
    router.refresh();
  };

  const resetChallengeForm = () => {
    setEditingChId(undefined);
    setChTitle("");
    setChRewardNote("");
    setChDesc("");
    setChTarget(10);
    setChPoints(100);
    setChStart(todayStr);
    setChEnd(shiftDateString(todayStr, 5));
  };

  const handleChallengeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChSaving(true);
    try {
      const res = await upsertChallengeAction({
        id: editingChId,
        title: chTitle,
        description: chDesc,
        reward_note: chRewardNote,
        target_questions: chTarget,
        reward_points: chPoints,
        start_date: chStart,
        end_date: chEnd,
      });
      if (!res.success || !res.data) {
        toast({
          title: res.error ?? "Failed to save challenge.",
          variant: "error",
        });
        return;
      }
      toast({ title: res.message ?? "Challenge saved!", variant: "success" });
      const saved = res.data.challenge;
      setChallenges((prev) => {
        const idx = prev.findIndex((c) => c.id === saved.id);
        const enriched: ChallengeWithStats = {
          ...saved,
          my_progress: idx >= 0 ? prev[idx].my_progress : 0,
          my_completed: idx >= 0 ? prev[idx].my_completed : false,
          my_points_awarded: idx >= 0 ? prev[idx].my_points_awarded : false,
          completed_count: idx >= 0 ? prev[idx].completed_count : 0,
          completers: idx >= 0 ? prev[idx].completers : [],
          participants: idx >= 0 ? prev[idx].participants : [],
        };
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = enriched;
          return copy;
        }
        return [enriched, ...prev];
      });
      resetChallengeForm();
      router.refresh();
    } finally {
      setChSaving(false);
    }
  };

  const startEditChallenge = (c: ChallengeWithStats) => {
    setEditingChId(c.id);
    setChTitle(c.title);
    setChRewardNote(c.reward_note);
    setChDesc(c.description);
    setChTarget(c.target_questions);
    setChPoints(c.reward_points);
    setChStart(c.start_date);
    setChEnd(c.end_date);
    setTab("challenges");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteChallenge = async (id: string) => {
    if (!window.confirm("Delete this challenge permanently?")) return;
    const res = await deleteChallengeAction(id);
    if (!res.success) {
      toast({ title: res.error ?? "Delete failed.", variant: "error" });
      return;
    }
    setChallenges((prev) => prev.filter((c) => c.id !== id));
    toast({ title: "Challenge deleted", variant: "info" });
    router.refresh();
  };

  const handleDeletePost = async (id: string) => {
    if (!window.confirm("Moderate & delete this post?")) return;
    const res = await deletePostAction(id, formatLocalDate());
    if (!res.success) {
      toast({ title: res.error ?? "Failed to delete post.", variant: "error" });
      return;
    }
    setPosts((prev) => prev.filter((p) => p.id !== id));
    toast({ title: "Post removed", variant: "info" });
  };

  const handleDeletePdf = async (id: string) => {
    if (!window.confirm("Moderate & delete this PDF?")) return;
    const res = await deletePdfAction(id);
    if (!res.success) {
      toast({ title: res.error ?? "Failed to delete PDF.", variant: "error" });
      return;
    }
    setPdfs((prev) => prev.filter((p) => p.id !== id));
    toast({ title: "PDF removed", variant: "info" });
  };

  const tabs: Array<{ key: AdminTab; label: string; icon: React.ReactNode }> = [
    { key: "activity", label: "Daily Activity", icon: <Users className="h-4 w-4" /> },
    { key: "potd", label: "Manage POTD", icon: <Code2 className="h-4 w-4" /> },
    {
      key: "challenges",
      label: "Manage Challenges",
      icon: <Trophy className="h-4 w-4" />,
    },
    {
      key: "moderation",
      label: "Moderation",
      icon: <ShieldCheck className="h-4 w-4" />,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="sf-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-text flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-primary" />
              Admin Panel
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              Monitor daily accountability for{" "}
              <strong>{formatPrettyDate(todayStr)}</strong>, manage POTDs,
              challenges, and moderation.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Pill variant="success">Active Today: {activeToday.length}</Pill>
            <Pill variant="warning">Inactive: {inactiveToday.length}</Pill>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer",
                tab === t.key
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

      {/* TAB 1: DAILY ACTIVITY MONITOR */}
      {tab === "activity" && (
        <div className="space-y-5">
          <div className="grid md:grid-cols-2 gap-4">
            {/* Active Today */}
            <div className="sf-card p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-bold text-text flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Active Today ({activeToday.length})
              </h2>
              {activeToday.length === 0 ? (
                <p className="text-xs text-text-muted py-4">
                  Nobody has logged activity yet today.
                </p>
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {activeToday.map((m) => (
                    <li
                      key={m.profile.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <Link
                        href={`/profile/${m.profile.username}`}
                        className="flex items-center gap-2.5 min-w-0"
                      >
                        <Avatar
                          src={m.profile.avatar_url}
                          name={m.profile.full_name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-text truncate">
                            {m.profile.full_name}
                          </p>
                          <p className="text-[11px] text-text-muted">
                            {m.posts_today} post{m.posts_today === 1 ? "" : "s"} •{" "}
                            {m.potds_today} POTD • {m.questions_today} Q •{" "}
                            {m.pdfs_today} PDF
                          </p>
                        </div>
                      </Link>
                      <Pill variant="success" className="shrink-0">
                        {m.profile.current_streak}d
                      </Pill>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Inactive Today */}
            <div className="sf-card p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-bold text-text flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-warning" />
                Inactive Today ({inactiveToday.length})
              </h2>
              {inactiveToday.length === 0 ? (
                <p className="text-xs text-success font-medium py-4">
                  Everyone checked in today! 🎉
                </p>
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {inactiveToday.map((m) => (
                    <li
                      key={m.profile.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <Link
                        href={`/profile/${m.profile.username}`}
                        className="flex items-center gap-2.5 min-w-0"
                      >
                        <Avatar
                          src={m.profile.avatar_url}
                          name={m.profile.full_name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-text truncate">
                            {m.profile.full_name}
                          </p>
                          <p className="text-[11px] text-text-muted">
                            Last active:{" "}
                            {m.profile.last_active_date
                              ? formatPrettyDate(m.profile.last_active_date)
                              : "Never"}
                          </p>
                        </div>
                      </Link>
                      <Pill variant="warning" className="shrink-0">
                        Streak: {m.profile.current_streak}d
                      </Pill>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* All Members Summary Table */}
          <div className="sf-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border">
              <h2 className="text-sm font-bold text-text">
                All Members Summary ({memberActivities.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-muted/70 text-[11px] uppercase tracking-wider text-text-muted">
                    <th className="py-2.5 px-4 font-semibold">Member</th>
                    <th className="py-2.5 px-3 font-semibold">Status Today</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Active Days
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">Streak</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Questions
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {memberActivities.map((m) => (
                    <tr key={m.profile.id} className="hover:bg-surface-muted/40">
                      <td className="py-3 px-4">
                        <Link
                          href={`/profile/${m.profile.username}`}
                          className="flex items-center gap-2.5"
                        >
                          <Avatar
                            src={m.profile.avatar_url}
                            name={m.profile.full_name}
                            size="sm"
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-text">
                                {m.profile.full_name}
                              </span>
                              {m.profile.role === "admin" && (
                                <AdminBadge className="scale-90 origin-left" />
                              )}
                            </div>
                            <p className="text-xs text-text-muted">
                              @{m.profile.username}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="py-3 px-3">
                        {m.active_today ? (
                          <Pill variant="success">Active</Pill>
                        ) : (
                          <Pill variant="warning">Inactive</Pill>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        {m.profile.total_active_days}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-medium text-streak">
                        {m.profile.current_streak}d
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        {m.profile.total_questions_solved}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-primary">
                        {m.profile.reward_points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MANAGE POTD */}
      {tab === "potd" && (
        <div className="grid lg:grid-cols-5 gap-5">
          <form
            onSubmit={handlePotdSubmit}
            className="lg:col-span-2 sf-card p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-text flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-primary" />
                {editingPotdId ? "Edit POTD" : "Publish POTD"}
              </h2>
              {editingPotdId && (
                <button
                  type="button"
                  onClick={resetPotdForm}
                  className="text-xs text-primary hover:underline cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Problem Title
              </label>
              <input
                type="text"
                required
                value={potdTitle}
                onChange={(e) => setPotdTitle(e.target.value)}
                placeholder="e.g., Longest Increasing Subsequence"
                className="sf-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Problem URL (LeetCode / GFG / Codeforces)
              </label>
              <input
                type="text"
                required
                value={potdUrl}
                onChange={(e) => setPotdUrl(e.target.value)}
                placeholder="https://leetcode.com/problems/..."
                className="sf-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">
                  Difficulty
                </label>
                <select
                  value={potdDifficulty}
                  onChange={(e) =>
                    setPotdDifficulty(e.target.value as "Easy" | "Medium" | "Hard")
                  }
                  className="sf-input"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={potdDate}
                  onChange={(e) => setPotdDate(e.target.value)}
                  className="sf-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Topic Tags (comma-separated)
              </label>
              <input
                type="text"
                value={potdTags}
                onChange={(e) => setPotdTags(e.target.value)}
                placeholder="DP, BinarySearch, Array"
                className="sf-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Description / Hints
              </label>
              <textarea
                rows={4}
                value={potdDesc}
                onChange={(e) => setPotdDesc(e.target.value)}
                placeholder="Brief summary, constraints, or helpful hint..."
                className="sf-input resize-y"
              />
            </div>

            <Button type="submit" loading={potdSaving} className="w-full">
              {editingPotdId ? "Update POTD" : "Publish & Notify Friends"}
            </Button>
          </form>

          <div className="lg:col-span-3 sf-card divide-y divide-border-subtle overflow-hidden h-fit">
            <div className="px-5 py-3.5 border-b border-border">
              <h2 className="text-sm font-bold text-text">
                Existing POTDs ({potds.length})
              </h2>
            </div>
            {potds.length === 0 ? (
              <p className="p-6 text-center text-xs text-text-muted">
                No POTDs published yet.
              </p>
            ) : (
              potds.map((p) => (
                <div
                  key={p.id}
                  className="p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-text-muted tabular-nums">
                        {formatPrettyDate(p.potd_date)}
                      </span>
                      <DifficultyPill difficulty={p.difficulty} />
                      <Pill variant="primary">{p.solve_count} solved</Pill>
                    </div>
                    <p className="text-sm font-bold text-text truncate">{p.title}</p>
                    <a
                      href={p.problem_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      Open link <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditPotd(p)}
                      className="rounded-lg p-1.5 text-text-secondary hover:bg-surface-hover hover:text-text cursor-pointer"
                      title="Edit POTD"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePotd(p.id)}
                      className="rounded-lg p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger cursor-pointer"
                      title="Delete POTD"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MANAGE CHALLENGES */}
      {tab === "challenges" && (
        <div className="grid lg:grid-cols-5 gap-5">
          <form
            onSubmit={handleChallengeSubmit}
            className="lg:col-span-2 sf-card p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-text flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-primary" />
                {editingChId ? "Edit Challenge" : "Create Challenge"}
              </h2>
              {editingChId && (
                <button
                  type="button"
                  onClick={resetChallengeForm}
                  className="text-xs text-primary hover:underline cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Challenge Title
              </label>
              <input
                type="text"
                required
                value={chTitle}
                onChange={(e) => setChTitle(e.target.value)}
                placeholder="e.g., 5-Day DSA Sprint"
                className="sf-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Reward Note
              </label>
              <input
                type="text"
                value={chRewardNote}
                onChange={(e) => setChRewardNote(e.target.value)}
                placeholder="Complete 10 questions in 5 days and earn 100 Reward Points!"
                className="sf-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">
                  Target Questions
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={chTarget}
                  onChange={(e) =>
                    setChTarget(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                  }
                  className="sf-input tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">
                  Reward Points
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={chPoints}
                  onChange={(e) =>
                    setChPoints(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                  }
                  className="sf-input tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  required
                  value={chStart}
                  onChange={(e) => setChStart(e.target.value)}
                  className="sf-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">
                  Deadline Date
                </label>
                <input
                  type="date"
                  required
                  min={chStart}
                  value={chEnd}
                  onChange={(e) => setChEnd(e.target.value)}
                  className="sf-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Description (optional)
              </label>
              <textarea
                rows={3}
                value={chDesc}
                onChange={(e) => setChDesc(e.target.value)}
                placeholder="Any extra rules or topics..."
                className="sf-input resize-y"
              />
            </div>

            <Button type="submit" loading={chSaving} className="w-full">
              {editingChId ? "Update Challenge" : "Launch & Notify Friends"}
            </Button>
          </form>

          <div className="lg:col-span-3 space-y-4">
            {challenges.length === 0 ? (
              <div className="sf-card p-6 text-center text-xs text-text-muted">
                No challenges created yet.
              </div>
            ) : (
              challenges.map((ch) => (
                <div key={ch.id} className="sf-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-text">{ch.title}</h3>
                        <Pill variant="warning">+{ch.reward_points} pts</Pill>
                        <Pill
                          variant={ch.end_date >= todayStr ? "success" : "default"}
                        >
                          {ch.end_date >= todayStr ? "Active" : "Ended"}
                        </Pill>
                      </div>
                      <p className="mt-1 text-xs text-text-muted">
                        Target: {ch.target_questions} questions •{" "}
                        {formatPrettyDate(ch.start_date)} –{" "}
                        {formatPrettyDate(ch.end_date)} • {ch.completed_count}{" "}
                        completed
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditChallenge(ch)}
                        className="rounded-lg p-1.5 text-text-secondary hover:bg-surface-hover cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteChallenge(ch.id)}
                        className="rounded-lg p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {ch.participants && ch.participants.length > 0 && (
                    <div className="border-t border-border-subtle pt-2.5 space-y-1.5">
                      <p className="text-[11px] font-semibold text-text-secondary">
                        Participant Status
                      </p>
                      <div className="grid sm:grid-cols-2 gap-1.5">
                        {ch.participants.map((p) => (
                          <div
                            key={p.user_id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-surface-muted px-2.5 py-1.5 text-xs"
                          >
                            <span className="truncate font-medium text-text">
                              {p.profile.full_name}
                            </span>
                            <span
                              className={cn(
                                "tabular-nums font-semibold shrink-0",
                                p.is_completed ? "text-success" : "text-text-secondary"
                              )}
                            >
                              {p.questions_completed}/{ch.target_questions}
                              {p.is_completed ? " ✓" : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MODERATION */}
      {tab === "moderation" && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="sf-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border">
              <h2 className="text-sm font-bold text-text">
                Recent Posts ({posts.length})
              </h2>
            </div>
            <div className="divide-y divide-border-subtle max-h-[600px] overflow-y-auto">
              {posts.length === 0 ? (
                <p className="p-6 text-center text-xs text-text-muted">No posts.</p>
              ) : (
                posts.map((post) => (
                  <div
                    key={post.id}
                    className="p-4 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-bold text-text">
                        {post.author.full_name}{" "}
                        <span className="text-text-muted font-normal">
                          @{post.author.username} • {formatRelativeTime(post.created_at)}
                        </span>
                      </p>
                      <p className="text-xs text-text-secondary line-clamp-2">
                        {post.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePost(post.id)}
                      className="rounded-lg p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger shrink-0 cursor-pointer"
                      title="Delete post"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="sf-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border">
              <h2 className="text-sm font-bold text-text">
                Shared PDFs ({pdfs.length})
              </h2>
            </div>
            <div className="divide-y divide-border-subtle max-h-[600px] overflow-y-auto">
              {pdfs.length === 0 ? (
                <p className="p-6 text-center text-xs text-text-muted">No PDFs.</p>
              ) : (
                pdfs.map((pdf) => (
                  <div
                    key={pdf.id}
                    className="p-4 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <FileText className="h-4 w-4 text-rose-500 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-text truncate">
                          {pdf.title}
                        </p>
                        <p className="text-[11px] text-text-muted">
                          by {pdf.author.full_name} • {formatBytes(pdf.file_size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePdf(pdf.id)}
                      className="rounded-lg p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger shrink-0 cursor-pointer"
                      title="Delete PDF"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
