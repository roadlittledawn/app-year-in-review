import { describe, expect, it } from "vitest";
import { clock, countItems, preciseClock } from "./wording";

describe("wording", () => {
  it("counts photos and videos", () => {
    const some = (photos: number, videos: number) => countItems([...Array(photos).fill({ video: null }), ...Array(videos).fill({ video: {} })]);
    expect([some(0, 0), some(1, 0), some(3, 1), some(0, 2)]).toEqual(["0 photos", "1 photo", "3 photos and 1 video", "2 videos"]);
  });

  it("writes lengths like a clock", () => {
    expect([0.4, 5.5, 30, 59.7, 241].map(clock)).toEqual(["0:00", "0:06", "0:30", "1:00", "4:01"]);
    expect([0, 5.96, 62.44, 119.97].map(preciseClock)).toEqual(["0:00.0", "0:06.0", "1:02.4", "2:00.0"]);
  });
});
