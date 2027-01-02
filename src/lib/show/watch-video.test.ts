import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { STALLED_MS, watchVideo } from "./watch-video";

class FakeVideo extends EventTarget {
  currentTime = 0;
  ended = false;
  error: MediaError | null = null;
  /** Lets time pass, with the video moving or not. */
  run(ms: number, moving = true) {
    for (let t = 0; t < ms; t += 500) {
      if (moving) this.currentTime += 0.5;
      vi.advanceTimersByTime(500);
    }
  }
}

let video: FakeVideo;
let said: string[];
let stop: () => void;
beforeEach(() => {
  vi.useFakeTimers();
  video = new FakeVideo();
  said = [];
  stop = watchVideo(video as unknown as HTMLVideoElement, { onEnd: () => said.push("end"), onFail: () => said.push("fail") });
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

it("waits for the end, however long the video is", () => {
  video.run(30_000);
  expect(said).toEqual([]);
  video.dispatchEvent(new Event("ended"));
  video.ended = true;
  video.run(10_000, false);
  expect(said).toEqual(["end"]);
});

it("notices an end that came just before it started watching", () => {
  video.ended = true;
  video.run(1000, false);
  expect(said).toEqual(["end"]);
});

it("gives up on a video that breaks or stands still, but not on a short pause", () => {
  video.run(2000);
  video.run(STALLED_MS - 1000, false);
  video.run(2000);
  expect(said).toEqual([]);
  video.run(STALLED_MS + 1000, false);
  video.dispatchEvent(new Event("error"));
  expect(said).toEqual(["fail"]);
});

it("says nothing once stopped, as when the show is paused", () => {
  stop();
  video.dispatchEvent(new Event("ended"));
  video.run(20_000, false);
  expect(said).toEqual([]);
});
