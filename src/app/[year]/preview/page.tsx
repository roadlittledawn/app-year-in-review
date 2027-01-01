import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { YearShow } from "@/components/show/year-show";
import { authSettings } from "@/lib/auth/clang-auth";
import { sources } from "@/lib/photos/handler";
import { pageYear } from "@/lib/photos/year-page";

export const metadata: Metadata = { title: "Preview · Year in Review" };
export const dynamic = "force-dynamic"; // Reads its settings when it runs, not when it's built.

export default async function PreviewPage({ params }: { params: Promise<{ year: string }> }) {
  const year = await pageYear(params);
  // Once the show has started there's nothing left to preview, and the page would say otherwise.
  if ((await sources.reviews.get(year)).revealedAt !== null) redirect(`/${year}`);
  return <YearShow authBaseUrl={authSettings().authBaseUrl} year={year} preview />;
}
