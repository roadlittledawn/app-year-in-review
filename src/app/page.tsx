import { redirect } from "next/navigation";
import { StartYear } from "@/components/photos/start-year";
import { authSettings } from "@/lib/auth/clang-auth";
import { getAuthState } from "@/lib/auth/current-user";
import { sources } from "@/lib/photos/handler";
import { listYears } from "@/lib/photos/years";

/** Opens the newest year. */
export default async function Home() {
  const auth = await getAuthState();
  if (auth.status !== "ok") return null; // The proxy has already turned these visitors away.

  const { years, canStart } = await listYears(sources);
  if (years.length > 0) redirect(`/${years[0].year}`);
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-6 px-6 py-12">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Year in Review</h1>
      <p className="text-lg text-muted">Hi {auth.identity.name}. Start a year to begin adding photos.</p>
      {canStart !== null && <StartYear authBaseUrl={authSettings().authBaseUrl} year={canStart} />}
    </main>
  );
}
