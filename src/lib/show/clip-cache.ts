export interface ClipCacheOptions<T> {
  fetchClip: (id: string, signal: AbortSignal) => Promise<Blob | null>;
  open: (blob: Blob) => Promise<T>;
  release: (clip: T) => void;
}

/** Keeps only the clips near the current photo. A missing or slow clip is simply left out. */
export class ClipCache<T> {
  private readonly abort = new AbortController();
  private readonly clips = new Map<string, Promise<T | null>>();

  constructor(private readonly o: ClipCacheOptions<T>) {}

  keep(ids: string[]) {
    for (const [id, clip] of this.clips) {
      if (ids.includes(id)) continue;
      this.clips.delete(id);
      this.release(clip);
    }
    for (const id of ids) if (!this.clips.has(id)) this.clips.set(id, this.load(id));
  }

  async ready(id: string, waitMs: number): Promise<T | null> {
    const clip = this.clips.get(id);
    if (!clip) return null;
    return Promise.race([clip, new Promise<null>((resolve) => setTimeout(() => resolve(null), waitMs))]);
  }

  dispose() {
    this.abort.abort();
    this.keep([]);
  }

  private async load(id: string): Promise<T | null> {
    try {
      const blob = await this.o.fetchClip(id, this.abort.signal);
      return blob ? await this.o.open(blob) : null;
    } catch {
      return null;
    }
  }

  private release(clip: Promise<T | null>) {
    void clip.then((value) => value && this.o.release(value));
  }
}
