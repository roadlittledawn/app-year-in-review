/** The same for every link that doesn't work, whatever the reason. */
export default function LinkNotWorking() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-6 py-12">
      <h1 className="text-4xl font-semibold tracking-tight">This link isn&apos;t working</h1>
      <p className="mt-3 text-lg text-muted">Check that you have the whole link, or ask the person who sent it for a new one.</p>
    </main>
  );
}
