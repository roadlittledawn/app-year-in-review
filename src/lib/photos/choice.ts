import type { Item } from "./pairs";
import type { PhotoCheck } from "./types";

/** What's worth asking about a choice of photos and videos, before any of it uploads. */
export interface Choice<F> {
  items: Item<F>[];
  /** Those that aren't here yet. Only these are asked about. */
  fresh: Set<Item<F>>;
  /** Those taken in another year. */
  others: Set<Item<F>>;
  /** The years they're from, earliest first. */
  otherYears: number[];
  /** Those with the same date and time as one that's already here. */
  similar: Set<Item<F>>;
}

export interface ItemDetails {
  fingerprint: string;
  takenAt: string | null;
  video: boolean;
}

/** Those without a date, including any that can't be read, count as this year's. */
export async function inspectChoice<F>(
  items: Item<F>[],
  year: number,
  read: (item: Item<F>) => Promise<ItemDetails>,
  check: (details: ItemDetails[]) => Promise<PhotoCheck[]>,
): Promise<Choice<F>> {
  const details: (ItemDetails | null)[] = items.map(() => null);
  let next = 0;
  const reader = async () => {
    while (next < items.length) {
      const position = next++;
      details[position] = await read(items[position]).catch(() => null); // The upload will report what's wrong with it.
    }
  };
  await Promise.all(Array.from({ length: 6 }, reader));

  const readable = details.flatMap((detail, position) => (detail ? [{ item: items[position], detail }] : []));
  // Only advice: without an answer, the upload itself still refuses an identical file.
  const answers = readable.length > 0 ? await check(readable.map(({ detail }) => detail)).catch(() => []) : [];

  const fresh = new Set(items);
  const similar = new Set<Item<F>>();
  const others = new Map<Item<F>, number>();
  readable.forEach(({ item, detail }, position) => {
    if (answers[position] === "added") return void fresh.delete(item);
    if (answers[position] === "similar") similar.add(item);
    const taken = detail.takenAt ? Number(detail.takenAt.slice(0, 4)) : year;
    if (taken !== year) others.set(item, taken);
  });
  return { items, fresh, others: new Set(others.keys()), otherYears: [...new Set(others.values())].sort((a, b) => a - b), similar };
}

export interface Answers {
  skipSimilar: boolean;
  skipOthers: boolean;
}

/** What to upload after the person has answered, and which of it is new. */
export function applyAnswers<F>(choice: Choice<F>, { skipSimilar, skipOthers }: Answers) {
  const skipped = new Set([...(skipSimilar ? choice.similar : []), ...(skipOthers ? choice.others : [])]);
  const items = choice.items.filter((item) => !skipped.has(item));
  return { items, added: items.filter((item) => choice.fresh.has(item)) };
}
