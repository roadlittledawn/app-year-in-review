/** One part of an MP4 or MOV file. They nest. */
export interface Box {
  type: string;
  body: DataView;
}

const typeAt = (view: DataView, at: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(at + i)));

/** The boxes directly inside this one. Stops at anything malformed. */
export function* boxes(view: DataView, from = 0): Generator<Box> {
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

export function find(view: DataView | undefined, ...path: string[]): DataView | undefined {
  for (const type of path) {
    if (!view) return undefined;
    view = [...boxes(view)].find((box) => box.type === type)?.body;
  }
  return view;
}

/** Reads only the file's index, which is small, wherever it is in the file. */
export async function readIndex(file: Blob): Promise<DataView | undefined> {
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
