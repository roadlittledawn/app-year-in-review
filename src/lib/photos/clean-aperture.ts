/**
 * Apple's clips have a border that players are told to hide, in a "clap" (clean aperture)
 * setting inside the file. Mediabunny doesn't read it, so without this a converted clip
 * shows the border and doesn't line up with its photo.
 */
export interface Crop {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Box {
  type: string;
  body: DataView;
}

const typeAt = (view: DataView, at: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(at + i)));

/** The boxes directly inside this one. Stops at anything malformed. */
function* boxes(view: DataView, from = 0): Generator<Box> {
  for (let at = from; at + 8 <= view.byteLength; ) {
    let size = view.getUint32(at);
    let header = 8;
    if (size === 1 && at + 16 <= view.byteLength) {
      size = Number(view.getBigUint64(at + 8));
      header = 16;
    } else if (size === 0) size = view.byteLength - at;
    if (size < header || at + size > view.byteLength) return;
    yield { type: typeAt(view, at + 4), body: new DataView(view.buffer, view.byteOffset + at + header, size - header) };
    at += size;
  }
}

function find(view: DataView | undefined, ...path: string[]): DataView | undefined {
  for (const type of path) {
    if (!view) return undefined;
    view = [...boxes(view)].find((box) => box.type === type)?.body;
  }
  return view;
}

/** Reads only the file's index, which is small, wherever it is in the file. */
async function readIndex(file: Blob): Promise<DataView | undefined> {
  for (let at = 0; at + 8 <= file.size; ) {
    const head = new DataView(await file.slice(at, at + 16).arrayBuffer());
    let size = head.getUint32(0);
    if (size === 1 && head.byteLength === 16) size = Number(head.getBigUint64(8));
    else if (size === 0) size = file.size - at;
    if (size < 8) return undefined;
    if (typeAt(head, 4) === "moov") return find(new DataView(await file.slice(at, at + size).arrayBuffer()), "moov");
    at += size;
  }
  return undefined;
}

function trackId(track: DataView): number | undefined {
  const header = find(track, "tkhd");
  if (!header || header.byteLength < 24) return undefined;
  return header.getUint32(header.getUint8(0) === 1 ? 20 : 12); // Version 1 has longer dates before it.
}

/** The part of the picture to show, before any rotation. Null when it's all of it. */
export async function readCleanAperture(file: Blob, id: number): Promise<Crop | null> {
  const index = await readIndex(file);
  const track = index && [...boxes(index)].find((box) => box.type === "trak" && trackId(box.body) === id)?.body;
  const descriptions = find(track, "mdia", "minf", "stbl", "stsd");
  if (!descriptions || descriptions.byteLength < 8) return null;
  const [entry] = boxes(descriptions, 8);
  if (!entry || entry.body.byteLength < 78) return null; // A video description's fixed part.
  const [codedWidth, codedHeight] = [entry.body.getUint16(24), entry.body.getUint16(26)];
  const clap = [...boxes(entry.body, 78)].find((box) => box.type === "clap")?.body;
  if (!clap || clap.byteLength < 32) return null;

  const [width, height, right, down] = [0, 8, 16, 24].map((at) => clap.getInt32(at) / clap.getInt32(at + 4));
  const crop = {
    left: Math.round((codedWidth - width) / 2 + right),
    top: Math.round((codedHeight - height) / 2 + down),
    width: Math.round(width),
    height: Math.round(height),
  };
  const fits = crop.width > 0 && crop.height > 0 && crop.left >= 0 && crop.top >= 0 && crop.left + crop.width <= codedWidth && crop.top + crop.height <= codedHeight;
  const everything = crop.width === codedWidth && crop.height === codedHeight;
  return fits && !everything ? crop : null;
}

/** The same area once the picture has been turned clockwise. `width` and `height` are the picture's, before turning. */
export function rotateCrop(crop: Crop, degrees: number, width: number, height: number): Crop {
  const fromRight = width - crop.left - crop.width;
  const fromBottom = height - crop.top - crop.height;
  if (degrees === 90) return { left: fromBottom, top: crop.left, width: crop.height, height: crop.width };
  if (degrees === 180) return { ...crop, left: fromRight, top: fromBottom };
  if (degrees === 270) return { left: crop.top, top: fromRight, width: crop.height, height: crop.width };
  return crop;
}
