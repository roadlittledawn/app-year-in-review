"use client";

import { useState } from "react";
import { api } from "@/lib/auth/client";
import type { YearsResponse } from "@/lib/photos/types";

export function StartYear({ authBaseUrl, year, small = false }: { authBaseUrl: string; year: number; small?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      await api<YearsResponse>(authBaseUrl, "/api/years", { year });
      // A full page load, so the browser can still warn about an unfinished upload.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/${year}`);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong");
    }
    setBusy(false); // Also for staying here after that warning.
  };

  return (
    <div>
      <button type="button" disabled={busy} onClick={() => void start()} className={small ? "min-h-11 rounded-full border border-dashed border-gold px-5 text-gold hover:bg-white/10 disabled:opacity-40" : "min-h-12 rounded-xl bg-gold px-6 text-lg font-medium text-night disabled:opacity-40"}>
        Start {year}
      </button>
      {error && <p role="alert" className="mt-3 text-red-300">{error}</p>}
    </div>
  );
}
