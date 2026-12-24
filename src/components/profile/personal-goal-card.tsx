"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Target, Pencil, Trash2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/providers/toast-provider";
import {
  deletePersonalGoalAction,
  upsertPersonalGoalAction,
} from "@/actions/goals";
import { formatLocalDate, formatPrettyDate } from "@/lib/dates";
import type { GoalPeriodType, PersonalGoal } from "@/types/database";

export function PersonalGoalCard({
  initialGoal,
}: {
  initialGoal: PersonalGoal | null;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [goal, setGoal] = useState<PersonalGoal | null>(initialGoal);
  const [editing, setEditing] = useState(!initialGoal);
  const [title, setTitle] = useState(initialGoal?.title ?? "Daily DSA target");
  const [periodType, setPeriodType] = useState<GoalPeriodType>(
    initialGoal?.period_type ?? "daily"
  );
  const [targetCount, setTargetCount] = useState<number>(
    initialGoal?.target_count ?? 3
  );
  const [startDate, setStartDate] = useState(
    initialGoal?.start_date ?? formatLocalDate()
  );
  const [endDate, setEndDate] = useState(
    initialGoal?.end_date ?? formatLocalDate()
  );
  const [saving, setSaving] = useState(false);

  const pct = goal
    ? Math.min(
        100,
        Math.round((goal.current_count / Math.max(1, goal.target_count)) * 100)
      )
    : 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await upsertPersonalGoalAction({
        title,
        period_type: periodType,
        target_count: targetCount,
        start_date: periodType === "custom" ? startDate : undefined,
        end_date: periodType === "custom" ? endDate : undefined,
        client_date: formatLocalDate(),
      });
      if (!res.success || !res.data) {
        toast({
          title: "Could not save goal",
          description: res.error,
          variant: "error",
        });
        return;
      }
      setGoal(res.data.goal);
      setEditing(false);
      toast({ title: "Personal goal saved!", variant: "success" });
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Remove your personal goal?")) return;
    await deletePersonalGoalAction();
    setGoal(null);
    setEditing(true);
    toast({ title: "Personal goal removed", variant: "info" });
    router.refresh();
  };

  return (
    <div id="personal-goal" className="sf-card p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-text">My Personal Goal</h3>
            <p className="text-xs text-text-muted">
              Track your own daily, weekly, or custom coding target.
            </p>
          </div>
        </div>
        {goal && !editing && (
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setEditing(true)}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleDelete}
              className="text-danger hover:bg-danger-soft hover:text-danger"
              aria-label="Delete personal goal"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="space-y-3 pt-1">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Goal Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Daily DSA target"
                className="sf-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Target Questions
              </label>
              <input
                type="number"
                required
                min={1}
                max={10000}
                value={targetCount}
                onChange={(e) =>
                  setTargetCount(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                }
                className="sf-input tabular-nums"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Frequency
              </label>
              <select
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value as GoalPeriodType)}
                className="sf-input"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly (Mon–Sun)</option>
                <option value="monthly">Monthly</option>
                <option value="custom">Custom Dates</option>
              </select>
            </div>
            {periodType === "custom" && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-text-secondary mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="sf-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-secondary mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="sf-input"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            {goal && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
            )}
            <Button type="submit" size="sm" loading={saving}>
              Save Goal
            </Button>
          </div>
        </form>
      ) : goal ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-text flex items-center gap-1.5">
              {goal.title}
              {pct >= 100 && (
                <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
              )}
            </p>
            <span className="text-xs font-bold text-primary tabular-nums">
              {goal.current_count} / {goal.target_count} solved ({pct}%)
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-surface-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                pct >= 100 ? "bg-success" : "bg-primary"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-[11px] text-text-muted">
            Period: <span className="capitalize font-medium">{goal.period_type}</span>{" "}
            ({formatPrettyDate(goal.start_date)}
            {goal.start_date !== goal.end_date
              ? ` – ${formatPrettyDate(goal.end_date)}`
              : ""}
            )
          </p>
        </div>
      ) : null}
    </div>
  );
}
