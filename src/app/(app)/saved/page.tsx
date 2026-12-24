import { requirePageContext, getSavedData } from "@/lib/queries";
import { SavedClient } from "@/components/saved/saved-client";

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const ctx = await requirePageContext();
  if (!ctx) return null;

  const { savedPosts, savedPdfs } = await getSavedData(ctx.user.id);

  return (
    <SavedClient
      profile={ctx.profile}
      initialPosts={savedPosts}
      initialPdfs={savedPdfs}
    />
  );
}
