"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Player } from "@/components/show/player";
import { SettingsPanel } from "@/components/show/settings-panel";
import { useSettings } from "@/components/show/use-settings";
import { api } from "@/lib/auth/client";
import type { ShowResponse } from "@/lib/photos/types";
import type { Size } from "@/lib/show/loader";

export function SharedShow({ authBaseUrl }: { authBaseUrl: string }) {
  const [settings, setSettings] = useSettings();
  const [show, setShow] = useState<ShowResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    api<ShowResponse>(authBaseUrl, "/api/show").then(setShow, (problem: unknown) =>
      setError(problem instanceof Error ? problem.message : "Something went wrong"),
    );
  }, [authBaseUrl]);

  const urls = useMemo(() => new Map(show?.slides.map((slide) => [slide.id, slide.urls])), [show]);
  // The links are signed, so playing never depends on still being signed in.
  const fetchBlob = useCallback(
    async (id: string, size: Size, signal: AbortSignal) => {
      const url = urls.get(id)?.[size];
      if (!url) return null;
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(`Photo answered ${response.status}`);
      return response.blob();
    },
    [urls],
  );

  const fetchClip = useCallback(
    async (id: string, signal: AbortSignal) => {
      const url = urls.get(id)?.clip;
      if (!url) return null;
      const response = await fetch(url, { signal });
      return response.ok ? response.blob() : null;
    },
    [urls],
  );

  if (show && playing) {
    return (
      <Player slides={show.slides} fetchBlob={fetchBlob} fetchClip={fetchClip} settings={settings} onSettings={setSettings} onExit={() => setPlaying(false)} />
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-8 px-6 py-12">
      <header>
        <h1 className="text-5xl font-semibold tracking-tight">{show ? `${show.year} in Review` : "Year in Review"}</h1>
        <p role={error ? "alert" : "status"} className="mt-3 text-lg text-muted">
          {error ? `${error}.` : show ? `${show.slides.length} photos, from both of you.` : "Getting the show ready…"}
        </p>
      </header>
      {!error && <SettingsPanel settings={settings} onChange={setSettings} />}
      {!error && (
        <button
          type="button"
          disabled={!show || show.slides.length === 0}
          onClick={() => {
            // Must be asked for directly from the click.
            void document.documentElement.requestFullscreen?.().catch(() => {});
            setPlaying(true);
          }}
          className="min-h-14 rounded-xl bg-gold text-xl font-medium text-night disabled:opacity-40"
        >
          Start slideshow
        </button>
      )}
      <p className="text-sm text-muted">
        {!error && "Space pauses. Arrow keys move. F toggles full screen, S opens settings, Esc exits. "}
        <Link href="/" className="underline hover:text-paper">Back to my photos</Link>
      </p>
    </main>
  );
}
