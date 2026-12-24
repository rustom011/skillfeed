import { requirePageContext, getPotdPageData } from "@/lib/queries";
import { PotdClient } from "@/components/potd/potd-client";

export const dynamic = "force-dynamic";

export default async function PotdPage() {
  const ctx = await requirePageContext();
  if (!ctx) return null;

  const { todayPotd, archive } = await getPotdPageData(ctx.user.id);

  return (
    <PotdClient
      profile={ctx.profile}
      initialTodayPotd={todayPotd}
      initialArchive={archive}
    />
  );
}
