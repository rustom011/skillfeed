"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  broadcastNotificationToOthers,
  ensureUserProfile,
  evaluateAndAwardBadges,
} from "@/lib/gamification";
import { parseTagList } from "@/lib/utils";
import { siteConfig, type BadgeKey } from "@/config/site";
import type { ActionResult, PdfWithAuthor } from "@/types/database";
import { hydratePdfs } from "@/lib/queries";

const pdfSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(160),
  description: z.string().trim().max(1000).default(""),
  file_url: z.string().url("Invalid file URL."),
  file_path: z.string().min(1).max(400),
  file_size: z
    .number()
    .int()
    .min(1)
    .max(siteConfig.storage.pdfMaxBytes, `PDF must be ${siteConfig.storage.pdfMaxMB}MB or smaller.`),
  tags: z.string().default(""),
});

export async function createPdfRecordAction(input: {
  title: string;
  description: string;
  file_url: string;
  file_path: string;
  file_size: number;
  tags: string;
}): Promise<ActionResult<{ pdf: PdfWithAuthor; newlyAwardedBadges: BadgeKey[] }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const parsed = pdfSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid PDF metadata.",
    };
  }

  // Ensure users can only reference storage paths inside their own folder
  if (!parsed.data.file_path.startsWith(`${user.id}/`)) {
    return { success: false, error: "Invalid storage file path." };
  }

  const actor = await ensureUserProfile(user);
  const admin = createAdminClient();
  const tags = parseTagList(parsed.data.tags);

  const { data: created, error } = await admin
    .from("pdfs")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      file_url: parsed.data.file_url,
      file_path: parsed.data.file_path,
      file_size: parsed.data.file_size,
      tags,
    })
    .select("*")
    .single();

  if (error || !created) {
    return { success: false, error: error?.message ?? "Failed to save PDF record." };
  }

  const newlyAwardedBadges = await evaluateAndAwardBadges(user.id);

  await broadcastNotificationToOthers({
    actorId: user.id,
    type: "pdf",
    title: `${actor?.full_name ?? "A friend"} shared a new PDF`,
    message: parsed.data.title,
    link: "/pdfs",
  });

  const [hydrated] = await hydratePdfs(
    [created as Record<string, unknown>],
    user.id
  );

  revalidatePath("/");
  revalidatePath("/pdfs");
  revalidatePath("/admin");
  revalidatePath("/profile", "layout");

  return {
    success: true,
    data: { pdf: hydrated, newlyAwardedBadges },
    message: "PDF shared with the group!",
  };
}

export async function deletePdfAction(pdfId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const profile = await ensureUserProfile(user);
  const admin = createAdminClient();

  const { data: pdf } = await admin
    .from("pdfs")
    .select("*")
    .eq("id", pdfId)
    .maybeSingle();

  if (!pdf) return { success: false, error: "PDF not found." };

  if (pdf.user_id !== user.id && profile?.role !== "admin") {
    return { success: false, error: "You do not have permission to delete this PDF." };
  }

  if (pdf.file_path) {
    await admin.storage
      .from(siteConfig.storage.sharedPdfsBucket)
      .remove([pdf.file_path]);
  }

  const { error } = await admin.from("pdfs").delete().eq("id", pdf.id);
  if (error) return { success: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/pdfs");
  revalidatePath("/saved");
  revalidatePath("/admin");
  revalidatePath("/profile", "layout");

  return { success: true, message: "PDF deleted." };
}
