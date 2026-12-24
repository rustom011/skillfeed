import { requirePageContext, getSearchData } from "@/lib/queries";
import { SearchClient } from "@/components/search/search-client";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const ctx = await requirePageContext();
  if (!ctx) return null;

  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const data = await getSearchData(q, ctx.user.id);

  return (
    <SearchClient
      viewer={ctx.profile}
      initialQuery={q}
      posts={data.posts}
      members={data.members}
      pdfs={data.pdfs}
      initialFollowingIds={data.followingIds}
    />
  );
}
