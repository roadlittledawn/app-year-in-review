import type { Metadata } from "next";
import { authSettings } from "@/lib/auth/clang-auth";
import { pageYear } from "@/lib/photos/year-page";
import { SharedShow } from "./shared-show";

export const metadata: Metadata = { title: "The show · Year in Review" };
export const dynamic = "force-dynamic"; // Reads its settings when it runs, not when it's built.

export default async function ShowPage({ params }: { params: Promise<{ year: string }> }) {
  return <SharedShow authBaseUrl={authSettings().authBaseUrl} year={await pageYear(params)} />;
}
