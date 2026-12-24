"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncPersonalGoalProgress } from "@/lib/gamification";
import { formatLocalDate, getGoalDateWindow, isValidDateString } from "@/lib/dates";
import type { ActionResult, GoalPeriodType, PersonalGoal } from "@/types/database";

const goalSchema = z.object({
  title: z.string().trim().min(2, "Enter a short goal title.").max(100),
  period_type: z.enum(["daily", "weekly", "monthly", "custom"]),
  target_count: z.number().int().min(1, "Target must be at least 1.").max(10000),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  client_date: z.string().optional(),
});

export async function upsertPersonalGoalAction(input: {
  title: string;
  period_type: GoalPeriodType;
  target_count: number;
  start_date?: string;
  end_date?: string;
  client_date?: string;
}): Promise<ActionResult<{ goal: PersonalGoal }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid goal settings.",
    };
  }

  const todayStr = isValidDateString(parsed.data.client_date)
    ? parsed.data.client_date
    : formatLocalDate();

  const window = getGoalDateWindow(
    parsed.data.period_type,
    todayStr,
    parsed.data.start_date,
    parsed.data.end_date
  );

  const admin = createAdminClient();
  const { data: saved, error } = await admin
    .from("personal_goals")
    .upsert(
      {
        user_id: user.id,
        title: parsed.data.title,
        period_type: parsed.data.period_type,
        target_count: parsed.data.target_count,
        start_date: window.start_date,
        end_date: window.end_date,
        current_count: 0,
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();

  if (error || !saved) {
    return { success: false, error: error?.message ?? "Could not save personal goal." };
  }

  const liveCount = await syncPersonalGoalProgress(user.id, todayStr);

  revalidatePath("/");
  revalidatePath("/challenges");
  revalidatePath("/profile", "layout");

  return {
    success: true,
    data: { goal: { ...(saved as PersonalGoal), current_count: liveCount } },
    message: "Personal goal saved!",
  };
}

export async function deletePersonalGoalAction(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const admin = createAdminClient();
  await admin.from("personal_goals").delete().eq("user_id", user.id);

  revalidatePath("/");
  revalidatePath("/challenges");
  revalidatePath("/profile", "layout");
  return { success: true, message: "Personal goal removed." };
}
