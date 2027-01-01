import { notFound } from "next/navigation";
import { getFamilyShow } from "@/lib/photos/family";
import { sources } from "@/lib/photos/handler";
import { FamilyShow } from "./family-show";

export const dynamic = "force-dynamic"; // Turning a link off has to work right away.

/** Public: the secret in the address is the only thing that opens it. */
export default async function FamilyPage({ params }: { params: Promise<{ token: string }> }) {
  const show = await getFamilyShow(sources, (await params).token);
  if (!show) notFound();
  return <FamilyShow show={show} />;
}
