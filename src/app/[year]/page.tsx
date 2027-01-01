import type { Metadata } from "next";
import { MyPhotos } from "@/components/photos/my-photos";
import { authSettings } from "@/lib/auth/clang-auth";
import { getAuthState } from "@/lib/auth/current-user";
import { pageYear } from "@/lib/photos/year-page";

type Props = { params: Promise<{ year: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { year } = await params;
  return { title: /^\d{4}$/.test(year) ? `${year} in Review` : "Year in Review" };
}

export default async function YearPage({ params }: Props) {
  const auth = await getAuthState();
  if (auth.status !== "ok") return null; // The proxy has already turned these visitors away.

  const year = await pageYear(params);
  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{year} in Review</h1>
      <p className="mt-2 mb-8 text-muted">Hi {auth.identity.name}. Your photos stay hidden from the other person until the show starts.</p>
      <MyPhotos key={year} authBaseUrl={authSettings().authBaseUrl} year={year} />
    </main>
  );
}
