import type { Metadata } from "next";
import { YearShow } from "@/components/show/year-show";
import { authSettings } from "@/lib/auth/clang-auth";
import { pageYear } from "@/lib/photos/year-page";

export const metadata: Metadata = { title: "The show · Year in Review" };
export const dynamic = "force-dynamic"; // Reads its settings when it runs, not when it's built.

export default async function ShowPage({ params }: { params: Promise<{ year: string }> }) {
  return <YearShow authBaseUrl={authSettings().authBaseUrl} year={await pageYear(params)} />;
}
