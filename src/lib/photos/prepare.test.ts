import { describe, expect, it } from "vitest";
import { fitWithin, videoFingerprint } from "./prepare";

describe("fitWithin", () => {
  it("fits the longest side, and never enlarges", () => {
    expect(fitWithin(5712, 4284, 3840)).toEqual({ width: 3840, height: 2880 });
    expect(fitWithin(3024, 4032, 480)).toEqual({ width: 360, height: 480 });
    expect(fitWithin(723, 723, 2048)).toEqual({ width: 723, height: 723 });
  });
});

describe("videoFingerprint", () => {
  const MB = 1024 * 1024;
  const video = (size: number, change?: number) => {
    const bytes = new Uint8Array(size);
    if (change !== undefined) bytes[change] = 1;
    return new File([bytes], "a.mov");
  };

  it("is the same for the same file, and notices a difference in size, start, middle or end", async () => {
    const prints = await Promise.all([video(8 * MB), video(8 * MB + 1), ...[0, 4 * MB, 8 * MB - 1].map((at) => video(8 * MB, at))].map(videoFingerprint));
    expect(new Set(prints).size).toBe(5);
    expect(await videoFingerprint(new File([video(8 * MB)], "renamed.mov"))).toBe(prints[0]);
    expect(prints[0].length).toBeLessThan(300);
  });
});
