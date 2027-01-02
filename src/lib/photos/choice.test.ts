import { describe, expect, it } from "vitest";
import { applyAnswers, inspectChoice, type ItemDetails } from "./choice";
import type { Item } from "./pairs";
import type { PhotoCheck } from "./types";

interface TestFile { name: string; takenAt: string | null; status: PhotoCheck }
const photo = (name: string, takenAt: string | null = null, status: PhotoCheck = "new"): Item<TestFile> => ({ file: { name, takenAt, status }, clip: null, video: null });
const video = (...args: Parameters<typeof photo>): Item<TestFile> => ({ ...photo(...args), video: { seconds: 5, takenAt: args[1] ?? null, lat: null, lng: null } });
const names = (items: Iterable<Item<TestFile>>) => [...items].map(({ file }) => file.name).join(" ");

const read = async ({ file, video }: Item<TestFile>): Promise<ItemDetails> => ({ fingerprint: file.name, takenAt: file.takenAt, video: !!video });
const inspect = (items: Item<TestFile>[]) =>
  inspectChoice(items, 2027, read, async (asked) => asked.map(({ fingerprint }) => items.find(({ file }) => file.name === fingerprint)!.file.status));

describe("inspectChoice", () => {
  it("finds photos and videos from other years, right up to midnight on New Year's Eve", async () => {
    const choice = await inspect([
      photo("old", "2026-12-31T23:59:59"),
      photo("first", "2027-01-01T00:00:00"),
      video("last", "2027-12-31T23:59:59"),
      video("next", "2028-01-01T00:00:00"),
      photo("older", "2026-02-01T00:00:00"),
      photo("undated"),
    ]);
    expect(names(choice.others)).toBe("old next older");
    expect(choice.otherYears).toEqual([2026, 2028]);
    expect(choice.fresh.size).toBe(6);
  });

  it("asks nothing about those already here, which still go through so a missing clip can be attached", async () => {
    const items = [photo("a", "2026-05-05T05:05:05", "added"), video("b", "2027-05-05T05:05:05", "added")];
    const choice = await inspect(items);
    expect([choice.fresh.size, choice.others.size, choice.similar.size]).toEqual([0, 0, 0]);
    expect(applyAnswers(choice, { skipSimilar: true, skipOthers: true })).toEqual({ items, added: [] });
  });

  it("carries on when a file can't be read or the check fails", async () => {
    const items = [photo("a", "2026-05-05T05:05:05"), photo("b")];
    const unread = await inspectChoice(items, 2027, () => Promise.reject(new Error("broken")), async () => []);
    expect([unread.fresh.size, unread.others.size]).toEqual([2, 0]);
    const offline = await inspectChoice(items, 2027, read, () => Promise.reject(new Error("offline")));
    expect([offline.fresh.size, names(offline.others), offline.similar.size]).toEqual([2, "a", 0]);
  });
});

describe("applyAnswers", () => {
  it("uploads what the answers leave", async () => {
    const choice = await inspect([
      photo("new", "2027-05-05T05:05:05"),
      photo("twin", "2027-06-06T06:06:06", "similar"),
      video("old", "2026-05-05T05:05:05"),
      photo("both", "2026-07-07T07:07:07", "similar"),
      photo("here", "2027-01-01T01:01:01", "added"),
    ]);
    const after = (skipSimilar: boolean, skipOthers: boolean) => {
      const { items, added } = applyAnswers(choice, { skipSimilar, skipOthers });
      return [names(items), names(added)];
    };
    expect(after(true, true)).toEqual(["new here", "new"]);
    expect(after(true, false)).toEqual(["new old here", "new old"]);
    expect(after(false, true)).toEqual(["new twin here", "new twin"]);
    expect(after(false, false)).toEqual(["new twin old both here", "new twin old both"]);
  });
});
