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
import { parseTagList, safeUrl } from "@/lib/utils";
import type { BadgeKey } from "@/config/site";
import type { ActionResult, Potd } from "@/types/database";

const potdSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2, "Title is required.").max(160),
  description: z.string().trim().max(3000).default(""),
  problem_url: z.string().trim().min(1, "External problem URL is required."),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  topic_tags: z.string().default(""),
  potd_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date."),
});

export async function markPotdSolvedAction(
  potdId: string,
  clientDate?: string
): Promise<
  ActionResult<{
    alreadySolved: boolean;
    prefillText: string;
    potdTitle: string;
    newlyCompletedChallenges: Array<{ title: string; points: number }>;
    newlyAwardedBadges: BadgeKey[];
  }>
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  await ensureUserProfile(user);
  const admin = createAdminClient();

  const { data: potd } = await admin
    .from("potds")
    .select("*")
    .eq("id", potdId)
    .maybeSingle();

  if (!potd) return { success: false, error: "POTD not found." };

  const solvedDate = isValidDateString(clientDate) ? clientDate : formatLocalDate();
  const prefillText = `Solved today's POTD: ${potd.title} #POTD #${potd.difficulty} 🚀`;

  const { error: insertErr } = await admin.from("potd_solves").insert({
    potd_id: potd.id,
    user_id: user.id,
    solved_date: solvedDate,
  });

  if (insertErr) {
    // Unique constraint violation -> already solved
    if (insertErr.code === "23505") {
      return {
        success: true,
        data: {
          alreadySolved: true,
          prefillText,
          potdTitle: potd.title,
          newlyCompletedChallenges: [],
          newlyAwardedBadges: [],
        },
        message: "Already marked as solved! You can still share your approach.",
      };
    }
    return { success: false, error: insertErr.message };
  }

  // Record +1 question in question_logs linked to this POTD
  await admin.from("question_logs").insert({
    user_id: user.id,
    count: 1,
    source: "potd",
    source_id: potd.id,
    problem_title: potd.title,
    problem_url: potd.problem_url,
    logged_date: solvedDate,
  });

  const { newlyCompletedChallenges, newlyAwardedBadges } =
    await syncAfterQuestionActivity({
      userId: user.id,
      activityDate: solvedDate,
      activityDelta: 1,
      todayStr: solvedDate,
    });

  revalidatePath("/");
  revalidatePath("/potd");
  revalidatePath("/challenges");
  revalidatePath("/leaderboard");
  revalidatePath("/admin");
  revalidatePath("/profile", "layout");

  return {
    success: true,
    data: {
      alreadySolved: false,
      prefillText,
      potdTitle: potd.title,
      newlyCompletedChallenges,
      newlyAwardedBadges,
    },
    message: "POTD marked as solved! +1 question logged.",
  };
}

export async function upsertPotdAction(input: {
  id?: string;
  title: string;
  description: string;
  problem_url: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topic_tags: string;
  potd_date: string;
}): Promise<ActionResult<{ potd: Potd }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const profile = await ensureUserProfile(user);
  if (profile?.role !== "admin") {
    return { success: false, error: "Admin access required." };
  }

  const parsed = potdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid POTD data.",
    };
  }

  const validUrl = safeUrl(parsed.data.problem_url);
  if (!validUrl) {
    return { success: false, error: "Please enter a valid http/https problem URL." };
  }

  const tags = parseTagList(parsed.data.topic_tags);
  const admin = createAdminClient();

  if (parsed.data.id) {
    const { data: updated, error } = await admin
      .from("potds")
      .update({
        title: parsed.data.title,
        description: parsed.data.description,
        problem_url: validUrl,
        difficulty: parsed.data.difficulty,
        topic_tags: tags,
        potd_date: parsed.data.potd_date,
      })
      .eq("id", parsed.data.id)
      .select("*")
      .single();

    if (error) return { success: false, error: error.message };

    revalidatePath("/");
    revalidatePath("/potd");
    revalidatePath("/admin");
    return {
      success: true,
      data: { potd: updated as Potd },
      message: "POTD updated successfully.",
    };
  }

  // Create or replace for the same date cleanly via upsert on potd_date
  const { data: created, error } = await admin
    .from("potds")
    .upsert(
      {
        title: parsed.data.title,
        description: parsed.data.description,
        problem_url: validUrl,
        difficulty: parsed.data.difficulty,
        topic_tags: tags,
        potd_date: parsed.data.potd_date,
        created_by: user.id,
      },
      { onConflict: "potd_date" }
    )
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };

  await broadcastNotificationToOthers({
    actorId: user.id,
    type: "potd",
    title: `New POTD (${parsed.data.difficulty})`,
    message: `${parsed.data.title} — Solve it today to keep your streak alive!`,
    link: "/potd",
  });

  revalidatePath("/");
  revalidatePath("/potd");
  revalidatePath("/admin");

  return {
    success: true,
    data: { potd: created as Potd },
    message: "POTD published and members notified!",
  };
}

export async function deletePotdAction(potdId: string): Promise<ActionResult> {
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
  const { error } = await admin.from("potds").delete().eq("id", potdId);
  if (error) return { success: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/potd");
  revalidatePath("/admin");
  return { success: true, message: "POTD deleted." };
}
