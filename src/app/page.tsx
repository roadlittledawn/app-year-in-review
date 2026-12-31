import { getAuthState } from "@/lib/auth/current-user";

export default async function Home() {
  const auth = await getAuthState();
  if (auth.status !== "ok") return null; // The proxy has already turned these visitors away.

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-4 px-6">
      <h1 className="text-5xl font-semibold tracking-tight">Year in Review</h1>
      <p className="text-lg text-muted">Hi {auth.identity.name}. Photo uploads are on the way.</p>
    </main>
  );
}
