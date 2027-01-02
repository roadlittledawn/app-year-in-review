import { fitWithin } from "./prepare";

const LONGEST_SIDE = 1920;
export const MAX_FRAME_RATE = 30;

/** The stored video's size. H.264 needs even numbers. */
export function outputSize(width: number, height: number) {
  const fitted = fitWithin(width, height, LONGEST_SIDE);
  const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);
  return { width: even(fitted.width), height: even(fitted.height) };
}

/** About 8 Mbps at 1080p, and less for small videos, so they don't grow. */
export function bitrateFor(width: number, height: number): number {
  return Math.min(8_000_000, Math.max(1_000_000, Math.round(width * height * MAX_FRAME_RATE * 0.13)));
}
