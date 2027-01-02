export interface Slide {
  id: string;
  /** Local wall-clock time, e.g. "2026-07-04T18:22:10". Null when unknown. */
  takenAt: string | null;
  caption: string | null;
  place: string | null;
  /** Only on videos, which play to their end. */
  videoSeconds?: number | null;
}

export type Order = "earliest" | "latest";

/** By date taken. Undated photos go last either way, and ties keep a stable order. */
export function sortSlides<S extends Slide>(slides: readonly S[], order: Order): S[] {
  const direction = order === "earliest" ? 1 : -1;
  const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return [...slides].sort((a, b) => {
    if (a.takenAt && b.takenAt) return compare(a.takenAt, b.takenAt) * direction || compare(a.id, b.id);
    if (a.takenAt || b.takenAt) return a.takenAt ? -1 : 1;
    return compare(a.id, b.id);
  });
}
