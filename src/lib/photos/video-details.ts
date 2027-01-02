import { boxes, find, readIndex } from "./mp4-boxes";

export interface VideoDetails {
  seconds: number;
  /** Local time where it was filmed, like a photo's. */
  takenAt: string | null;
  lat: number | null;
  lng: number | null;
}

/** Times in these files count from 1904, in seconds. */
const EPOCH = Date.UTC(1904, 0, 1);
const KEY = "com.apple.quicktime.";

const textOf = (view: DataView) => new TextDecoder().decode(view);

/** The details Apple stores by name, such as "com.apple.quicktime.creationdate". */
function appleDetails(index: DataView): Map<string, string> {
  const details = new Map<string, string>();
  const meta = find(index, "meta");
  if (!meta) return details;
  // An MP4 has four more bytes here than a MOV.
  const inside = [...boxes(meta)].some((box) => box.type === "keys") ? meta : new DataView(meta.buffer, meta.byteOffset + 4, Math.max(0, meta.byteLength - 4));
  const keys = find(inside, "keys");
  const values = find(inside, "ilst");
  if (!keys || keys.byteLength < 8 || !values) return details;
  const names = [...boxes(keys, 8)].map((box) => textOf(box.body));
  for (const { type, body } of boxes(values)) {
    // Each value is filed under its name's position, counting from 1.
    const name = names[[...type].reduce((number, letter) => number * 256 + letter.charCodeAt(0), 0) - 1];
    const data = find(body, "data");
    if (name && data && data.byteLength >= 8) details.set(name, textOf(new DataView(data.buffer, data.byteOffset + 8, data.byteLength - 8)));
  }
  return details;
}

/** "2027-01-01T10:08:35-0800" to "2027-01-01T10:08:35". */
const localPart = (value: string | undefined) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.exec(value ?? "")?.[0] ?? null;

/** For files that only have a worldwide time: what the clock said here. */
function localTime(seconds: number): string | null {
  if (!seconds) return null;
  const date = new Date(EPOCH + seconds * 1000);
  const year = date.getFullYear();
  if (year < 1990 || year > 2200) return null; // Some cameras write nonsense.
  const two = (value: number) => String(value).padStart(2, "0");
  return `${year}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`;
}

/** Reads a MOV's or MP4's length, date and location from its index, however large the file. Null when it isn't one. */
export async function readVideoDetails(file: Blob): Promise<VideoDetails | null> {
  const index = await readIndex(file).catch(() => undefined);
  const header = index && find(index, "mvhd");
  if (!header || header.byteLength < 32) return null;
  const long = header.getUint8(0) === 1;
  const created = long ? Number(header.getBigUint64(4)) : header.getUint32(4);
  const scale = header.getUint32(long ? 20 : 12);
  const length = long ? Number(header.getBigUint64(24)) : header.getUint32(16);
  if (!scale || !length) return null;
  const apple = appleDetails(index);
  const [, lat, lng] = (/^([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/.exec(apple.get(`${KEY}location.ISO6709`) ?? "") ?? []).map(Number);
  const located = Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  return {
    seconds: length / scale,
    takenAt: localPart(apple.get(`${KEY}creationdate`)) ?? localTime(created),
    lat: located ? lat : null,
    lng: located ? lng : null,
  };
}
