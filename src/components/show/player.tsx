"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createClip, fitsPhoto, type Clip } from "@/lib/show/clip";
import { ClipCache, clipsToKeep } from "@/lib/show/clip-cache";
import { SlideLoader, type LoaderOptions } from "@/lib/show/loader";
import type { ShowSettings } from "@/lib/show/settings";
import { sortSlides, type Slide } from "@/lib/show/slides";
import { watchVideo } from "@/lib/show/watch-video";
import { SettingsPanel } from "./settings-panel";
import { Theme, type Frame } from "./themes";

const START_AFTER = 10;
const FADE_MS = 1200;
const HIDE_CONTROLS_MS = 3000;
/** A clip that isn't ready by then is left out, so it never holds up the show. */
const CLIP_WAIT_MS = 400;
/** A video is the slide itself, so it's worth waiting for a little. After that its still is shown instead. */
const VIDEO_WAIT_MS = 4000;

interface Props {
  slides: Slide[];
  fetchBlob: LoaderOptions<HTMLImageElement>["fetchBlob"];
  /** A video, or the moving part of a Live Photo. Null when there isn't one. */
  fetchClip: (id: string, signal: AbortSignal) => Promise<Blob | null>;
  settings: ShowSettings;
  onSettings: (change: Partial<ShowSettings>) => void;
  onExit: () => void;
  /** Photos to download ahead. Leave out to download the whole show. */
  downloadAhead?: number;
  /** Tests only: a faster pace than the settings allow. */
  slideMs?: number;
}

async function decode(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.alt = "";
    // It fills whatever the theme puts it in, and is fitted the way that says.
    image.className = "absolute inset-0 size-full";
    image.style.objectFit = "inherit";
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Player({ slides, fetchBlob, fetchClip, settings, onSettings, onExit, downloadAhead, slideMs }: Props) {
  const ordered = useMemo(() => sortSlides(slides, settings.order), [slides, settings.order]);
  const root = useRef<HTMLDivElement>(null);
  const loader = useRef<SlideLoader<HTMLImageElement> | null>(null);
  const clips = useRef<ClipCache<Clip> | null>(null);
  const live = useRef(settings.live);
  const sound = useRef(settings.sound);
  const orderedRef = useRef(ordered);
  const turn = useRef(0);
  const frameKey = useRef(0);

  const [slowest, setSlowest] = useState(0);
  const [downloaded, setDownloaded] = useState(0);
  const [started, setStarted] = useState(false);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(true);
  const [ended, setEnded] = useState(false);
  /** The frame whose video couldn't play to its end. Its still is shown instead, for the usual time. */
  const [failedKey, setFailedKey] = useState<number | null>(null);
  const [soundRefused, setSoundRefused] = useState(false);
  const [panel, setPanel] = useState(false);
  const [controls, setControls] = useState(true);

  const needed = Math.min(START_AFTER, slides.length);
  const seconds = slideMs ? slideMs / 1000 : settings.seconds;
  const fade = Math.min(FADE_MS, seconds * 400);
  const index = ordered.findIndex((slide) => slide.id === currentId);
  const current = index < 0 ? null : ordered[index];

  /** Moves to a position, skipping photos that won't load. The old photo stays up while waiting. */
  const show = useCallback(async (target: number, direction: 1 | -1) => {
    const list = orderedRef.current;
    const myTurn = ++turn.current;
    for (let i = target; i >= 0 && i < list.length; i += direction) {
      const { id, videoSeconds } = list[i];
      const asked = performance.now();
      loader.current?.focus(id);
      clips.current?.keep(clipsToKeep(list, i, live.current));
      const image = (await loader.current?.ready(id)) ?? null;
      if (myTurn !== turn.current) return;
      if (!image) continue;
      await image.decode().catch(() => {});
      if (myTurn !== turn.current) return;
      const waited = performance.now() - asked;
      if (frameKey.current > 0) setSlowest((most) => Math.max(most, waited));
      const wanted = videoSeconds || live.current;
      const found = wanted ? ((await clips.current?.ready(id, videoSeconds ? VIDEO_WAIT_MS : CLIP_WAIT_MS)) ?? null) : null;
      if (myTurn !== turn.current) return;
      const clip = found && (videoSeconds || fitsPhoto(found, image)) ? found : null;
      // Before it plays: Safari pauses a video that gets its sound back partway.
      if (videoSeconds) clip?.setMuted(!sound.current);
      const key = ++frameKey.current;
      setEnded(false);
      setCurrentId(id);
      setFrames((old) => [
        ...old.filter((f) => !f.leaving && f.image !== image).map((f) => ({ ...f, leaving: true })),
        { key, slideId: id, image, clip, isVideo: !!videoSeconds && clip !== null, leaving: false },
      ]);
      return;
    }
    if (direction === 1) setEnded(true);
  }, []);

  useEffect(() => {
    const created = new SlideLoader<HTMLImageElement>(
      orderedRef.current.map((slide) => slide.id),
      { fetchBlob, decode, release: () => {}, ...(downloadAhead !== undefined && { downloadAhead }) },
    );
    loader.current = created;
    const createdClips = new ClipCache<Clip>({
      fetchClip,
      open: (blob, id) =>
        createClip(blob, { isVideo: orderedRef.current.some((slide) => slide.id === id && slide.videoSeconds), onSoundRefused: () => setSoundRefused(true) }),
      release: (clip) => clip.release(),
    });
    clips.current = createdClips;
    createdClips.keep(clipsToKeep(orderedRef.current, 0, live.current));
    const stop = created.onChange(() => setDownloaded(created.stats.downloaded));
    created.start();
    return () => {
      stop();
      created.dispose();
      createdClips.dispose();
    };
  }, [downloadAhead, fetchBlob, fetchClip, slides]);

  useEffect(() => {
    live.current = settings.live;
  }, [settings.live]);

  // A new order continues from the photo on screen.
  useEffect(() => {
    orderedRef.current = ordered;
    loader.current?.setOrder(ordered.map((slide) => slide.id));
  }, [ordered]);

  // Start once enough photos are here.
  useEffect(() => {
    if (started || downloaded < needed) return;
    const timer = setTimeout(() => {
      setStarted(true);
      void show(0, 1);
    }, 0);
    return () => clearTimeout(timer);
  }, [downloaded, needed, show, started]);

  const top = frames.at(-1);
  const topKey = top?.key;
  const video = top?.isVideo && top.key !== failedKey ? top.clip : null;

  useEffect(() => {
    if (!playing || ended || index < 0 || video) return;
    const timer = setTimeout(() => void show(index + 1, 1), seconds * 1000);
    return () => clearTimeout(timer);
  }, [playing, ended, index, seconds, show, topKey, video]);

  // A video moves on when it ends, whatever the time per photo.
  useEffect(() => {
    if (!playing || ended || index < 0 || !video || topKey === undefined) return;
    return watchVideo(video.element, {
      onEnd: () => void show(index + 1, 1),
      onFail: () => {
        video.hide();
        setFailedKey(topKey);
      },
    });
  }, [playing, ended, index, show, topKey, video]);

  useEffect(() => {
    sound.current = settings.sound;
    video?.setMuted(!settings.sound);
    // Only when the setting changes. Each video is set before it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.sound]);


  // Take the old photo off the page once it has faded.
  useEffect(() => {
    const timer = setTimeout(
      () => setFrames((old) => (old.some((f) => f.leaving) ? old.filter((f) => !f.leaving) : old)),
      fade + 100,
    );
    return () => clearTimeout(timer);
  }, [topKey, fade]);

  // Keep the screen awake. The browser drops the lock whenever the tab is hidden.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let closed = false;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock?.request("screen");
        if (closed) void next?.release();
        else lock = next ?? null;
      } catch {
        // Not supported, or refused on low battery.
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void root.current?.requestFullscreen?.().catch(() => {});
  }, []);

  const exit = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    onExit();
  }, [onExit]);

  const next = useCallback(() => void show(index + 1, 1), [index, show]);
  const back = useCallback(() => void show(ended ? index : Math.max(0, index - 1), -1), [ended, index, show]);
  const togglePlay = useCallback(() => {
    if (ended) {
      setPlaying(true);
      void show(0, 1);
    } else setPlaying((value) => !value);
  }, [ended, show]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // Controls that have focus use these keys themselves.
      const target = event.target as HTMLElement;
      const onInput = target.tagName === "INPUT";
      if (event.key === " " && (onInput || target.tagName === "BUTTON")) return;
      if (event.key.startsWith("Arrow") && onInput) return;
      const actions: Record<string, () => void> = {
        " ": togglePlay,
        ArrowRight: next,
        ArrowLeft: back,
        f: toggleFullscreen,
        s: () => setPanel((open) => !open),
        Escape: () => (panel ? setPanel(false) : exit()),
      };
      const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [back, exit, next, panel, toggleFullscreen, togglePlay]);

  useEffect(() => {
    if (!controls) return;
    const timer = setTimeout(() => setControls(false), HIDE_CONTROLS_MS);
    return () => clearTimeout(timer);
  }, [controls]);

  const visible = controls || panel || !playing || (soundRefused && video !== null && settings.sound);
  const caption = settings.captions ? current?.caption : null;
  const place = settings.places ? current?.place : null;
  const button = "min-h-11 min-w-11 rounded-lg px-4 hover:bg-white/15";

  return (
    <div
      ref={root}
      className={`fixed inset-0 overflow-hidden bg-black ${visible ? "" : "cursor-none"}`}
      style={{ "--fade": `${fade}ms` } as CSSProperties}
      onPointerMove={() => setControls(true)}
      // A tap on a touch screen may not count as a move.
      onClick={() => setControls(true)}
      onFocus={() => setControls(true)}
      data-testid="player"
      data-index={index}
      data-ended={ended}
      data-slowest-ms={Math.round(slowest)}
      data-frames-shown={topKey}
    >
      <Theme name={settings.theme} frames={frames} seconds={seconds} playing={playing} />

      {!started && (
        <p role="status" className="absolute inset-0 grid place-items-center text-2xl text-muted">
          Getting photos ready… {Math.min(downloaded, needed)} of {needed}
        </p>
      )}
      {started && index < 0 && ended && (
        <p role="alert" className="absolute inset-0 grid place-items-center text-2xl">
          None of these photos could be opened.
        </p>
      )}

      {(caption || place) && !ended && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-[4vw] pt-[12vh] pb-[5vh]">
          <div key={currentId} className="show-fade-in max-w-[80%]">
            {caption && <p className="text-[clamp(1.25rem,2.4vw,3.5rem)] leading-tight">{caption}</p>}
            {place && <p className="mt-1 text-[clamp(1rem,1.5vw,2.25rem)] text-paper/80">{place}</p>}
          </div>
        </div>
      )}

      {ended && index >= 0 && (
        <div className="show-fade-in absolute inset-0 grid place-content-center justify-items-center gap-8 bg-black/80">
          <p className="text-[clamp(2.5rem,6vw,8rem)] font-semibold tracking-tight">Happy New Year</p>
          <button type="button" className="min-h-11 rounded-lg bg-gold px-6 text-lg text-night" onClick={togglePlay}>
            Play again
          </button>
        </div>
      )}

      <div
        inert={!visible}
        // After a mouse click, give the keys back to the slideshow so Space pauses again.
        onClick={(event) => {
          if (event.detail > 0 && event.target instanceof HTMLButtonElement) event.target.blur();
        }}
        className={`absolute top-5 right-5 left-5 flex flex-col items-end gap-3 pointer-events-none *:pointer-events-auto transition-opacity duration-300 ${visible ? "" : "opacity-0"}`}
      >
        <div className="flex flex-wrap items-center justify-end gap-1 rounded-xl bg-night/85 p-1">
          <span className="px-3 text-sm tabular-nums text-muted">
            {Math.max(0, index + 1)} / {ordered.length}
          </span>
          <button type="button" className={button} onClick={back} aria-label="Previous">←</button>
          <button type="button" className={button} onClick={togglePlay}>{playing && !ended ? "Pause" : "Play"}</button>
          <button type="button" className={button} onClick={next} aria-label="Next">→</button>
          <button type="button" className={button} onClick={() => setPanel(!panel)} aria-expanded={panel}>Settings</button>
          {/* iPhones can't show a web page full screen. */}
          {document.fullscreenEnabled && <button type="button" className={button} onClick={toggleFullscreen}>Full screen</button>}
          <button type="button" className={button} onClick={exit}>Exit</button>
        </div>
        {soundRefused && video && settings.sound && (
          <button
            type="button"
            className="min-h-11 rounded-lg bg-gold px-5 text-night"
            onClick={() => {
              video.setMuted(false);
              setSoundRefused(false);
            }}
          >
            Turn on sound
          </button>
        )}
        {panel && (
          <section aria-label="Slideshow settings" className="w-96 max-w-[calc(100vw-2.5rem)] rounded-xl bg-night/95 p-5">
            <SettingsPanel settings={settings} onChange={onSettings} />
          </section>
        )}
      </div>
    </div>
  );
}
