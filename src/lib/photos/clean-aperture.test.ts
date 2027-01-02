import { describe, expect, it } from "vitest";
import { readCleanAperture, rotateCrop } from "./clean-aperture";

const u16 = (n: number) => [n >> 8, n & 255];
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const zeros = (n: number) => Array<number>(n).fill(0);
const box = (type: string, ...body: number[][]): number[] => {
  const inside = body.flat();
  return [...u32(inside.length + 8), ...[...type].map((c) => c.charCodeAt(0)), ...inside];
};
const clap = (width: number, height: number, right = 0, down = 0) =>
  box("clap", ...[width, 1, height, 1, right, 1, down, 1].map(u32));
/** A 1920 x 1440 video track. */
const track = (id: number, ...extra: number[][]) =>
  box("trak", box("tkhd", zeros(12), u32(id), zeros(68)), box("mdia", box("minf", box("stbl", box("stsd", zeros(4), u32(1),
    box("hvc1", zeros(24), u16(1920), u16(1440), zeros(50), box("hvcC", zeros(5)), ...extra))))));
const movie = (...tracks: number[][]) => new Blob([new Uint8Array([...box("ftyp", zeros(8)), ...box("mdat", zeros(99)), ...box("moov", box("mvhd", zeros(20)), ...tracks)])]);

describe("readCleanAperture", () => {
  it("finds the part of the picture that Apple's clips show", async () => {
    expect(await readCleanAperture(movie(track(1, clap(1744, 1308))), 1)).toEqual({ left: 88, top: 66, width: 1744, height: 1308 });
    expect(await readCleanAperture(movie(track(1, clap(1700, 1300, 10, -20))), 1)).toEqual({ left: 120, top: 50, width: 1700, height: 1300 });
  });

  it("reads the right track", async () => {
    const file = movie(track(1, clap(1000, 1000)), track(7, clap(1744, 1308)), track(9));
    expect(await readCleanAperture(file, 7)).toMatchObject({ width: 1744 });
    expect(await readCleanAperture(file, 9)).toBeNull();
    expect(await readCleanAperture(file, 2)).toBeNull();
  });

  it("shows everything when there's no border, or the setting makes no sense", async () => {
    for (const extra of [clap(1920, 1440), clap(4000, 1308), clap(0, 0), clap(1744, 1308, 500), box("clap", zeros(32)), box("clap", zeros(4))]) {
      expect(await readCleanAperture(movie(track(1, extra)), 1)).toBeNull();
    }
    for (const bytes of [[], [1, 2, 3], zeros(40), box("moov"), [...u32(9999), ...box("moov").slice(4)]]) {
      expect(await readCleanAperture(new Blob([new Uint8Array(bytes)]), 1)).toBeNull();
    }
  });
});

describe("rotateCrop", () => {
  it("follows the picture as it turns", () => {
    const crop = { left: 1, top: 2, width: 10, height: 20 }; // In a 100 x 50 picture.
    expect(rotateCrop(crop, 0, 100, 50)).toEqual(crop);
    expect(rotateCrop(crop, 90, 100, 50)).toEqual({ left: 28, top: 1, width: 20, height: 10 });
    expect(rotateCrop(crop, 180, 100, 50)).toEqual({ left: 89, top: 28, width: 10, height: 20 });
    expect(rotateCrop(crop, 270, 100, 50)).toEqual({ left: 2, top: 89, width: 20, height: 10 });
  });
});
