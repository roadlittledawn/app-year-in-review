"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { VideoPart } from "@/lib/photos/convert-video";
import { moveEnd, movePart, moveStart, reveal, zoom } from "@/lib/photos/trim";
import { MAX_VIDEO_SECONDS } from "@/lib/photos/types";
import { drawFrames } from "@/lib/photos/video-frames";
import { clock, preciseClock } from "@/lib/photos/wording";

interface Props {
  file: Blob;
  seconds: number;
  part: VideoPart;
  onPart: (part: VideoPart) => void;
}

type Grip = "start" | "part" | "end";

const PICTURES = 12;
const PICTURE_HEIGHT = 96;
/** How far past the strip's edge a drag counts, which sets how fast it scrolls. */
const OVERSHOOT = 12;

const LABELS: Record<Grip, string> = { start: "Start", part: "Part to keep", end: "End" };
const gripMark = <span aria-hidden="true" className="h-8 w-1 rounded-full bg-night/70" />;
const button = "min-h-11 rounded-lg border border-white/30 px-4 hover:border-gold disabled:opacity-40";

/** A preview over a strip of frames, with a window to drag over the part to keep. */
export function TrimEditor({ file, seconds, part, onPart }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const drag = useRef<{ grip: Grip; x: number; offset: number; timer: ReturnType<typeof setInterval> } | null>(null);
  const nextSeek = useRef<number | null>(null);
  const [view, setView] = useState<VideoPart>({ start: 0, end: seconds });
  const [pictures, setPictures] = useState<Record<string, string>>({});
  /** Which pictures are done. Kept apart from them, so that one arriving doesn't restart the rest. */
  const drawn = useRef(new Set<string>());
  const [playing, setPlaying] = useState(false);
  const [noPreview, setNoPreview] = useState(false);
  // For dragging and playing, which carry on between renders.
  const latest = useRef({ part, view });
  useLayoutEffect(() => {
    latest.current = { part, view };
  }, [part, view]);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const url = URL.createObjectURL(file);
    element.src = url;
    return () => {
      element.pause();
      element.removeAttribute("src");
      element.load();
      URL.revokeObjectURL(url);
    };
  }, [file]);
  useEffect(() => () => clearInterval(drag.current?.timer), []);

  const span = view.end - view.start;
  const step = span / PICTURES;
  // Pictures sit at fixed moments for each zoom, so scrolling reuses them.
  const first = Math.floor(view.start / step + 0.001);
  const last = Math.min(Math.ceil(view.end / step - 0.001), Math.ceil(seconds / step - 0.001));
  const keyOf = (index: number) => `${step.toFixed(3)}:${index}`;
  const shown = Array.from({ length: Math.max(0, last - first) }, (_, i) => first + i);
  const wanted = shown.join();

  useEffect(() => {
    const nameOf = (index: number) => `${step.toFixed(3)}:${index}`;
    const indexes = wanted.split(",").map(Number).filter((index) => !drawn.current.has(nameOf(index)));
    if (!wanted || indexes.length === 0) return;
    const stop = new AbortController();
    // Waits for a drag or a scroll to settle.
    const timer = setTimeout(() => {
      const times = indexes.map((index) => Math.min(seconds - 0.05, (index + 0.5) * step));
      drawFrames(file, times, PICTURE_HEIGHT * 2, (picture, i) => {
        const name = nameOf(indexes[i]);
        const url = picture.toDataURL("image/jpeg", 0.7);
        drawn.current.add(name);
        setPictures((old) => ({ ...old, [name]: url }));
      }, stop.signal).catch((error: unknown) => console.error("The strip couldn't be drawn", error));
    }, 150);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [file, seconds, step, wanted]);

  const seek = (time: number) => {
    const element = video.current;
    if (!element) return;
    // One at a time, or Safari shows nothing until the dragging stops.
    if (element.seeking) nextSeek.current = time;
    else element.currentTime = time;
  };

  const change = (grip: Grip, time: number) => {
    const now = latest.current;
    const next = (grip === "part" ? movePart : grip === "start" ? moveStart : moveEnd)(now.part, time, seconds);
    const stretch = grip === "part" ? next : { start: next[grip], end: next[grip] };
    latest.current = { part: next, view: reveal(now.view, stretch, seconds) };
    onPart(next);
    setView(latest.current.view);
    setPlaying(false);
    video.current?.pause();
    seek(grip === "end" ? Math.max(next.start, next.end - 0.05) : next.start);
  };

  const timeAt = (x: number) => {
    const box = strip.current!.getBoundingClientRect();
    const { start, end } = latest.current.view;
    const inside = Math.min(Math.max(x - box.left, -OVERSHOOT), box.width + OVERSHOOT);
    return start + (inside / box.width) * (end - start);
  };
  const follow = () => drag.current && change(drag.current.grip, timeAt(drag.current.x) - drag.current.offset);
  const grab = (grip: Grip) => (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    clearInterval(drag.current?.timer);
    const anchor = grip === "end" ? part.end : part.start;
    // Keeps scrolling while the pointer is held past the edge.
    const timer = setInterval(() => {
      const box = strip.current?.getBoundingClientRect();
      if (box && drag.current && (drag.current.x < box.left || drag.current.x > box.right)) follow();
    }, 50);
    drag.current = { grip, x: event.clientX, offset: timeAt(event.clientX) - anchor, timer };
  };
  const pull = (event: PointerEvent<HTMLElement>) => {
    if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    drag.current.x = event.clientX;
    follow();
  };
  const drop = () => {
    clearInterval(drag.current?.timer);
    drag.current = null;
  };

  const onKey = (grip: Grip) => (event: KeyboardEvent) => {
    const from = grip === "end" ? part.end : part.start;
    const size = event.shiftKey ? 1 : 0.1;
    const to = { ArrowLeft: from - size, ArrowDown: from - size, ArrowRight: from + size, ArrowUp: from + size, Home: 0, End: seconds }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    change(grip, to);
  };

  const togglePlay = () => {
    const element = video.current;
    if (!element) return;
    if (playing) {
      element.pause();
      return setPlaying(false);
    }
    nextSeek.current = null;
    element.currentTime = part.start;
    setView(reveal(view, part, seconds));
    element.play().then(() => setPlaying(true), () => setPlaying(false));
  };

  // Repeats the chosen part. The video's own events come too seldom to stop on time.
  useEffect(() => {
    const element = video.current;
    if (!playing || !element) return;
    let frame = requestAnimationFrame(function tick() {
      const now = latest.current;
      if (!element.seeking && (element.ended || element.currentTime >= now.part.end || element.currentTime < now.part.start - 0.5)) {
        element.currentTime = now.part.start;
        if (element.paused) void element.play().catch(() => setPlaying(false));
      }
      if (line.current) line.current.style.left = `${((element.currentTime - now.view.start) / (now.view.end - now.view.start)) * 100}%`;
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const at = (time: number) => Math.min(100, Math.max(0, ((time - view.start) / span) * 100));
  const isShown = (time: number) => time >= view.start - 0.001 && time <= view.end + 0.001;
  const grip = (which: Grip) => ({
    role: "slider",
    tabIndex: 0,
    "aria-label": LABELS[which],
    "aria-valuemin": 0,
    "aria-valuemax": Math.round(seconds * 10) / 10,
    "aria-valuenow": Math.round((which === "end" ? part.end : part.start) * 10) / 10,
    "aria-valuetext": which === "part" ? `${preciseClock(part.start)} to ${preciseClock(part.end)}` : preciseClock(part[which]),
    onPointerDown: grab(which),
    onPointerMove: pull,
    onPointerUp: drop,
    onPointerCancel: drop,
    onKeyDown: onKey(which),
  });
  const handle = "absolute -inset-y-1 z-10 flex w-6 cursor-grab touch-none items-center justify-center bg-gold shadow-lg active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper";
  const length = part.end - part.start;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid h-[45dvh] place-items-center overflow-hidden rounded-lg bg-black">
        <video
          ref={video}
          playsInline
          preload="auto"
          // Shown in ordinary colors, as it will be stored.
          className={`h-[45dvh] w-full object-contain [dynamic-range-limit:standard] ${noPreview ? "hidden" : ""}`}
          onSeeked={() => {
            const time = nextSeek.current;
            nextSeek.current = null;
            if (time !== null && video.current) video.current.currentTime = time;
          }}
          onError={() => setNoPreview(true)}
        />
        {noPreview && <p role="alert" className="px-6 text-center text-muted">This browser can&apos;t show a preview of this video. Safari on a Mac may be able to.</p>}
      </div>

      <div className="mx-6 select-none">
        <div ref={strip} className="relative h-20">
          {/* Lighter than the dialog, so the whole length shows even before its pictures do. */}
          <div className="absolute inset-0 overflow-hidden bg-white/20 ring-2 ring-white/40" aria-hidden="true">
            {shown.map((index) => (
              <div
                key={keyOf(index)}
                className="absolute inset-y-0 bg-cover bg-center"
                style={{
                  left: `${((index * step - view.start) / span) * 100}%`,
                  width: `${100 / PICTURES + 0.1}%`,
                  backgroundImage: pictures[keyOf(index)] && `url(${pictures[keyOf(index)]})`,
                }}
              />
            ))}
            <div className="absolute inset-y-0 left-0 bg-night/60" style={{ width: `${at(part.start)}%` }} />
            <div className="absolute inset-y-0 right-0 bg-night/60" style={{ width: `${100 - at(part.end)}%` }} />
          </div>
          <div
            {...grip("part")}
            className="absolute inset-y-0 cursor-grab touch-none border-y-4 border-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper active:cursor-grabbing"
            style={{ left: `${at(part.start)}%`, width: `${at(part.end) - at(part.start)}%` }}
          />
          {/* Outside the window, so there's room to hold even a very short one. */}
          {isShown(part.start) && <div {...grip("start")} className={`${handle} -translate-x-full rounded-l-lg`} style={{ left: `${at(part.start)}%` }}>{gripMark}</div>}
          {isShown(part.end) && <div {...grip("end")} className={`${handle} rounded-r-lg`} style={{ left: `${at(part.end)}%` }}>{gripMark}</div>}
          <div ref={line} aria-hidden="true" className={`pointer-events-none absolute inset-y-0 w-0.5 bg-paper ${playing ? "" : "hidden"}`} />
        </div>
        <div className="mt-3 flex justify-between text-sm tabular-nums text-muted">
          <span>{clock(view.start)}</span>
          <span>{clock(view.end)}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <button type="button" onClick={togglePlay} disabled={noPreview} className={`${button} min-w-20`}>
          {playing ? "Stop" : "Play"}
        </button>
        <p className="mr-auto tabular-nums">
          {length.toFixed(1)} seconds{" "}
          <span className="text-sm text-muted">
            {preciseClock(part.start)} to {preciseClock(part.end)}
            {seconds > MAX_VIDEO_SECONDS && `, up to ${MAX_VIDEO_SECONDS} seconds`}
          </span>
        </p>
        {seconds > 10 && (
          <div className="flex gap-2">
            <button type="button" aria-label="Zoom out" disabled={span >= seconds} onClick={() => setView(zoom(view, part, 2, seconds))} className={button}>−</button>
            <button type="button" aria-label="Zoom in" disabled={zoom(view, part, 0.5, seconds).end - zoom(view, part, 0.5, seconds).start >= span} onClick={() => setView(zoom(view, part, 0.5, seconds))} className={button}>+</button>
          </div>
        )}
      </div>
    </div>
  );
}
