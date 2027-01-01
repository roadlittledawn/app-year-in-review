"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/auth/client";
import type { YearsResponse } from "@/lib/photos/types";

export function StartYear({ authBaseUrl, year }: { authBaseUrl: string; year: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      await api<YearsResponse>(authBaseUrl, "/api/years", { year });
      router.push(`/${year}`);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong");
      setBusy(false);
    }
  };

  return (
    <div>
      <button type="button" disabled={busy} onClick={() => void start()} className="min-h-12 rounded-xl bg-gold px-6 text-lg font-medium text-night disabled:opacity-40">
        Start {year}
      </button>
      {error && <p role="alert" className="mt-3 text-red-300">{error}</p>}
    </div>
  );
}
