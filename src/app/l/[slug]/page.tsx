import { notFound } from "next/navigation";
import { LeagueSite } from "@/components/league-site";
import { getPublicLeagueSite } from "@/lib/public-league";

export const dynamic = "force-dynamic";

export default async function LeagueSitePage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const site = await getPublicLeagueSite(slug);

  if (!site) {
    notFound();
  }

  return <LeagueSite site={site} />;
}
