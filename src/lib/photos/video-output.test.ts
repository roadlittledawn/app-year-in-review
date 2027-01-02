import { describe, expect, it } from "vitest";
import { bitrateFor, outputSize } from "./video-output";

describe("outputSize", () => {
  it("shrinks 4K to 1080p, either way up", () => {
    expect(outputSize(3840, 2160)).toEqual({ width: 1920, height: 1080 });
    expect(outputSize(2160, 3840)).toEqual({ width: 1080, height: 1920 });
  });

  it("doesn't enlarge small videos", () => {
    expect(outputSize(200, 352)).toEqual({ width: 200, height: 352 });
  });

  it("always gives even sizes", () => {
    const { width, height } = outputSize(1921, 1083);
    expect([width % 2, height % 2]).toEqual([0, 0]);
    expect(outputSize(853, 481)).toEqual({ width: 854, height: 482 });
  });
});

describe("bitrateFor", () => {
  it("follows the picture size, within limits", () => {
    expect(bitrateFor(1920, 1080)).toBe(8_000_000);
    expect(bitrateFor(1280, 720)).toBe(3_594_240);
    expect(bitrateFor(200, 352)).toBe(1_000_000);
  });
});
