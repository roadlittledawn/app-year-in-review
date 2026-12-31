import { describe, expect, it } from "vitest";
import { sortSlides, type Slide } from "./slides";
import { DEFAULT_SETTINGS, parseSettings } from "./settings";

const slide = (id: string, takenAt: string | null): Slide => ({ id, takenAt, caption: null, place: null });
const slides = [
  slide("undated", null),
  slide("july", "2026-07-04T18:00:00"),
  slide("b", "2026-01-01T09:00:00"),
  slide("a", "2026-01-01T09:00:00"),
];
const ids = (list: Slide[]) => list.map((s) => s.id);

describe("sortSlides", () => {
  it("plays earliest first, undated last", () => {
    expect(ids(sortSlides(slides, "earliest"))).toEqual(["a", "b", "july", "undated"]);
  });
  it("plays latest first, undated still last", () => {
    expect(ids(sortSlides(slides, "latest"))).toEqual(["july", "a", "b", "undated"]);
  });
});

describe("parseSettings", () => {
  it("uses defaults for missing or damaged settings", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("{oops")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("null")).toEqual(DEFAULT_SETTINGS);
  });
  it("keeps valid values and limits the seconds", () => {
    expect(parseSettings('{"theme":"kenburns","seconds":99,"order":"sideways","captions":false}')).toEqual({
      ...DEFAULT_SETTINGS,
      theme: "kenburns",
      seconds: 30,
      captions: false,
    });
    expect(parseSettings('{"seconds":0}').seconds).toBe(3);
  });
});
