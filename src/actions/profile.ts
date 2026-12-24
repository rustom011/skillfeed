"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeUrl } from "@/lib/utils";
import type { ActionResult, Profile } from "@/types/database";

const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2, "Display name must be at least 2 characters.").max(60),
  bio: z.string().trim().max(300).default(""),
  avatar_url: z.string().nullable().optional(),
  github_url: z.string().trim().max(300).default(""),
  leetcode_url: z.string().trim().max(300).default(""),
  linkedin_url: z.string().trim().max(300).default(""),
});

export async function updateProfileAction(input: {
  full_name: string;
  bio: string;
  avatar_url?: string | null;
  github_url: string;
  leetcode_url: string;
  linkedin_url: string;
}): Promise<ActionResult<{ profile: Profile }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid profile values.",
    };
  }

  const github = parsed.data.github_url ? safeUrl(parsed.data.github_url) : "";
  const leetcode = parsed.data.leetcode_url ? safeUrl(parsed.data.leetcode_url) : "";
  const linkedin = parsed.data.linkedin_url ? safeUrl(parsed.data.linkedin_url) : "";

  if (parsed.data.github_url && !github) {
    return { success: false, error: "Please enter a valid GitHub URL." };
  }
  if (parsed.data.leetcode_url && !leetcode) {
    return { success: false, error: "Please enter a valid LeetCode URL." };
  }
  if (parsed.data.linkedin_url && !linkedin) {
    return { success: false, error: "Please enter a valid LinkedIn URL." };
  }

  const admin = createAdminClient();
  const updates: Record<string, unknown> = {
    full_name: parsed.data.full_name,
    bio: parsed.data.bio,
    github_url: github || "",
    leetcode_url: leetcode || "",
    linkedin_url: linkedin || "",
  };
  if (parsed.data.avatar_url !== undefined) {
    updates.avatar_url = parsed.data.avatar_url;
  }

  const { data: updated, error } = await admin
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select("*")
    .single();

  if (error || !updated) {
    return { success: false, error: error?.message ?? "Failed to update profile." };
  }

  revalidatePath("/", "layout");
  revalidatePath(`/profile/${updated.username}`);
  revalidatePath("/leaderboard");

  return {
    success: true,
    data: { profile: updated as Profile },
    message: "Profile updated!",
  };
}
