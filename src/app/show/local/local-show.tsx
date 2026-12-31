"use client";

import { useCallback, useRef, useState } from "react";
import { Player } from "@/components/show/player";
import { SettingsPanel } from "@/components/show/settings-panel";
import { useSettings } from "@/components/show/use-settings";
import type { Size } from "@/lib/show/loader";
import { baseName, isClip } from "@/lib/photos/pairs";
import { readMetadata } from "@/lib/show/metadata";
import type { Slide } from "@/lib/show/slides";

interface Show {
  slides: Slide[];
  files: Map<string, File>;
  clips: Map<string, File>;
}

const READERS = 8;

async function openFiles(files: File[], movies: Map<string, File>, onProgress: (done: number) => void): Promise<Show> {
  const slides: Slide[] = [];
  const byId = new Map<string, File>();
  const clips = new Map<string, File>();
  let next = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: READERS }, async () => {
      while (next < files.length) {
        const position = next++;
        const file = files[position];
        const { takenAt, caption, place } = await readMetadata(file);
        const id = `${file.name}#${position}`;
        byId.set(id, file);
        const clip = movies.get(baseName(file));
        if (clip) clips.set(id, clip);
        slides.push({ id, takenAt, caption, place });
        onProgress(++done);
      }
    }),
  );
  return { slides, files: byId, clips };
}

/** Test pace, e.g. ?ms=200. Ignored unless it's a sensible number. */
function testPace(): number | undefined {
  const ms = Number(new URLSearchParams(window.location.search).get("ms"));
  return ms >= 50 && ms <= 3000 ? ms : undefined;
}

export function LocalShow() {
  const [settings, setSettings] = useSettings();
  const [show, setShow] = useState<Show | null>(null);
  const [reading, setReading] = useState<{ done: number; total: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const choose = async (list: FileList | null) => {
    const chosen = [...(list ?? [])];
    const files = chosen.filter((file) => file.type.startsWith("image/"));
    const movies = new Map(chosen.filter(isClip).map((file) => [baseName(file), file]));
    if (files.length === 0) return;
    setReading({ done: 0, total: files.length });
    setShow(await openFiles(files, movies, (done) => setReading({ done, total: files.length })));
    setReading(null);
  };

  const fetchBlob = useCallback(
    async (id: string, size: Size) => (size === "large" ? (show?.files.get(id) ?? null) : null),
    [show],
  );

  const fetchClip = useCallback(async (id: string) => show?.clips.get(id) ?? null, [show]);

  const start = () => {
    // Must be asked for directly from the click.
    void document.documentElement.requestFullscreen?.().catch(() => {});
    setPlaying(true);
  };

  if (show && playing) {
    return (
      <Player
        slides={show.slides}
        fetchBlob={fetchBlob}
        fetchClip={fetchClip}
        settings={settings}
        onSettings={setSettings}
        onExit={() => setPlaying(false)}
        slideMs={testPace()}
      />
    );
  }

  const undated = show?.slides.filter((slide) => !slide.takenAt).length ?? 0;
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-8 px-6 py-12">
      <header>
        <h1 className="text-4xl font-semibold tracking-tight">Play from this Mac</h1>
        <p className="mt-3 text-muted">
          Choose photos exported from Apple Photos as JPEG. They stay on this computer and aren&apos;t uploaded.
        </p>
      </header>

      <div>
        <input
          ref={input}
          type="file"
          accept="image/*,video/mp4"
          multiple
          className="sr-only"
          id="photos"
          onChange={(event) => void choose(event.target.files)}
        />
        <label
          htmlFor="photos"
          className="grid min-h-28 cursor-pointer place-items-center rounded-xl border border-dashed border-white/30 bg-panel px-4 text-center text-lg hover:border-gold"
        >
          {show ? "Choose different photos" : "Choose photos"}
        </label>
        <p role="status" className="mt-3 min-h-6 text-sm text-muted">
          {reading && `Reading ${reading.done} of ${reading.total}…`}
          {!reading && show && `${show.slides.length} ${show.slides.length === 1 ? "photo" : "photos"} ready${show.clips.size ? `, ${show.clips.size} with a Live Photo clip` : ""}.`}
          {!reading && undated > 0 && ` ${undated} without a date will play last.`}
        </p>
      </div>

      <SettingsPanel settings={settings} onChange={setSettings} />

      <button
        type="button"
        disabled={!show || !!reading}
        onClick={start}
        className="min-h-14 rounded-xl bg-gold text-xl font-medium text-night disabled:opacity-40"
      >
        Start slideshow
      </button>
      <p className="text-sm text-muted">
        Space pauses. Arrow keys move. F toggles full screen, S opens settings, Esc exits.
      </p>
    </main>
  );
}
