import type { VideoPart } from "./convert-video";
import { MAX_VIDEO_SECONDS } from "./types";

/** Shorter than this is hardly a video. */
const MIN_SECONDS = 1;
/** The closest the strip zooms in. */
const MIN_VIEW = 10;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const shortest = (seconds: number) => Math.min(MIN_SECONDS, seconds);

/** All of a short video, or the first 30 seconds of a long one. */
export const firstPart = (seconds: number): VideoPart => ({ start: 0, end: Math.min(seconds, MAX_VIDEO_SECONDS) });

export const isWhole = ({ start, end }: VideoPart, seconds: number) => end - start > seconds - 0.05;

/** The whole part, moved so that it starts here. Its length stays the same. */
export function movePart(part: VideoPart, start: number, seconds: number): VideoPart {
  const length = part.end - part.start;
  const from = clamp(start, 0, seconds - length);
  return { start: from, end: from + length };
}

/** These move one end and leave the other where it is, stopping at the shortest and longest lengths. */
export const moveStart = ({ end }: VideoPart, start: number, seconds: number): VideoPart => ({
  start: clamp(start, Math.max(0, end - MAX_VIDEO_SECONDS), end - shortest(seconds)),
  end,
});

export const moveEnd = ({ start }: VideoPart, end: number, seconds: number): VideoPart => ({
  start,
  end: clamp(end, start + shortest(seconds), Math.min(seconds, start + MAX_VIDEO_SECONDS)),
});

/** Zooms the strip in or out around the chosen part. Never so far in that the part doesn't fit. */
export function zoom(view: VideoPart, part: VideoPart, factor: number, seconds: number): VideoPart {
  const smallest = Math.max(MIN_VIEW, (part.end - part.start) * 1.25);
  const span = Math.min(seconds, Math.max((view.end - view.start) * factor, smallest));
  const start = clamp((part.start + part.end - span) / 2, 0, seconds - span);
  return { start, end: start + span };
}

/** Scrolls the strip just enough to show this stretch of it. */
export function reveal(view: VideoPart, { start, end }: VideoPart, seconds: number): VideoPart {
  const span = view.end - view.start;
  const from = start < view.start ? start : end > view.end ? end - span : view.start;
  return from === view.start ? view : movePart(view, from, seconds);
}
