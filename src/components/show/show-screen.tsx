"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { Size } from "@/lib/show/loader";
import type { Slide } from "@/lib/show/slides";
import { Player } from "./player";
import { SettingsPanel } from "./settings-panel";
import { useSettings } from "./use-settings";

/** Signed links. `large` is the copy that's downloaded ahead, `medium` the one to use when that's late. */
export type ShowSource = Slide & { urls: { large: string; medium?: string; clip?: string } };

interface Props {
  title: string;
  /** Undefined while loading. Must stay the same array between renders, or the show starts over. */
  slides?: ShowSource[];
  message: string;
  error?: boolean;
  footer?: ReactNode;
  downloadAhead?: number;
}

/** The start screen, then the show. */
export function ShowScreen({ title, slides, message, error = false, footer, downloadAhead }: Props) {
  const [settings, setSettings] = useSettings();
  const [playing, setPlaying] = useState(false);

  const urls = useMemo(() => new Map(slides?.map((slide) => [slide.id, slide.urls])), [slides]);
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

  if (slides && playing) {
    return (
      <Player slides={slides} fetchBlob={fetchBlob} fetchClip={fetchClip} settings={settings} onSettings={setSettings} onExit={() => setPlaying(false)} downloadAhead={downloadAhead} />
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-8 px-6 py-12">
      <header>
        <h1 className="text-5xl font-semibold tracking-tight">{title}</h1>
        <p role={error ? "alert" : "status"} className="mt-3 text-lg text-muted">{message}</p>
      </header>
      {!error && <SettingsPanel settings={settings} onChange={setSettings} />}
      {!error && (
        <button
          type="button"
          disabled={!slides || slides.length === 0}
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
        {!error && (
          <span className="pointer-coarse:hidden">
            Space pauses. Arrow keys move. F toggles full screen, S opens settings, Esc exits.{" "}
          </span>
        )}
        {footer}
      </p>
    </main>
  );
}
