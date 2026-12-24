"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfileDetailed } from "@/lib/gamification";
import { sanitizeUsername } from "@/lib/utils";
import type { ActionResult } from "@/types/database";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});

const signupSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(60, "Full name is too long."),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(24, "Username must be 24 characters or fewer."),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export async function loginAction(formData: {
  email: string;
  password: string;
  next?: string;
}): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid credentials.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return {
      success: false,
      error: error?.message ?? "Invalid email or password.",
    };
  }

  // Ensure profile exists and auto-promote if email matches ADMIN_EMAIL
  await ensureUserProfileDetailed(data.user);

  const safeNext =
    formData.next && formData.next.startsWith("/") && !formData.next.startsWith("//")
      ? formData.next
      : "/";

  revalidatePath("/", "layout");
  return { success: true, data: { redirectTo: safeNext } };
}

export async function signupAction(formData: {
  fullName: string;
  username: string;
  email: string;
  password: string;
}): Promise<ActionResult<{ needsEmailConfirmation: boolean }>> {
  const parsed = signupSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid signup details.",
    };
  }

  const cleanUsername = sanitizeUsername(parsed.data.username);
  if (cleanUsername.length < 3) {
    return {
      success: false,
      error: "Username must contain at least 3 letters, numbers, or underscores.",
    };
  }

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: siteUrl ? `${siteUrl}/auth/callback` : undefined,
      data: {
        full_name: parsed.data.fullName,
        username: cleanUsername,
      },
    },
  });

  if (error) {
    return { success: false, error: error.message };
  }

  if (!data.user) {
    return { success: false, error: "Could not create account. Please try again." };
  }

  if (data.session) {
    await ensureUserProfileDetailed(data.user);
    revalidatePath("/", "layout");
    return {
      success: true,
      data: { needsEmailConfirmation: false },
      message: "Welcome to SkillFeed!",
    };
  }

  // Account created, email confirmation is enabled in Supabase Auth.
  // Also pre-create/promote profile if user record already exists.
  await ensureUserProfileDetailed(data.user);

  return {
    success: true,
    data: { needsEmailConfirmation: true },
    message: "Account created! Please check your email to confirm your address.",
  };
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
