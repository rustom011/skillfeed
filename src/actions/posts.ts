"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ensureUserProfile,
  evaluateAndAwardBadges,
  recalculateTotalQuestions,
  recalculateUserStreaks,
  syncAfterQuestionActivity,
  syncPersonalGoalProgress,
} from "@/lib/gamification";
import { extractHashtags } from "@/lib/utils";
import { formatLocalDate, isValidDateString } from "@/lib/dates";
import { siteConfig, type BadgeKey } from "@/config/site";
import type { ActionResult, PostWithAuthor } from "@/types/database";
import { hydratePosts } from "@/lib/queries";

const createPostSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Write something about your progress before posting.")
    .max(4000, "Post is too long (max 4000 characters)."),
  image_url: z.string().url().nullable().optional(),
  image_path: z.string().max(400).nullable().optional(),
  code_snippet: z.string().max(15000).nullable().optional(),
  code_language: z.string().max(30).nullable().optional(),
  questions_count: z.number().int().min(0).max(500).default(0),
  potd_id: z.string().uuid().nullable().optional(),
  client_date: z.string().optional(),
});

export async function createPostAction(input: {
  content: string;
  image_url?: string | null;
  image_path?: string | null;
  code_snippet?: string | null;
  code_language?: string | null;
  questions_count?: number;
  potd_id?: string | null;
  client_date?: string;
}): Promise<
  ActionResult<{
    post: PostWithAuthor;
    newlyCompletedChallenges: Array<{ title: string; points: number }>;
    newlyAwardedBadges: BadgeKey[];
  }>
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const parsed = createPostSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid post data.",
    };
  }

  await ensureUserProfile(user);
  const admin = createAdminClient();
  const activityDate = isValidDateString(parsed.data.client_date)
    ? parsed.data.client_date
    : formatLocalDate();

  const hashtags = extractHashtags(parsed.data.content);
  const cleanCode = parsed.data.code_snippet?.trim() || null;

  const { data: inserted, error } = await admin
    .from("posts")
    .insert({
      user_id: user.id,
      content: parsed.data.content,
      image_url: parsed.data.image_url ?? null,
      image_path: parsed.data.image_path ?? null,
      code_snippet: cleanCode,
      code_language: cleanCode ? parsed.data.code_language || "python" : null,
      hashtags,
      questions_count: parsed.data.questions_count,
      potd_id: parsed.data.potd_id ?? null,
      activity_date: activityDate,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return { success: false, error: error?.message ?? "Failed to publish post." };
  }

  // If the post logs additional solved questions, create a question_logs row.
  // Note: When linked to a POTD solve, that +1 was already logged on "Mark as Solved",
  // so only log extra questions entered by the user (default 0 on POTD posts).
  if (parsed.data.questions_count > 0) {
    await admin.from("question_logs").insert({
      user_id: user.id,
      count: parsed.data.questions_count,
      source: "post",
      source_id: inserted.id,
      problem_title:
        parsed.data.questions_count === 1
          ? "Logged via daily post"
          : `${parsed.data.questions_count} questions via daily post`,
      logged_date: activityDate,
    });
  }

  // Activity count delta: +1 for the post itself + any extra questions logged
  const activityDelta = 1 + parsed.data.questions_count;

  const { newlyCompletedChallenges, newlyAwardedBadges } =
    await syncAfterQuestionActivity({
      userId: user.id,
      activityDate,
      activityDelta,
      todayStr: activityDate,
    });

  const [hydratedPost] = await hydratePosts(
    [inserted as Record<string, unknown>],
    user.id
  );

  revalidatePath("/");
  revalidatePath("/challenges");
  revalidatePath("/leaderboard");
  revalidatePath("/admin");
  revalidatePath("/profile", "layout");

  return {
    success: true,
    data: {
      post: hydratedPost,
      newlyCompletedChallenges,
      newlyAwardedBadges,
    },
    message: "Progress update published!",
  };
}

export async function deletePostAction(
  postId: string,
  clientDate?: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const profile = await ensureUserProfile(user);
  const admin = createAdminClient();

  const { data: post } = await admin
    .from("posts")
    .select("*")
    .eq("id", postId)
    .maybeSingle();

  if (!post) return { success: false, error: "Post not found." };

  if (post.user_id !== user.id && profile?.role !== "admin") {
    return { success: false, error: "You do not have permission to delete this post." };
  }

  // Clean up attached image in storage
  if (post.image_path) {
    await admin.storage
      .from(siteConfig.storage.postImagesBucket)
      .remove([post.image_path]);
  }

  // Remove question logs sourced from this post
  if (post.questions_count > 0) {
    await admin
      .from("question_logs")
      .delete()
      .eq("source", "post")
      .eq("source_id", post.id);
  }

  const { error } = await admin.from("posts").delete().eq("id", post.id);
  if (error) {
    return { success: false, error: error.message };
  }

  // Decrement daily activity for that post date & resync derived stats
  const effectiveToday = isValidDateString(clientDate) ? clientDate : formatLocalDate();
  await admin.rpc("increment_daily_activity", {
    p_user_id: post.user_id,
    p_activity_date: post.activity_date,
    p_delta: -(1 + (post.questions_count || 0)),
  });
  await recalculateUserStreaks(post.user_id, effectiveToday);
  await recalculateTotalQuestions(post.user_id);
  await syncPersonalGoalProgress(post.user_id, effectiveToday);
  await evaluateAndAwardBadges(post.user_id);

  revalidatePath("/");
  revalidatePath("/saved");
  revalidatePath("/challenges");
  revalidatePath("/leaderboard");
  revalidatePath("/admin");
  revalidatePath("/profile", "layout");

  return { success: true, message: "Post deleted." };
}
