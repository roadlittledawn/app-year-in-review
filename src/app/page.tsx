import { MyPhotos } from "@/components/photos/my-photos";
import { authSettings } from "@/lib/auth/clang-auth";
import { getAuthState } from "@/lib/auth/current-user";
import { reviewYear } from "@/lib/env";

export default async function Home() {
  const auth = await getAuthState();
  if (auth.status !== "ok") return null; // The proxy has already turned these visitors away.

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{reviewYear()} in Review</h1>
      <p className="mt-2 mb-8 text-muted">Hi {auth.identity.name}. Your photos stay hidden from the other person until the show starts.</p>
      <MyPhotos authBaseUrl={authSettings().authBaseUrl} />
    </main>
  );
}
