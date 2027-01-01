import Link from "next/link";

export default function YearNotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-6 py-12">
      <h1 className="text-4xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-3 text-lg text-muted">There&apos;s nothing here, or that year hasn&apos;t been started.</p>
      <Link href="/" className="mt-6 underline hover:text-gold">Go to the newest year</Link>
    </main>
  );
}
