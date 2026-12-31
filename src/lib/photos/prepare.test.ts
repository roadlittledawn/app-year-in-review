import { describe, expect, it } from "vitest";
import { fitWithin } from "./prepare";

describe("fitWithin", () => {
  it("fits the longest side, and never enlarges", () => {
    expect(fitWithin(5712, 4284, 3840)).toEqual({ width: 3840, height: 2880 });
    expect(fitWithin(3024, 4032, 480)).toEqual({ width: 360, height: 480 });
    expect(fitWithin(723, 723, 2048)).toEqual({ width: 723, height: 723 });
  });
});
