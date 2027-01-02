import { boxes, find } from "./mp4-boxes";

/** Reads numbers of any length in bits, as H.264 writes them. */
class Bits {
  private at = 0;
  constructor(private readonly bytes: number[]) {}

  read(count: number): number {
    let value = 0;
    for (let i = 0; i < count; i++, this.at++) value = value * 2 + ((this.bytes[this.at >> 3] >> (7 - (this.at & 7))) & 1);
    return value;
  }

  /** A number with its own length written first. */
  number(): number {
    let zeros = 0;
    while (this.at < this.bytes.length * 8 && this.read(1) === 0) zeros++;
    return 2 ** zeros - 1 + this.read(zeros);
  }
}

const WITH_COLOR_FORMAT = [100, 110, 122, 244, 44, 83, 86, 118, 128];

/** Whether the H.264 video itself says it uses the full brightness range. Null when that can't be told. */
export function saysFullRange(settings: Uint8Array): boolean | null {
  // A 3 is put after two zero bytes, and isn't part of the content.
  const bytes = [...settings].filter((byte, i, all) => !(byte === 3 && i > 1 && all[i - 1] === 0 && all[i - 2] === 0));
  const bits = new Bits(bytes.slice(1));
  const profile = bits.read(8);
  bits.read(16);
  bits.number();
  if (WITH_COLOR_FORMAT.includes(profile)) {
    if (bits.number() === 3) bits.read(1);
    bits.number();
    bits.number();
    bits.read(1);
    if (bits.read(1)) return null; // Custom scaling, which our encoders don't use.
  }
  bits.number();
  const order = bits.number();
  if (order === 0) bits.number();
  else if (order === 1) return null;
  bits.number();
  bits.read(1);
  bits.number();
  bits.number();
  if (!bits.read(1)) bits.read(1);
  bits.read(1);
  if (bits.read(1)) for (let i = 0; i < 4; i++) bits.number();
  if (!bits.read(1)) return false; // Nothing said means the limited range.
  if (bits.read(1) && bits.read(8) === 255) bits.read(32);
  if (bits.read(1)) bits.read(1);
  if (!bits.read(1)) return false;
  bits.read(3);
  return bits.read(1) === 1;
}

/**
 * Safari writes video in the limited brightness range, but the file then says it's the full one.
 * Safari plays it correctly anyway. Chrome believes the file, and shows black as dark gray.
 * Corrects the label in place when the video disagrees with it.
 */
export function fixRangeLabel(mp4: ArrayBuffer): void {
  const index = find(new DataView(mp4), "moov");
  if (!index) return;
  for (const { type, body } of boxes(index)) {
    if (type !== "trak") continue;
    const descriptions = find(body, "mdia", "minf", "stbl", "stsd");
    if (!descriptions || descriptions.byteLength < 8) continue;
    for (const entry of boxes(descriptions, 8)) {
      if (entry.type !== "avc1" || entry.body.byteLength < 78) continue;
      const parts = [...boxes(entry.body, 78)];
      const settings = parts.find((box) => box.type === "avcC")?.body;
      const color = parts.find((box) => box.type === "colr")?.body;
      if (!settings || settings.byteLength < 8 || !color || color.byteLength < 11) continue;
      if (color.getUint32(0) !== 0x6e636c78) continue; // "nclx"
      const length = Math.min(settings.getUint16(6), settings.byteLength - 8);
      const full = saysFullRange(new Uint8Array(settings.buffer, settings.byteOffset + 8, length));
      if (full === false) color.setUint8(10, color.getUint8(10) & 0x7f);
    }
  }
}
