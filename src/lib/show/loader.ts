export type Size = "large" | "medium";

export interface LoaderOptions<T> {
  /** Null when this size doesn't exist. */
  fetchBlob: (id: string, size: Size, signal: AbortSignal) => Promise<Blob | null>;
  decode: (blob: Blob) => Promise<T>;
  release: (image: T) => void;
  /** Photos downloaded at the same time. */
  concurrency?: number;
  /** Photos downloaded ahead of the current one. Farther ones are let go. Leave out to download and keep them all. */
  downloadAhead?: number;
  /** Photos decoded ahead of the current one. Each 4K photo takes 30 MB or more. */
  decodeAhead?: number;
  /** How long to wait for a large copy before trying the medium one. */
  lateMs?: number;
  /** How long to wait before giving up on a photo. */
  giveUpMs?: number;
}

export interface LoaderStats {
  downloaded: number;
  late: number;
  failed: number;
}

/** With a download limit, how many already seen stay for going back. The browser's cache covers the rest. */
const KEEP_BEHIND = 3;

const wait = (ms: number) => new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), ms));

/**
 * Downloads the whole show in the background, nearest photos first, and keeps
 * only the photos around the current one decoded. Downloads stay compressed.
 */
export class SlideLoader<T> {
  readonly stats: LoaderStats = { downloaded: 0, late: 0, failed: 0 };

  private readonly o: Required<LoaderOptions<T>>;
  private readonly abort = new AbortController();
  private readonly downloads = new Map<string, Promise<Blob | null>>();
  private readonly decoded = new Map<string, Promise<T | null>>();
  private ids: string[];
  private position = 0;
  private active = 0;
  private listeners = new Set<() => void>();

  constructor(ids: string[], options: LoaderOptions<T>) {
    this.ids = ids;
    this.o = { concurrency: 4, downloadAhead: Infinity, decodeAhead: 2, lateMs: 1500, giveUpMs: 8000, ...options };
  }

  start() {
    this.pump();
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Changes the playing order without downloading anything again. */
  setOrder(ids: string[]) {
    const current = this.ids[this.position];
    this.ids = ids;
    this.position = Math.max(0, ids.indexOf(current));
    // With a limit, the photos that come next now may not be here yet.
    if (this.limited) this.pump();
  }

  /** Marks the current photo: nearby ones are decoded, distant ones are let go. */
  focus(id: string) {
    const index = this.ids.indexOf(id);
    if (index < 0) return;
    this.position = index;
    if (this.limited) {
      const near = new Set(this.ids.slice(Math.max(0, index - KEEP_BEHIND), index + 1 + this.o.downloadAhead));
      for (const key of this.downloads.keys()) if (!near.has(key)) this.downloads.delete(key);
    }
    const keep = new Set(this.ids.slice(Math.max(0, index - 1), index + 1 + this.o.decodeAhead));
    for (const [key, image] of this.decoded) {
      if (keep.has(key)) continue;
      this.decoded.delete(key);
      void image.then((value) => value && this.o.release(value));
    }
    for (const key of this.ids.slice(index, index + 1 + this.o.decodeAhead)) void this.decodeLarge(key);
    this.pump();
  }

  /** The decoded photo, falling back to the medium copy. Null means skip it. */
  async ready(id: string): Promise<T | null> {
    const large = this.decodeLarge(id);
    const first = await Promise.race([large, wait(this.o.lateMs)]);
    if (first !== "timeout" && first !== null) return first;
    if (first === "timeout") this.stats.late++;

    const medium = this.decodeMedium(id);
    // Whichever copy arrives first; null only when both have failed.
    const either = new Promise<T | null>((resolve) => {
      let pending = 2;
      for (const copy of [large, medium]) {
        void copy.then((image) => {
          pending--;
          if (image || pending === 0) resolve(image);
        });
      }
    });
    const image = await Promise.race([either, wait(this.o.giveUpMs)]);
    if (image === "timeout" || image === null) {
      this.stats.failed++;
      return null;
    }
    return image;
  }

  dispose() {
    this.abort.abort();
    this.listeners.clear();
    for (const image of this.decoded.values()) void image.then((value) => value && this.o.release(value));
    this.decoded.clear();
    this.downloads.clear();
  }

  private get limited() {
    return this.o.downloadAhead !== Infinity;
  }

  private pump() {
    while (this.active < this.o.concurrency && !this.abort.signal.aborted) {
      const wanted = this.limited
        ? this.ids.slice(this.position, this.position + 1 + this.o.downloadAhead)
        : [...this.ids.slice(this.position), ...this.ids.slice(0, this.position)];
      const next = wanted.find((id) => !this.downloads.has(id));
      if (!next) return;
      void this.download(next);
    }
  }

  private download(id: string): Promise<Blob | null> {
    const existing = this.downloads.get(id);
    if (existing) return existing;
    this.active++;
    const download = this.fetchLarge(id).then((blob) => {
      this.active--;
      if (this.abort.signal.aborted) return null;
      this.stats.downloaded++;
      this.listeners.forEach((listener) => listener());
      this.pump();
      return blob;
    });
    this.downloads.set(id, download);
    return download;
  }

  private async fetchLarge(id: string): Promise<Blob | null> {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await this.o.fetchBlob(id, "large", this.abort.signal);
      } catch {
        if (this.abort.signal.aborted) return null;
      }
    }
    return null;
  }

  private decodeLarge(id: string): Promise<T | null> {
    const existing = this.decoded.get(id);
    if (existing) return existing;
    const image = this.download(id)
      .then((blob) => (blob ? this.o.decode(blob) : null))
      .catch(() => null);
    this.decoded.set(id, image);
    return image;
  }

  private async decodeMedium(id: string): Promise<T | null> {
    try {
      const blob = await this.o.fetchBlob(id, "medium", this.abort.signal);
      return blob ? await this.o.decode(blob) : null;
    } catch {
      return null;
    }
  }
}
