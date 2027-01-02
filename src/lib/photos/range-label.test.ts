import { describe, expect, it } from "vitest";
import { fixRangeLabel, saysFullRange } from "./range-label";

const hex = (text: string) => [...text.matchAll(/../g)].map(([byte]) => parseInt(byte, 16));
// Written by each browser for the same gray steps.
const SAFARI = hex("27420015ab40782320");
const CHROME = hex("27640015ac5680f0469a80868081");
const CHROME_FULL = hex("27640015ac5680f0469b80868081");

const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const text = (value: string) => [...value].map((c) => c.charCodeAt(0));
const zeros = (n: number) => Array<number>(n).fill(0);
const box = (type: string, ...body: number[][]): number[] => [...u32(body.flat().length + 8), ...text(type), ...body.flat()];
const movie = (settings: number[], label: number) =>
  new Uint8Array(box("moov", box("mvhd", zeros(20)), box("trak", box("mdia", box("minf", box("stbl", box("stsd", zeros(4), u32(1),
    box("avc1", zeros(78), box("avcC", [1, 66, 0, 21, 255, 225, 0, settings.length], settings), box("colr", text("nclx"), [0, 1, 0, 13, 0, 1, label]))))))))).buffer;
const labelAfterFix = (settings: number[], label: number) => {
  const file = movie(settings, label);
  fixRangeLabel(file);
  return new Uint8Array(file).at(-1);
};

describe("saysFullRange", () => {
  it("reads what the video says about itself", () => {
    expect(saysFullRange(new Uint8Array(SAFARI))).toBe(false);
    expect(saysFullRange(new Uint8Array(CHROME))).toBe(false);
    expect(saysFullRange(new Uint8Array(CHROME_FULL))).toBe(true);
  });
});

describe("fixRangeLabel", () => {
  it("corrects Safari's label", () => {
    expect(labelAfterFix(SAFARI, 0x80)).toBe(0);
  });

  it("leaves labels that are right", () => {
    expect(labelAfterFix(CHROME, 0)).toBe(0);
    expect(labelAfterFix(CHROME_FULL, 0x80)).toBe(0x80);
  });

  it("ignores files it can't read", () => {
    for (const bytes of [[], [1, 2, 3], box("moov"), box("moov", box("trak", zeros(9)))]) {
      expect(() => fixRangeLabel(new Uint8Array(bytes).buffer)).not.toThrow();
    }
  });
});
