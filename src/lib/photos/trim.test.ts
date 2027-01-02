import { describe, expect, it } from "vitest";
import { firstPart, isWhole, moveEnd, movePart, moveStart, reveal, zoom } from "./trim";

const SONG = 240;

describe("choosing a part", () => {
  it("starts with all of a short video, and 30 seconds of a long one", () => {
    expect(firstPart(12.3)).toEqual({ start: 0, end: 12.3 });
    expect(isWhole(firstPart(12.3), 12.3)).toBe(true);
    expect(firstPart(SONG)).toEqual({ start: 0, end: 30 });
    expect(isWhole(firstPart(SONG), SONG)).toBe(false);
  });

  it("moves without changing length, and stops at both ends", () => {
    const part = { start: 10, end: 16 };
    expect(movePart(part, 100, SONG)).toEqual({ start: 100, end: 106 });
    expect(movePart(part, -5, SONG)).toEqual({ start: 0, end: 6 });
    expect(movePart(part, 999, SONG)).toEqual({ start: 234, end: 240 });
    expect(movePart(firstPart(12), 5, 12)).toEqual({ start: 0, end: 12 });
  });

  it("changes either end, from 1 second up to 30", () => {
    const part = { start: 100, end: 110 };
    expect(moveStart(part, 104, SONG)).toEqual({ start: 104, end: 110 });
    expect(moveStart(part, 50, SONG)).toEqual({ start: 80, end: 110 });
    expect(moveStart(part, 200, SONG)).toEqual({ start: 109, end: 110 });
    expect(moveEnd(part, 106, SONG)).toEqual({ start: 100, end: 106 });
    expect(moveEnd(part, 200, SONG)).toEqual({ start: 100, end: 130 });
    expect(moveEnd(part, 0, SONG)).toEqual({ start: 100, end: 101 });
  });

  it("never leaves the video", () => {
    expect(moveStart({ start: 2, end: 10 }, -4, SONG)).toEqual({ start: 0, end: 10 });
    expect(moveEnd({ start: 230, end: 235 }, 999, SONG)).toEqual({ start: 230, end: 240 });
    // Too short to shorten.
    expect(moveStart(firstPart(0.6), 0.4, 0.6)).toEqual({ start: 0, end: 0.6 });
  });
});

describe("zooming the strip", () => {
  const all = { start: 0, end: SONG };

  it("closes in around the part, and goes back out to the whole video", () => {
    const part = { start: 150, end: 156 };
    let view = zoom(all, part, 0.5, SONG);
    expect(view).toEqual({ start: 93, end: 213 });
    for (let i = 0; i < 9; i++) view = zoom(view, part, 0.5, SONG);
    expect(view).toEqual({ start: 148, end: 158 });
    for (let i = 0; i < 9; i++) view = zoom(view, part, 2, SONG);
    expect(view).toEqual(all);
  });

  it("always fits the part, and stays inside the video", () => {
    expect(zoom(all, { start: 0, end: 30 }, 0.01, SONG)).toEqual({ start: 0, end: 37.5 });
    expect(zoom({ start: 0, end: 8 }, { start: 2, end: 4 }, 0.5, 8)).toEqual({ start: 0, end: 8 });
  });

  it("scrolls only when it has to", () => {
    const view = { start: 100, end: 140 };
    expect(reveal(view, { start: 110, end: 120 }, SONG)).toBe(view);
    expect(reveal(view, { start: 90, end: 96 }, SONG)).toEqual({ start: 90, end: 130 });
    expect(reveal(view, { start: 141, end: 147 }, SONG)).toEqual({ start: 107, end: 147 });
  });
});
