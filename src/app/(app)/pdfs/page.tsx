import { requirePageContext, getPdfsData } from "@/lib/queries";
import { PdfsClient } from "@/components/pdfs/pdfs-client";

export const dynamic = "force-dynamic";

export default async function PdfsPage() {
  const ctx = await requirePageContext();
  if (!ctx) return null;

  const pdfs = await getPdfsData(ctx.user.id);

  return <PdfsClient profile={ctx.profile} initialPdfs={pdfs} />;
}
