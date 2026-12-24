"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  broadcastNotificationToOthers,
  ensureUserProfile,
  syncAfterQuestionActivity,
} from "@/lib/gamification";
import { formatLocalDate, isValidDateString } from "@/lib/dates";
import { safeUrl } from "@/lib/utils";
import type { BadgeKey } from "@/config/site";
import type { ActionResult, Challenge } from "@/types/database";

const quickLogSchema = z.object({
  count: z.number().int().min(1, "Log at least 1 question.").max(100),
  problem_title: z.string().trim().max(180).optional(),
  problem_url: z.string().trim().max(500).optional(),
  client_date: z.string().optional(),
});

const challengeSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(3, "Title is required.").max(140),
  description: z.string().trim().max(2000).default(""),
  reward_note: z.string().trim().max(400).default(""),
  target_questions: z.number().int().min(1).max(10000),
  reward_points: z.number().int().min(1).max(100000),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function logSolvedQuestionsAction(input: {
  count: number;
  problem_title?: string;
  problem_url?: string;
  client_date?: string;
}): Promise<
  ActionResult<{
    newlyCompletedChallenges: Array<{ title: string; points: number }>;
    newlyAwardedBadges: BadgeKey[];
  }>
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const parsed = quickLogSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid question log.",
    };
  }

  let validatedUrl = "";
  if (parsed.data.problem_url?.trim()) {
    const cleaned = safeUrl(parsed.data.problem_url);
    if (!cleaned) {
      return { success: false, error: "Please provide a valid problem link." };
    }
    validatedUrl = cleaned;
  }

  await ensureUserProfile(user);
  const admin = createAdminClient();
  const loggedDate = isValidDateString(parsed.data.client_date)
    ? parsed.data.client_date
    : formatLocalDate();

  const { error } = await admin.from("question_logs").insert({
    user_id: user.id,
    count: parsed.data.count,
    source: "manual",
    problem_title:
      parsed.data.problem_title?.trim() ||
      (parsed.data.count === 1
        ? "Solved coding problem"
        : `${parsed.data.count} solved problems`),
    problem_url: validatedUrl,
    logged_date: loggedDate,
  });

  if (error) return { success: false, error: error.message };

  const { newlyCompletedChallenges, newlyAwardedBadges } =
    await syncAfterQuestionActivity({
      userId: user.id,
      activityDate: loggedDate,
      activityDelta: parsed.data.count,
      todayStr: loggedDate,
    });

  revalidatePath("/");
  revalidatePath("/challenges");
  revalidatePath("/leaderboard");
  revalidatePath("/admin");
  revalidatePath("/profile", "layout");

  return {
    success: true,
    data: { newlyCompletedChallenges, newlyAwardedBadges },
    message: `Logged ${parsed.data.count} solved question${parsed.data.count > 1 ? "s" : ""}!`,
  };
}

export async function upsertChallengeAction(input: {
  id?: string;
  title: string;
  description?: string;
  reward_note?: string;
  target_questions: number;
  reward_points: number;
  start_date: string;
  end_date: string;
}): Promise<ActionResult<{ challenge: Challenge }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const profile = await ensureUserProfile(user);
  if (profile?.role !== "admin") {
    return { success: false, error: "Admin access required." };
  }

  const parsed = challengeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid challenge details.",
    };
  }

  if (parsed.data.end_date < parsed.data.start_date) {
    return {
      success: false,
      error: "Deadline date must be on or after the start date.",
    };
  }

  const admin = createAdminClient();

  if (parsed.data.id) {
    const { data: updated, error } = await admin
      .from("challenges")
      .update({
        title: parsed.data.title,
        description: parsed.data.description,
        reward_note: parsed.data.reward_note,
        target_questions: parsed.data.target_questions,
        reward_points: parsed.data.reward_points,
        start_date: parsed.data.start_date,
        end_date: parsed.data.end_date,
      })
      .eq("id", parsed.data.id)
      .select("*")
      .single();

    if (error) return { success: false, error: error.message };

    revalidatePath("/");
    revalidatePath("/challenges");
    revalidatePath("/admin");
    return {
      success: true,
      data: { challenge: updated as Challenge },
      message: "Challenge updated!",
    };
  }

  const { data: created, error } = await admin
    .from("challenges")
    .insert({
      title: parsed.data.title,
      description: parsed.data.description,
      reward_note: parsed.data.reward_note,
      target_questions: parsed.data.target_questions,
      reward_points: parsed.data.reward_points,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      created_by: user.id,
    })
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };

  await broadcastNotificationToOthers({
    actorId: user.id,
    type: "challenge",
    title: `New Challenge: +${parsed.data.reward_points} pts`,
    message: `${parsed.data.title} — Solve ${parsed.data.target_questions} questions before ${parsed.data.end_date}.`,
    link: "/challenges",
  });

  revalidatePath("/");
  revalidatePath("/challenges");
  revalidatePath("/admin");

  return {
    success: true,
    data: { challenge: created as Challenge },
    message: "Challenge created and members notified!",
  };
}

export async function deleteChallengeAction(challengeId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const profile = await ensureUserProfile(user);
  if (profile?.role !== "admin") {
    return { success: false, error: "Admin access required." };
  }

  const admin = createAdminClient();
  const { error } = await admin.from("challenges").delete().eq("id", challengeId);
  if (error) return { success: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/challenges");
  revalidatePath("/admin");
  return { success: true, message: "Challenge deleted." };
}
